import CATALOG from './pve-catalog.json';
import {PveWorldError} from './pve-world.js';
export const pveUuid=value=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(value);
const positive=n=>Number.isSafeInteger(n)&&n>0;
export const pveOwnerError=()=>{throw new PveWorldError('Nhân vật hoặc phiên bãi đã thay đổi — hãy mở lại bãi','pve-owner');};
export function validPveOwnerRequest(body){
  return body&&typeof body==='object'&&!Array.isArray(body)&&Object.keys(body).length===5&&['uid','o','cid','zone','membership'].every(k=>Object.hasOwn(body,k))&&positive(body.uid)&&positive(body.cid)&&Number.isSafeInteger(body.o)&&body.o>=0&&body.o<=2&&Number.isSafeInteger(body.zone)&&body.zone>=0&&pveUuid(body.membership);
}
// One SQL snapshot binds character/version, current map and durable visit history.
export async function readPveActionOwner(db,body){
  if(!validPveOwnerRequest(body))pveOwnerError();
  const row=await db.prepare('SELECT c.id, c.data, c.ver, v.revision AS visit FROM characters c LEFT JOIN pve_visits v ON v.character_id = c.id WHERE c.user_id = ? AND c.slot = ?').bind(body.uid,body.o).first();
  if(!row||row.id!==body.cid||!Number.isSafeInteger(row.ver)||row.ver<0||!Number.isSafeInteger(row.visit)||row.visit<0)pveOwnerError();
  let hero;try{hero=JSON.parse(row.data);}catch{pveOwnerError();}
  const p=hero?.srv?.pve,w=p?.world,zone=hero?.viTri?.z??hero?.srv?.vt?.z??0;
  if(zone!==body.zone||!Number.isSafeInteger(zone)||!p||p.v!==2||p.cid!==body.cid||p.zone!==zone||p.visit!==row.visit||p.epoch!==body.membership||!positive(p.rev)||Object.hasOwn(p,'actors')||!w||Object.keys(w).length!==3||!pveUuid(w.epoch)||w.nativeSource!==CATALOG.zones[zone]?.nativeSpawns?.sha256||w.hpSource!==CATALOG.hpSource)pveOwnerError();
  return {row,context:{cid:row.id,zone,visit:row.visit,membership:p.epoch,world:w.epoch,nativeSource:w.nativeSource,hpSource:w.hpSource}};
}
export function samePveOwner(a,b){return a.row.id===b.row.id&&a.row.ver===b.row.ver&&Object.keys(a.context).every(k=>a.context[k]===b.context[k]);}
