import SOURCE from './private-farm-source.json';
import QC from './quai-chung-config.json';
import {zoneNhanVat} from './zone.js';
export const PRIVATE_BUDGET_ANCHOR=Number(Object.keys(SOURCE.maps)[0]);
import {loi} from './util.js';
export const PRIVATE_FARM_ACCESS=Object.freeze({positionMs:15000,futureMs:1000,bodyBytes:32768});
const integer=(n,lo,hi=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=lo&&n<=hi;
export class PrivateFarmError extends Error{
 constructor(status,message,code='private-farm'){super(message);this.status=status;this.code=code;}
}
export function requirePrivateFarm(env){if(env.PRIVATE_FARM_V2!=='1')throw new PrivateFarmError(501,'Chức năng luyện công mới chưa được mở','chua-ho-tro');}
export function privateFarmRoomName(o){
 if(!o||Object.keys(o).sort().join(',')!=='characterId,slot,uid,zone'||!integer(o.uid,1)||!integer(o.characterId,1)||!integer(o.slot,0,2)||!integer(o.zone,1)||!SOURCE.maps[o.zone])throw new PrivateFarmError(400,'Thông tin nhân vật không hợp lệ');
 return`private-farm-v2:${o.uid}:${o.slot}:${o.characterId}`;
}
export const samePrivateOwner=(a,b)=>a.uid===b.uid&&a.slot===b.slot&&a.characterId===b.characterId&&a.zone===b.zone;
export async function readPrivateCharacter(db,uid,slot,now){
 if(!integer(uid,1)||!integer(slot,0,2))throw new PrivateFarmError(400,'Ô nhân vật không hợp lệ');
 const row=await db.prepare('SELECT id,data,ver FROM characters WHERE user_id=? AND slot=?').bind(uid,slot).first();
 if(!row)throw new PrivateFarmError(409,'Nhân vật đã thay đổi, hãy vào lại nhân vật');
 const hero=JSON.parse(row.data),vt=hero.srv?.vt,at=now??Date.now();
 if(!vt||!integer(vt.z,1)||!SOURCE.maps[vt.z]||zoneNhanVat(hero)!==vt.z||vt.c!==0||!Number.isFinite(vt.x)||!Number.isFinite(vt.y)||!Number.isFinite(vt.t)||vt.t<=0||at-vt.t< -PRIVATE_FARM_ACCESS.futureMs||at-vt.t>PRIVATE_FARM_ACCESS.positionMs)throw new PrivateFarmError(409,'Chờ đồng bộ vị trí bãi riêng rồi thử lại');
 const min=SOURCE.maps[vt.z].entryLevel;
 if(!Number.isInteger(min)||!integer(Number(hero.lvl),min))throw new PrivateFarmError(409,'Nhân vật chưa đủ cấp vào bãi luyện công này');
 if(hero.srv?.chet||(hero.srv?.mau?.hp!==undefined&&(!Number.isFinite(Number(hero.srv.mau.hp))||Number(hero.srv.mau.hp)<=0)))throw new PrivateFarmError(409,'Hãy hồi sinh trước khi vào bãi luyện công');
 return{row,hero,owner:{uid,slot,characterId:row.id,zone:vt.z}};
}
export async function readPrivateBody(request){
 const reader=request.body?.getReader(),parts=[];let size=0;
 try{
  if(reader)for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>PRIVATE_FARM_ACCESS.bodyBytes){void reader.cancel().catch(()=>{});throw new PrivateFarmError(413,'Yêu cầu luyện công quá lớn');}parts.push(value);}
 }finally{reader?.releaseLock();}
 const bytes=new Uint8Array(size);let offset=0;for(const p of parts){bytes.set(p,offset);offset+=p.byteLength;}
 try{const body=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));if(!body||typeof body!=='object'||Array.isArray(body))throw Error();return body;}catch{throw new PrivateFarmError(400,'Yêu cầu luyện công không hợp lệ');}
}
export function checkPrivateAction(body,allowed){
 if(Object.keys(body).some(k=>!allowed.includes(k))||!['vao','xem','lenh'].includes(body.viec)||(body.viec==='lenh'?!body.packet:body.packet!==undefined))throw new PrivateFarmError(400,'Yêu cầu luyện công không hợp lệ');
}
export function privateFarmFailure(error){
 if(error instanceof PrivateFarmError)return loi(error.status,error.message,error.code);
 if(/^private-position-/.test(error?.message))return loi(409,'Phiên bản đồ đã thay đổi — hãy vào lại bãi riêng','private-position');
 if(error?.message==='private-unlearned-skill')return loi(403,'Nhân vật chưa học chiêu thức này','chieu-chua-hoc');
 if(/^private-cast-(required|missing|nondamaging|capacity|cooldown|resource|payload-mismatch|replay-expired|expired|exhausted)$/.test(error?.message))return loi(409,'Chiêu thức chưa được xác nhận hoặc chưa sẵn sàng, hãy đồng bộ lại','private-cast');
 if(/^private-skill-(id|level|unavailable)$/.test(error?.message))return loi(403,'Chiêu thức chưa đủ điều kiện sử dụng','private-skill');
 if(error?.message==='private-boss-unearned')return loi(409,'Chưa đủ lượt hạ quái để xuất hiện thủ lĩnh','boss-chua-du');
 if(/^private-(packet|spawn|retire|boss|hit|cast)-shape$/.test(error?.message))return loi(400,'Yêu cầu luyện công không hợp lệ','private-packet');
 if(/^private-(stale-stream|stale-sequence|sequence-gap|payload-mismatch)$/.test(error?.message))return loi(409,'Phiên luyện công đã thay đổi, hãy đồng bộ lại','private-stream');
 console.error('Private farm unavailable:',error?.message||'unknown');return loi(503,'Bãi luyện công tạm thời không khả dụng','thu-lai-sau');
}

