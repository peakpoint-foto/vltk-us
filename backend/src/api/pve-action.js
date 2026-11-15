import {json,loi} from '../util.js';
import {activityOwner} from '../activity-schema.js';
import {XungDot} from '../nguyentu.js';
import {ensurePveSchema} from '../pve-schema.js';
import {PveWorldError} from '../pve-world.js';
import {readPveActionOwner,validPveOwnerRequest} from '../pve-action-owner.js';

// One authenticated action: the caller names target/skill; the world owns damage,
// death observation and the single receipt.
export async function openPveAction(c){
  if(c.env.PVE_ACTOR_PREVIEW!=='1')return loi(404,'Phiên hành động thử chưa được mở');
  const body=await c.request.json().catch(()=>null);
  if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).length!==7||!['o','cid','zone','membership','stream','seq','intent'].every(k=>Object.hasOwn(body,k)))return loi(400,'Yêu cầu hành động không hợp lệ');
  const owner={o:body.o,cid:body.cid,zone:body.zone,membership:body.membership,uid:c.nd.id};
  if(!validPveOwnerRequest(owner))return loi(400,'Nhân vật hoặc phiên bãi không hợp lệ');
  if(!Number.isSafeInteger(body.seq)||body.seq<1||typeof body.stream!=='string'||!body.intent||typeof body.intent!=='object'||Array.isArray(body.intent))return loi(400,'Thứ tự hành động không hợp lệ');
  const db=c.env.DB.raw;await ensurePveSchema(db);
  try{
    const before=await readPveActionOwner(db,owner);
    if(!activityOwner(c,before.row,body.o))return loi(409,'Nhân vật đã thay đổi');
    const ns=c.env.PVE_WORLDS;if(!ns?.idFromName||!ns?.get)return loi(503,'World chung chưa được cấu hình');
    const response=await ns.get(ns.idFromName('field-'+body.zone)).fetch('https://pve/action',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({owner,action:{stream:body.stream,seq:body.seq,intent:body.intent}})});
    const payload=await response.json().catch(()=>null);
    if(!response.ok)return loi(response.status>=400&&response.status<600?response.status:503,payload?.msg||'Hành động chưa được chấp nhận',payload?.ma||'pve-action');
    if(!payload||typeof payload.stream!=='string'||!Number.isSafeInteger(payload.seq)||typeof payload.replayed!=='boolean'||!payload.result||typeof payload.result!=='object')return loi(503,'Phản hồi hành động không khớp');
    return json(payload);
  }catch(e){
    if(e instanceof PveWorldError)return loi(e.status,e.message,e.code);
    if(e instanceof XungDot)return loi(409,'Dữ liệu nhân vật đang thay đổi — thử lại');
    throw e;
  }
}
