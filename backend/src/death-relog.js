// Chết rồi thoát game: lần vào lại nhân vật (POST /api/drink-stream, mở phiên chơi) được hồi sinh tại thành của rương đã mở gần nhất
// (hero.revival, do api/mokho.js ghi), mặc định Ba Lăng huyện. Ngoại lệ: đang ở chiến trường Tống Kim
// (và các hoạt động có sổ riêng: ải, Viêm Đế, Phong Hỏa) — giữ nguyên để luồng riêng đối soát.
import CATALOG from './travel-catalog.json';
import TK from './tong-kim.json';
import PH from './phong-hoa.json';
import {knownDead,applyReviveState} from './revive-state.js';
import {activityZone} from './activity-exit.js';
import {BA_LANG} from './ba-lang.js';

const town=entry=>entry&&['thành','thôn'].includes(entry.kind);
const boat=z=>Number.isInteger(z)&&z>=337&&z<=339;
export function relogDestination(hero){
  const z=hero?.viTri?.z;
  if(!Number.isInteger(z)||z===TK.bai||z===PH.bai||activityZone(z))return null;
  const r=hero.revival,pick=r&&Number.isInteger(r.map)&&town(CATALOG.zones[r.map])&&r.map!==CATALOG.signup.z?r.map:BA_LANG.zone;
  const at=CATALOG.zones[pick].at;
  return {z:pick,x:at[0],y:at[1]};
}
export function reviveOnRelog(hero,now=Date.now()){
  if(!knownDead(hero))return false;
  const dest=relogDestination(hero);
  if(!dest)return false;
  if(boat(hero.viTri.z))delete hero.pld;
  applyReviveState(hero,dest,now);
  return true;
}