// Shared damage admission uses the actual QC zone, never the private anchor's level.
export async function readSharedFarmCharacter(db,uid,slot,zone){
 if(!integer(uid,1)||!integer(slot,0,2)||!integer(zone,1,99999)||!QC.zones[zone])throw new PrivateFarmError(400,'Thông tin bãi chung không hợp lệ');
 const row=await db.prepare('SELECT id,data,ver FROM characters WHERE user_id=? AND slot=?').bind(uid,slot).first();
 if(!row)throw new PrivateFarmError(409,'Nhân vật đã thay đổi');
 const hero=JSON.parse(row.data),vt=hero.srv?.vt,now=Date.now();
 if(!integer(Number(hero.lvl),1,200)||!vt||vt.z!==zone||zoneNhanVat(hero)!==zone||vt.c!==1||!Number.isFinite(vt.x)||!Number.isFinite(vt.y)||!Number.isFinite(vt.t)||vt.t<=0||now-vt.t< -PRIVATE_FARM_ACCESS.futureMs||now-vt.t>PRIVATE_FARM_ACCESS.positionMs||hero.srv?.chet||(hero.srv?.mau?.hp!==undefined&&(!Number.isFinite(Number(hero.srv.mau.hp))||Number(hero.srv.mau.hp)<=0)))throw new PrivateFarmError(409,'Chờ đồng bộ nhân vật và bãi chung');
 return{row,hero,owner:{uid,slot,characterId:row.id,zone}};
}

// Admission-time stats are trusted only from a fresh authenticated character row.
// Confirmation reuses this guard before a store commit; publication has its own
// CID checks and deliberately does not require a live or currently present hero.
export async function privateFarmAuthority(env,expected){
 requirePrivateFarm(env);const current=await readPrivateCharacter(env.DB,expected.uid,expected.slot);requirePrivateFarm(env);
 if(!samePrivateOwner(current.owner,expected))throw new PrivateFarmError(409,'Nhân vật hoặc bản đồ đã thay đổi');
 if(current.hero.srv?.privateFarmV2!==1||current.hero.srv?.privateFarmBossV2!==1)throw new PrivateFarmError(409,'Hãy vào lại bãi riêng để đồng bộ nhân vật','private-authority');
 return{owner:current.owner,hero:current.hero,now:Date.now()};
}
