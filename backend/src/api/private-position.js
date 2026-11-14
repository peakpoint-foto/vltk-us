import {json,loi,SO_O} from '../util.js';
import {activityOwner,activityWrite} from '../activity-schema.js';
import {chayNT} from '../nguyentu.js';
import {privateFarmEnrolled} from '../private-farm-legacy.js';
import {privateManaEnabled} from '../private-mana.js';
import {privatePositionEnabled,issuePrivatePosition} from '../private-position.js';
import {zoneNhanVat} from '../zone.js';
export async function openPrivatePosition(c){
 const body=await c.request.json().catch(()=>null),slot=body?.o;
 if(!body||Object.keys(body).join(',')!=='o'||!Number.isInteger(slot)||slot<0||slot>=SO_O)return loi(400,'Ô nhân vật không hợp lệ');
 const raw=c.env.DB.raw,row=await raw.prepare('SELECT id, data, ver FROM characters WHERE user_id = ? AND slot = ?').bind(c.nd.id,slot).first();
 if(!row||!activityOwner(c,row,slot))return loi(409,'Nhân vật đã thay đổi — hãy vào lại nhân vật');
 const hero=JSON.parse(row.data);
 if(!privatePositionEnabled(hero)&&(c.env.PRIVATE_FARM_V2!=='1'||!privateFarmEnrolled(hero)&&!privateManaEnabled(hero)))return loi(501,'Chức năng luyện công mới chưa được mở');
 let position;try{position=issuePrivatePosition(hero,row.id,zoneNhanVat(hero));}catch{return loi(409,'Phiên vị trí không hợp lệ — hãy vào lại nhân vật','private-position');}
 await chayNT(raw,activityWrite(raw,c.nd.id,slot,hero,row));
 return json({position});
}
