// Dã Tẩu: native requirement proof and inventory-bound submitted-item receipts.
import {SO_O,json,loi} from '../util.js';
import EXP_TABLE from '../exp-table.json';
import DT_THUONG from '../da-tau-thuong.json';
import {congExp} from '../thuong.js';
import {chayNT,chanNT,XungDot} from '../nguyentu.js';
import {activityOwner,activityWrite} from '../activity-schema.js';
import {nhanMon} from '../tui.js';
import {datauSchema} from '../datau-schema.js';
import {congNangDong} from './npccongtrang.js';
import {datauBand,datauTemplate,datauAllowed,datauSelect,datauContract,datauBound,datauScope,datauComplete,datauRelease} from '../datau-native.js';
import {issueNpcOperation,checkNpcOperation,commitNpcOperation,NpcOperationError} from '../npc-operation.js';

export async function daTau(c){
 try{return await handle(c);}catch(error){if(error instanceof NpcOperationError)return loi(409,error.message,'npc-operation');throw error;}
}
async function handle(c){
 const {request,env,nd}=c,body=await request.json().catch(()=>({})),viec=String(body.viec||'mo'),slot=Number(body.o??0);
 if(!Number.isInteger(slot)||slot<0||slot>=SO_O)return loi(400,'Ô nhân vật 0..2');
 const raw=env.DB.raw;await datauSchema(raw);
 const row=await raw.prepare('SELECT id, data, ver FROM characters WHERE user_id = ? AND slot = ?').bind(nd.id,slot).first();
 if(!row||!activityOwner(c,row,slot))return loi(409,'Nhân vật đã thay đổi — hãy mở lại Dã Tẩu');
 const hero=JSON.parse(row.data),lvl=Math.max(1,Number(hero.lvl)||1),ngay=new Date().toISOString().slice(0,10);
 const cuaToi=async()=>(await raw.prepare('SELECT id,id_nv,loai,ten,link,trang_thai FROM da_tau WHERE user_id=? AND slot=? AND ngay=? ORDER BY id').bind(nd.id,slot,ngay).all()).results||[];
 const homNay=async()=>{const h=await raw.prepare('SELECT COUNT(*) AS nhan,SUM(CASE WHEN trang_thai=2 THEN 1 ELSE 0 END) AS tra FROM da_tau WHERE user_id=? AND slot=? AND ngay=?').bind(nd.id,slot,ngay).first();return {nhan:h?.nhan||0,tra:h?.tra||0};};
 const active=()=>raw.prepare('SELECT * FROM da_tau WHERE user_id=? AND slot=? AND trang_thai=1 ORDER BY id LIMIT 1').bind(nd.id,slot).first();
 const quote=scope=>issueNpcOperation(row,'da-tau',env.SESSION_KEY,hero,scope);
 if(viec==='mo'||viec==='ds'){
  const q=await active(),scope=q?datauScope(q):'dt:assign';
  return json({nv:hero,ds:await cuaToi(),homNay:await homNay(),gioiHan:50,khoa:q?.id??null,npcOp:await quote(scope),
   say:{text:q?'Nhiệm vụ đang làm: '+q.ten:'Ngươi muốn nhận nhiệm vụ Dã Tẩu?',opts:q?[[q.loai<=3?'Nộp vật phẩm':'Hoàn thành nhiệm vụ','tra'],['Bỏ nhiệm vụ','huy'],['Thôi',null]]:[['Nhận nhiệm vụ','nhan'],['Thôi',null]]}});
 }
 if(!['nhan','tra','xong','huy'].includes(viec))return loi(400,'Việc Dã Tẩu chưa hỗ trợ');
 let q=null;
 if(viec!=='nhan'){
  const key=body.khoa??body.id;
  if(key!==undefined&&(!Number.isSafeInteger(key)||key<=0))return loi(409,'Mã nhiệm vụ không hợp lệ');
  q=key===undefined?await active():await raw.prepare('SELECT * FROM da_tau WHERE id=? AND user_id=? AND slot=?').bind(key,nd.id,slot).first();
  if(!q)return loi(409,'Không thấy nhiệm vụ đã nhận');
 }
 const scope=q?datauScope(q):'dt:assign';
 // This endpoint alone accepts the give dialog's exactly-one-UID array.
 const intent={...body};
 if(viec==='xong'){
  if(!Array.isArray(body.u)||body.u.length!==1||!Number.isSafeInteger(body.u[0])||body.u[0]<=0)return loi(409,'Chỉ nộp đúng một vật phẩm trong hành trang');
  intent.u=body.u[0];
 }
 const operation=await checkNpcOperation(hero,row,'da-tau',intent,env.SESSION_KEY,scope);
 if(operation.replay){
  const current=await raw.prepare('SELECT id, ver FROM characters WHERE user_id = ? AND slot = ?').bind(nd.id,slot).first();
  if(!current||current.id!==row.id)return loi(409,'Nhân vật đã thay đổi');
  if(current.ver!==row.ver)throw new XungDot();
  return json(operation.response);
 }
 if(viec==='nhan'){
  if(await active())return loi(409,'Hãy hoàn thành hoặc đối soát nhiệm vụ đang làm trước');
  let selected;
  if(body.id===undefined&&body.loai===undefined&&body.link===undefined&&body.nativeRow===undefined){
   const key='dt-assignment:'+operation.id;selected=c.requestMemo?.get(key);
   if(!selected){selected=datauSelect(lvl);c.requestMemo?.set(key,selected);}
  }else{
   const id=body.id,type=body.loai,link=body.link,sourceRow=body.nativeRow,band=datauBand(lvl);
   const template=datauTemplate(type,id,sourceRow);
   if(!Number.isSafeInteger(id)||!Number.isInteger(type)||!Number.isInteger(link)||link<band[1]||link>band[2]||(sourceRow!==undefined&&!Number.isSafeInteger(sourceRow))||!datauAllowed(type,template,link))return loi(409,'Nhiệm vụ hoặc cấp nhiệm vụ chưa hợp lệ với nhân vật');
   selected={type,q:template,link};
  }
  const {type,q:template,link}=selected,band=datauBand(lvl);
  if(link<band[1]||link>band[2]||!datauAllowed(type,template,link))return loi(409,'Cấp nhân vật đã thay đổi — hãy nhận lại nhiệm vụ');
  const contract=datauContract(hero,row.id,type,template);
  if(!contract)return loi(409,'Chưa xác nhận được chỉ số gốc của nhiệm vụ');
  const response=commitNpcOperation(hero,row,operation,{ok:true,msg:'Đã nhận: '+template.ten,tin:['Đã nhận: '+template.ten],nv:hero});
  await chayNT(raw,[...activityWrite(raw,nd.id,slot,hero,row),raw.prepare("INSERT INTO da_tau(user_id,slot,character_id,id_nv,loai,ten,link,ngay,trang_thai,tao_luc,contract) SELECT ?,?,?,?,?,?,?,?,1,datetime('now'),? WHERE (SELECT COUNT(*) FROM da_tau WHERE user_id=? AND slot=? AND ngay=?)<50 AND NOT EXISTS(SELECT 1 FROM da_tau WHERE user_id=? AND slot=? AND trang_thai=1) AND NOT EXISTS(SELECT 1 FROM da_tau WHERE user_id=? AND slot=? AND ngay=? AND id_nv=?)")
   .bind(nd.id,slot,row.id,template.id,type,template.ten,link,ngay,JSON.stringify(contract),nd.id,slot,ngay,nd.id,slot,nd.id,slot,ngay,template.id),chanNT(raw)]);
  return json({...response,ds:await cuaToi(),homNay:await homNay()});
 }
 if(q.character_id!==row.id)return loi(409,'Nhiệm vụ cũ cần đối soát chủ sở hữu — quyền thưởng được giữ lại');
 if(q.trang_thai!==1||q.ngay!==ngay)return loi(409,'Nhiệm vụ không còn ở lượt đang làm hôm nay');
 const bound=datauBound(hero,row.id,q);
 if(!bound)return loi(409,'Nhiệm vụ cần đối soát yêu cầu nguồn — vật phẩm và quyền thưởng được giữ lại');
 const current=await active();if(current?.id!==q.id)return loi(409,'Có nhiều nhiệm vụ cũ cần đối soát trước');
 if(viec==='huy'){
  datauRelease(hero);
  const response=commitNpcOperation(hero,row,operation,{ok:true,msg:'Đã bỏ nhiệm vụ',tin:['Đã bỏ nhiệm vụ'],nv:hero});
  await chayNT(raw,[...activityWrite(raw,nd.id,slot,hero,row),raw.prepare('UPDATE da_tau SET trang_thai=3 WHERE id=? AND character_id=? AND trang_thai=1 AND contract=?').bind(q.id,row.id,q.contract),chanNT(raw)]);
  return json(response);
 }
 if(viec==='tra'&&q.loai<=3)return json({npcAck:{v:1,cid:row.id,id:operation.id,replayed:false,preview:true},nv:hero,npcOp:await quote(scope),giao:{khoa:q.id,tieuDe:q.loai===3?'Cho Dã Tẩu xem vật phẩm':'Nộp vật phẩm cho Dã Tẩu',loi:q.ten}});
 if((viec==='xong')!==(q.loai<=3))return loi(409,'Cách hoàn thành nhiệm vụ không hợp lệ');
 if(!datauComplete(hero,bound,intent.u))return loi(409,'Chưa đủ yêu cầu nhiệm vụ — vật phẩm được giữ lại');
 const khoa=q.id;
      // Thưởng theo bảng thật của Dã Tẩu (backend/src/da-tau-thuong.json ← assets/data/da-tau.json):
      //   thuongVat  — 1 món mỗi nhiệm vụ, roll theo trọng số 1/giá trị (món rẻ phổ biến hơn)
      //   thuongMoc  — mốc tổng số nhiệm vụ đã trả (100, 200, … 7.900)
      //   thuongVong — mỗi 10 nhiệm vụ trong tuần 1 món, tối đa 10 món/tuần
      const grants = [];
      const them = (iid, n) => { grants.push({ k: "ms:" + iid, n }); return { u: iid, n }; };
      const hnay = new Date(Date.now() + 7 * 3600e3);
      const thuTrongTuan = (hnay.getUTCDay() + 6) % 7;            // 0 = thứ hai
      const tuanDau = new Date(hnay.getTime() - thuTrongTuan * 86400e3).toISOString().slice(0, 10) + " 00:00:00";
      const tongSt = await env.DB.prepare(
        "SELECT COUNT(*) AS n FROM da_tau WHERE user_id = ? AND slot = ? AND trang_thai = 2").bind(nd.id, slot).first();
      const soTong = Number((tongSt && tongSt.n) || 0) + 1;
      const tuanSt = await env.DB.prepare(
        "SELECT COUNT(*) AS n FROM da_tau WHERE user_id = ? AND slot = ? AND trang_thai = 2 AND tra_luc >= ?")
        .bind(nd.id, slot, tuanDau).first();
      const soTuan = Number((tuanSt && tuanSt.n) || 0) + 1;
      const drawKey = 'dt:'+nd.id+':'+slot+':'+row.id+':'+khoa;
      let draw = c.requestMemo?.get(drawKey);
      if (!draw) {
        let tongNghich = 0;
        for (const [, v] of DT_THUONG.vat) tongNghich += 1e12 / Math.max(1, v);
        let rc = Math.random() * tongNghich;
        let monVat = DT_THUONG.vat[0][0], giaVat = DT_THUONG.vat[0][1];
        for (const [id, v] of DT_THUONG.vat) {
          rc -= 1e12 / Math.max(1, v);
          if (rc <= 0) { monVat = id; giaVat = v; break; }
        }
        draw = { monVat, giaVat }; c.requestMemo?.set(drawKey, draw);
      }
      const {monVat,giaVat} = draw;
      const vat = them(monVat, 1);
      const gold = Math.max(1000, Math.round(giaVat / 100000));
      hero.gold = (Number(hero.gold) || 0) + gold;
      let moc = null, vong = null;
      for (const [m, id] of DT_THUONG.moc) if (m === soTong) moc = { moc: m, ...them(id, 1) };
      if (soTuan > 0 && soTuan % 10 === 0) {
        const chi = Math.min(DT_THUONG.vong.length, Math.floor(soTuan / 10)) - 1;
        const id = (DT_THUONG.vong[chi] || [])[0];
        if (id) vong = { so: soTuan, ...them(id, 1) };
      }
      for (const item of grants) if (!nhanMon(hero, item)) return loi(409, "Hành trang không đủ chỗ — nhiệm vụ và quyền thưởng được giữ lại");
      const need = EXP_TABLE[Math.min(Math.max(lvl - 1, 0), EXP_TABLE.length - 1)] || 1e9;
      const expT = Math.max(1, Math.round(need * 0.02));
      congExp(hero, expT);   // F0: một quy tắc lên cấp duy nhất (thuong.js)
      congNangDong(hero, 1);

 datauRelease(hero);
 const response=commitNpcOperation(hero,row,operation,{ok:true,msg:'Đã trả nhiệm vụ '+q.ten,tin:['Đã trả nhiệm vụ '+q.ten],thuong:{exp:expT,gold,vat,moc,vong,tong:soTong,tuan:soTuan},nv:hero});
 await chayNT(raw,[...activityWrite(raw,nd.id,slot,hero,row),
  raw.prepare("UPDATE da_tau SET trang_thai=2,tra_luc=datetime('now') WHERE id=? AND user_id=? AND slot=? AND character_id=? AND ngay=? AND trang_thai=1 AND contract=?").bind(khoa,nd.id,slot,row.id,ngay,q.contract),chanNT(raw),
  raw.prepare("INSERT INTO da_tau_thuong(user_id,slot,character_id,ngay,khoa,vat,gold,exp,moc,vong,luc) VALUES(?,?,?,?,?,?,?,?,?,?,datetime('now'))").bind(nd.id,slot,row.id,ngay,khoa,monVat,gold,expT,moc?moc.moc:null,vong?vong.so:null),chanNT(raw)]);
 return json({...response,ds:await cuaToi(),homNay:await homNay()});
}
