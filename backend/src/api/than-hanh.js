// /api/than-hanh: Thần Hành Phù "Thiết đặt điểm hồi sinh" — đặt điểm trở về cho Thổ Địa Phù (hero.srv.portal)
// tại chỗ đang đứng ở bãi luyện công. (Đi thành / bãi luyện công dùng /api/travel kind "than-hanh".)
import {SO_O,json,loi} from '../util.js';
import CATALOG from '../travel-catalog.json';
import {activityOwner,activityWrite} from '../activity-schema.js';
import {chayNT} from '../nguyentu.js';
import {savedMovementPosition} from '../movement-anchor.js';
import {validQcSpawn} from '../quai-chung-spawn.js';
import {movementTerrain} from '../movement-terrain.js';
import {qcZoneEnabled} from '../quai-chung-rules.js';
import {THAN_HANH,thanHanhCam} from '../tui-phu.js';

export async function thanHanh(c){
  const body=(await c.request.json().catch(()=>null))||{},slot=body.o??0;
  if(!Number.isInteger(slot)||slot<0||slot>=SO_O||!Number.isSafeInteger(body.u)||body.u<=0)return loi(400,'Yêu cầu không hợp lệ');
  const raw=c.env.DB.raw,row=await raw.prepare('SELECT id,data,ver FROM characters WHERE user_id=? AND slot=?').bind(c.nd.id,slot).first();
  if(!row||!activityOwner(c,row,slot))return loi(409,'Nhân vật đã thay đổi');
  const hero=JSON.parse(row.data),origin=savedMovementPosition(hero);
  if(!origin)return loi(409,'Hãy vào lại nhân vật để khôi phục vị trí');
  if(hero.srv?.chet||Number(hero.srv?.mau?.hp)<=0&&hero.srv?.mau?.t>0)return loi(403,'Nhân vật trọng thương');
  if(!hero.bag?.some(b=>b?.u===body.u&&b.k===THAN_HANH.k&&Number(b.n)>0))return loi(403,'Không có Thần Hành Phù trong túi');
  const refuse=thanHanhCam(hero,origin.z);if(refuse)return loi(403,refuse);
  if(!['chính','phụ'].includes(CATALOG.zones[origin.z]?.kind))return loi(403,'Chỉ đặt điểm hồi sinh ở bãi luyện công');
  if(!validQcSpawn(movementTerrain(origin.z),origin.x,origin.y))return loi(403,'Vị trí này chưa hợp lệ để đặt điểm hồi sinh');
  hero.srv.portal={cid:row.id,z:origin.z,x:origin.x,y:origin.y,...(origin.c===1&&qcZoneEnabled(origin.z)?{c:1}:{})};
  try{await chayNT(raw,activityWrite(raw,c.nd.id,slot,hero,row));}catch{return loi(409,'Dữ liệu nhân vật đã thay đổi — thử lại');}
  return json({nv:hero,msg:'Đã đặt điểm hồi sinh tại đây — lần sau dùng Thổ Địa Phù sẽ trở về nơi này'});
}
