import {json,loi,SO_O} from '../util.js';
import {activityOwner,activityWrite} from '../activity-schema.js';
import {chayNT,chanNT,XungDot} from '../nguyentu.js';
import {admitPveWorld,PveWorldError} from '../pve-world.js';
import {ensurePveSchema} from '../pve-schema.js';
export async function openPveWorld(c){
  if(c.env.PVE_ACTOR_PREVIEW!=='1')return loi(404,'Bản thử quái chưa được mở');
  const body=await c.request.json().catch(()=>null);
  if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>!['o','cid','zone'].includes(k)))return loi(400,'Yêu cầu mở bãi không hợp lệ');
  const slot=Number(body.o??0),cid=Number(body.cid),zone=Number(body.zone);
  if(!Number.isInteger(slot)||slot<0||slot>=SO_O||!Number.isSafeInteger(cid)||cid<=0||!Number.isSafeInteger(zone)||zone<0)return loi(400,'Ô nhân vật, mã nhân vật hoặc bãi không hợp lệ');
  const raw=c.env.DB.raw;await ensurePveSchema(raw);
  const row=await raw.prepare('SELECT id, data, ver FROM characters WHERE user_id = ? AND slot = ?').bind(c.nd.id,slot).first();
  if(!row||row.id!==cid||!activityOwner(c,row,slot))return loi(409,'Nhân vật đã thay đổi — hãy vào lại nhân vật');
  const hero=JSON.parse(row.data);
  const storedZone=hero.viTri?.z??hero.srv?.vt?.z??0;
  if(!Number.isSafeInteger(storedZone)||storedZone!==zone)return loi(409,'Bãi đã thay đổi hoặc chưa có vị trí chuẩn — hãy tải lại trạng thái');
  const registered=await raw.prepare('SELECT revision FROM pve_visits WHERE character_id = ?').bind(cid).first(),visit=registered?.revision??0;
  if(hero.srv?.pve&&!registered)return loi(409,'Thiếu lịch sử phiên bãi — cần kiểm tra dữ liệu trước khi tiếp tục');
  if(hero.srv?.pve&&hero.srv.pve.v!==2)return loi(409,'Bản preview cũ cần đối soát trước khi vào world chung','pve-preview-version');
  const namespace=c.env.PVE_WORLDS;
  if(!namespace?.idFromName||!namespace?.get)return loi(503,'World chung chưa được cấu hình','pve-world-unavailable');
  const response=await namespace.get(namespace.idFromName('field-'+zone)).fetch('https://pve/admit',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({zone})});
  const payload=await response.json().catch(()=>null);
  if(!response.ok)return loi(response.status>=400&&response.status<600?response.status:503,payload?.msg||'World chung chưa sẵn sàng',payload?.ma||'pve-world-unavailable');
  let admitted;
  try{admitted=admitPveWorld(hero,cid,zone,visit,payload?.world);}catch(e){if(e instanceof PveWorldError)return loi(e.status,e.message,e.code);throw e;}
  if(admitted.changed)await chayNT(raw,[...activityWrite(raw,c.nd.id,slot,hero,row),raw.prepare('INSERT INTO pve_visits (character_id, revision) VALUES (?, ?) ON CONFLICT(character_id) DO UPDATE SET revision = revision WHERE revision = excluded.revision').bind(cid,visit),chanNT(raw)]);
  else {const current=await raw.prepare('SELECT id, ver FROM characters WHERE user_id = ? AND slot = ?').bind(c.nd.id,slot).first();if(!current||current.id!==cid)return loi(409,'Nhân vật đã thay đổi — hãy vào lại nhân vật');if(current.ver!==row.ver)throw new XungDot();}
  return json({pve:admitted.pve});
}
