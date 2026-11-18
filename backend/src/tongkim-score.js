import {chayNT,chanNT,XungDot} from './nguyentu.js';
import {canhBao} from './gioihan.js';
import {chotTran} from './tong-kim-chot.js';

const same=(row,job)=>row?.tran_id===job.match&&row.tong===job.delta[0]&&row.kim===job.delta[1];
export function saveTkScore(room,ph){
  if(!ph?.tranId)return Promise.resolve(true);
  const match=ph.tranId;
  ph.saveScore=(ph.saveScore||Promise.resolve()).then(async()=>{
    if(ph.tranId!==match)return false;
    ph.persistedDiem??=[0,0];
    let job=ph.scorePending;
    if(!job){
      const delta=ph.diem.map((value,i)=>value-ph.persistedDiem[i]);
      if(!delta.some(value=>value!==0))return true;
      if(delta.some(value=>!Number.isSafeInteger(value)||value<0))throw Error('tk-score-regression');
      job=Object.freeze({id:crypto.randomUUID(),match,delta:Object.freeze(delta),at:Date.now()});ph.scorePending=job;
    }
    if(job.match!==match)throw Error('tk-score-old-match-pending');
    const db=room.env.DB,read=()=>db.prepare('SELECT tran_id,tong,kim FROM tk_score_writes WHERE id=?').bind(job.id).first();
    let receipt=await read();
    if(receipt&&!same(receipt,job))throw Error('tk-score-receipt-conflict');
    if(!receipt){
      try{
        await chayNT(db,[
          db.prepare('INSERT INTO tk_score_writes(id,tran_id,tong,kim,luc) VALUES(?,?,?,?,?) ON CONFLICT(id) DO NOTHING').bind(job.id,match,job.delta[0],job.delta[1],job.at),chanNT(db),
          db.prepare('UPDATE tk_tran SET diem_tong=diem_tong+?,diem_kim=diem_kim+? WHERE id=? AND trang_thai=1').bind(job.delta[0],job.delta[1],match),chanNT(db),
        ]);
      }catch(error){
        if(!(error instanceof XungDot))throw error;
        receipt=await read();if(!same(receipt,job))return false;
      }
    }
    if(ph.tranId===match){ph.persistedDiem=ph.persistedDiem.map((value,i)=>value+job.delta[i]);ph.scoreError=null;}
    if(ph.scorePending===job)ph.scorePending=null;
    return true;
  }).catch(error=>{ph.scoreError=String(error?.message||error);canhBao(room.env,'tk','tk-score',ph.scoreError);return false;});
  return ph.saveScore;
}

// Never write RAM totals over durable lethal credits. A lost close ACK is
// reconciled by reading the row; no second absolute score write is possible.
export function finishTkScore(room,ph,winner){
  if(ph.finishJob)return ph.finishJob;
  const match=ph.tranId??null,token={match};ph.finishToken=token;
  const owns=()=>ph.finishToken===token&&(ph.tranId??null)===match;
  ph.finishing=true;
  ph.finishJob=(async()=>{
    if(match!==null){
      let drained=false;
      for(let attempt=0;attempt<4;attempt++){
        const saved=await saveTkScore(room,ph);if(!owns())return false;
        if(saved&&!ph.scorePending&&ph.diem.every((value,i)=>value===ph.persistedDiem[i])){drained=true;break;}
      }
      if(!drained)throw Error('tk-score-not-confirmed');
      try{await room.env.DB.prepare("UPDATE tk_tran SET trang_thai=2,thang=?,ket_luc=datetime('now') WHERE id=? AND trang_thai=1").bind(winner,match).run();}
      catch(error){const saved=await room.env.DB.prepare('SELECT trang_thai FROM tk_tran WHERE id=?').bind(match).first();if(saved?.trang_thai!==2)throw error;}
      if(!owns())return false;
      const saved=await room.env.DB.prepare('SELECT trang_thai,diem_tong,diem_kim,thang FROM tk_tran WHERE id=?').bind(match).first();
      if(!owns())return false;
      if(saved?.trang_thai!==2)throw Error('tk-close-not-confirmed');
      ph.diem=[saved.diem_tong,saved.diem_kim];ph.persistedDiem=ph.diem.slice();winner=saved.thang;
      // Quyết toán ngay trong DO: người chơi không phải chờ quản trị gọi ketTran.
      // chotTran chạy lại được (biên nhận có khoá xác định + cờ tra_thuong).
      let settled=false;
      for(let attempt=0;attempt<3&&!settled;attempt++){
        try{await chotTran(room.env.DB,match);settled=true;}
        catch(error){
          if(attempt===2){
            canhBao(room.env,'tk','tk-settle',String(error?.message||error));
            try{await room.env.DB.prepare("INSERT INTO nhat_ky (boi, viec, chi_tiet, luc) VALUES (?,?,?,datetime('now'))").bind('DO','tk-quyet-toan-treo',"#"+match+" "+String(error?.message||error)).run();}catch{}
          } else await new Promise(r=>setTimeout(r,150*(attempt+1)));
        }
      }
    }
    if(!owns())return false;
    ph.ket=1;ph.pha='xong';ph.thang=winner;ph.raSau=30;room.phatTK(ph);return true;
  })().catch(error=>{if(owns()){ph.scoreError=String(error?.message||error);canhBao(room.env,'tk','tk-close',ph.scoreError);ph.finishJob=null;ph.finishToken=null;ph.finishing=false;}return false;});
  return ph.finishJob;
}
