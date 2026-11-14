import {json} from '../util.js';
import {PrivateFarmStore} from '../private-farm-store.js';
import QC from '../quai-chung-config.json';
import {PRIVATE_BUDGET_ANCHOR,requirePrivateFarm,readPrivateBody,privateFarmRoomName,readSharedFarmCharacter,PrivateFarmError,privateFarmFailure} from '../private-farm-access.js';
export async function privateBudgetRoom(ph,request){
 try{
  requirePrivateFarm(ph.env);if(request.method!=='POST')throw new PrivateFarmError(405,'Phương thức không hợp lệ');
  const body=await readPrivateBody(request),o=body.owner;
  if(Object.keys(body).sort().join(',')!=='owner,targets'||!o||Object.keys(o).sort().join(',')!=='characterId,slot,uid,zone'||!Number.isSafeInteger(o.zone)||!QC.zones[o.zone]||!Array.isArray(body.targets)||body.targets.length>64||body.targets.some(u=>!Number.isSafeInteger(u)||u<1||u>0x7fffffff)||new Set(body.targets).size!==body.targets.length)throw new PrivateFarmError(400,'Yêu cầu ngân sách không hợp lệ');
  const anchor={...o,zone:PRIVATE_BUDGET_ANCHOR},expected=ph.env.PHONG.idFromName(privateFarmRoomName(anchor));
  if(ph.state.id?.toString()!==expected.toString())throw new PrivateFarmError(403,'Phòng ngân sách không khớp nhân vật');
  const store=new PrivateFarmStore(ph.state.storage,anchor);
  const budget=await store.reserveShared({zone:o.zone,targets:body.targets},async()=>{
   const current=await readSharedFarmCharacter(ph.env.DB,o.uid,o.slot,o.zone);
   if(current.owner.characterId!==o.characterId)throw new PrivateFarmError(409,'Nhân vật đã thay đổi');
   return current;
  });
  return json({budget});
 }catch(error){return privateFarmFailure(error);}
}
