import VA from './vuot-ai.json';
import VD from './viem-de.json';
import EXP from './exp-table.json';
import {validDrinkStream} from './drink-stream.js';
import {activitySchema} from './activity-schema.js';

export const activityKind=z=>z===VD.bai?'vd':VA.cap.some(entry=>entry.bai===z)?'va':null;
export const activityZone=z=>activityKind(z)!==null;
const object=value=>value&&typeof value==='object'&&!Array.isArray(value);
export async function activityView(hero,cid,origin){
  if(!origin||!Number.isSafeInteger(cid)||cid<=0)return null;
  const kind=activityKind(origin.z);
  if(!kind)return null;
  const d=hero[kind]?.dang;
  if(!object(d)||!Number.isSafeInteger(d.bd)||d.bd<=0||d.run!==undefined&&(typeof d.run!=='string'||d.run.length>128))return null;
  if(kind==='va'){
    const b=VA.cap.find(entry=>entry.cap===d.cap&&entry.bai===d.bai&&entry.bai===origin.z);
    if(!b||![0,1].includes(d.ket)||!Number.isInteger(d.dot)||d.dot<1||d.dot>b.dot.length||d.ket===1&&d.dot!==b.dot.length)return null;
  }
  if(kind==='vd'&&((d.bai??VD.bai)!==VD.bai||typeof d.phong!=='string'||!d.phong.startsWith('vd-'+VD.bai+'-')||d.phong.length>128))return null;
  if(validDrinkStream(d.run))return {kind,run:d.run};
  // Legacy records have no immutable UUID. Bind the opaque token to this CID
  // and the persisted run record; a changed record requires fresh confirmation.
  const bytes=new TextEncoder().encode(JSON.stringify([cid,kind,d.run??null,d.bai??origin.z,d.cap??null,d.bd,d.phong??null]));
  const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
  return {kind,run:'legacy:'+Array.from(digest,byte=>byte.toString(16).padStart(2,'0')).join('')};
}
const failure=(status,message)=>({ok:false,status,message});
function addExp(hero,kn){
  hero.exp=Math.max(0,Number(hero.exp)||0)+kn;
  let level=Math.max(1,Number(hero.lvl)||1);
  while(level<EXP.length&&hero.exp>=(EXP[Math.min(level-1,EXP.length-1)]||1e9)){hero.exp-=EXP[level-1]||1e9;level++;}
  hero.lvl=level;
}
// This plans one character CAS plus its history insert. It does not save or
// consume any external result; the caller includes the movement receipt.
export async function settleActivity(c,row,hero,view,dead,slot,now=Date.now()){
  const raw=c.env.DB.raw,day=new Date(now).toISOString().slice(0,10),d=hero[view.kind].dang;
  if(view.kind==='va'){
    const b=VA.cap.find(entry=>entry.cap===d.cap),completed=!!d.ket;
    let kn=0;
    if(completed){const minute=Math.max(0,Math.floor((now-d.bd)/60000)),rule=b.xong;kn=1000*(minute<rule.m?Math.floor(rule.a*(1-minute/rule.m))+rule.b:rule.c);}
    hero.va.dang=null;hero.va.luot=(Number(hero.va.luot)||0)+1;
    if(kn>0)addExp(hero,kn);
    return {ok:true,destination:{z:VA.ve.z,x:VA.ve.at[0],y:VA.ve.at[1]},commands:[raw.prepare("INSERT INTO vuot_ai(user_id,slot,cap,bai,ket,kn,ngay,luc) VALUES(?,?,?,?,?,?,?,datetime('now'))").bind(c.nd.id,slot,d.cap,d.bai,completed?1:0,kn,day)],payload:{...(kn?{vaKq:{kn,tin:[`Vượt ải thành công — nhận ${kn} điểm kinh nghiệm.`]}}:{}),msg:completed?'Đã vượt qua ải':dead?'Tử vong trong ải — về Ba Lăng':'Rời ải — về Ba Lăng'}};
  }
  let ratio=0;
  if(!dead){
    let result;
    try{
      const response=await c.env.PHONG.get(c.env.PHONG.idFromName('zone-'+VD.bai)).fetch('https://phong/vd-ket',{method:'POST',body:JSON.stringify({phong:d.phong,uid:c.nd.id,slot,characterId:row.id,run:String(d.run||d.bd)})});
      if(!response.ok)return failure(503,'Chưa hỏi được kết quả phòng — lượt của bạn được giữ lại');
      result=await response.json();
    }catch{return failure(503,'Chưa hỏi được kết quả phòng — lượt của bạn được giữ lại');}
    if(!result?.co)return failure(409,'Chưa tìm thấy kết quả phòng — giữ lượt để đối soát');
    if(![0,1].includes(result.xong)||!Number.isSafeInteger(result.giet)||!Number.isSafeInteger(result.tong)||result.tong<=0||result.giet<0||result.giet>result.tong)return failure(503,'Kết quả phòng chưa hợp lệ — lượt của bạn được giữ lại');
    ratio=result.xong?1:result.giet/result.tong;
  }
  await activitySchema(raw);
  const count=await raw.prepare('SELECT COUNT(*) AS n FROM viem_de WHERE user_id=? AND slot=? AND ngay=?').bind(c.nd.id,slot,day).first();
  hero.vd.dang=null;hero.vd.luot=(count?.n||0)+1;
  let kn=0;
  if(ratio>0){kn=Math.max(1,Math.round((EXP[Math.min(Math.max((Number(hero.lvl)||1)-1,0),EXP.length-1)]||1e9)*.03*ratio));hero.gold=(Number(hero.gold)||0)+Math.round(30000*ratio);addExp(hero,kn);}
  return {ok:true,destination:{z:37,x:5000,y:5000},commands:[raw.prepare("INSERT INTO viem_de(user_id,slot,ngay,cap,ket,kn,luc) VALUES(?,?,?,?,?,?,datetime('now'))").bind(c.nd.id,slot,day,VD.lv,dead?0:1,kn)],payload:{...(kn?{vdKq:{kn,tin:[`Rời bảo tàng Viêm Đế: +${kn} điểm kinh nghiệm, +${Math.round(30000*ratio).toLocaleString('vi-VN')} vàng`]}}:{}),msg:dead?'Tử vong trong bảo tàng — về Biện Kinh':'Đã rời bảo tàng Viêm Đế'}};
}
