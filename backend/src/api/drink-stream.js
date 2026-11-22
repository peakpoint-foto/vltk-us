import {json,loi,SO_O} from '../util.js';
import {activityOwner,activityWrite} from '../activity-schema.js';
import {chayNT} from '../nguyentu.js';
import {issueDrinkStream} from '../drink-stream.js';
import {initializeMovementAnchor} from '../movement-anchor.js';
import {reviveOnRelog} from '../death-relog.js';
export async function openDrinkStream(c){
  const body=await c.request.json().catch(()=>({})),slot=Number(body.o);
  if(!Number.isInteger(slot)||slot<0||slot>=SO_O)return loi(400,'Ô nhân vật không hợp lệ');
  const raw=c.env.DB.raw,row=await raw.prepare('SELECT id, data, ver FROM characters WHERE user_id = ? AND slot = ?').bind(c.nd.id,slot).first();
  if(!row||!activityOwner(c,row,slot))return loi(409,'Nhân vật đã thay đổi — hãy vào lại nhân vật');
  let hero=JSON.parse(row.data),clearPld=false;
  // chết → thoát → vào lại: chỉ ô đang được vào; Tống Kim và hoạt động có sổ riêng thì giữ nguyên.
  // Lỗi tính chỉ số/vị trí: giữ nguyên trạng thái chết (như bản cũ ở /toi), không chặn việc vào nhân vật.
  try{const revived=structuredClone(hero);if(reviveOnRelog(revived)){clearPld=hero.pld!==undefined&&revived.pld===undefined;hero=revived;}}catch{}
  if(!initializeMovementAnchor(hero).ok)return loi(409,'Vị trí trong phòng cần được khôi phục qua luồng phòng','can-khoi-phuc-vi-tri');
  const drinks=issueDrinkStream(hero,row.id);
  await chayNT(raw,activityWrite(raw,c.nd.id,slot,hero,row));
  return json({drinks,nv:clearPld?{...hero,pld:null}:hero,character:{cid:row.id,ver:row.ver+1,epoch:hero.srv?.travelEpoch??0}});
}
