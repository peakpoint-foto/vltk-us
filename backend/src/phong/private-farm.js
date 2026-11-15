import {privatePositionBinding,assertPositionBinding} from '../private-position.js';
import {json} from '../util.js';
import {PRIVATE_BUDGET_KEY} from '../private-farm-combat.js';
import {PrivateFarmStore} from '../private-farm-store.js';
import {payPrivateCastPacket} from '../private-cast-payment.js';
import {XungDot,SO_LAN_THU} from '../nguyentu.js';
import {requirePrivateFarm,readPrivateBody,checkPrivateAction,privateFarmAuthority,privateFarmRoomName,PrivateFarmError,privateFarmFailure} from '../private-farm-access.js';
export async function privateFarmRoom(ph,request){
 try{
  requirePrivateFarm(ph.env);if(request.method!=='POST')throw new PrivateFarmError(405,'Phương thức không hợp lệ');
  const body=await readPrivateBody(request);checkPrivateAction(body,['owner','position','viec','packet']);
  const name=privateFarmRoomName(body.owner),expected=ph.env.PHONG.idFromName(name);
  if(ph.state.id?.toString()!==expected.toString())throw new PrivateFarmError(403,'Phòng luyện công không khớp nhân vật');
  // Gateway binding fences delayed entry before it can reset a newer stream.
  // Both checks run inside the character queue; the second precedes save/return.
  const admission={admit:async()=>{const fresh=await privateFarmAuthority(ph.env,body.owner);assertPositionBinding(fresh.hero,body.owner.characterId,body.owner.zone,body.position===undefined?null:body.position);return fresh;},confirm:async authority=>{const fresh=await privateFarmAuthority(ph.env,body.owner);assertPositionBinding(fresh.hero,body.owner.characterId,body.owner.zone,privatePositionBinding(authority.hero,body.owner.characterId,body.owner.zone));return fresh;},pay:async (intent,authority)=>{
   for(let i=0;i<SO_LAN_THU;i++){
    try{return await payPrivateCastPacket(ph.env,body.owner,intent,privatePositionBinding(authority.hero,body.owner.characterId,body.owner.zone));}
    catch(error){if(!(error instanceof XungDot)||i===SO_LAN_THU-1)throw error;}
   }
  }};
  const store=new PrivateFarmStore(ph.state.storage,body.owner);
  const result=body.viec==='vao'?await store.enter(admission):body.viec==='xem'?await store.peek(admission):await store.command(body.packet,undefined,admission);
  return json({pve:{owner:body.owner,...result}});
 }catch(error){return privateFarmFailure(error);}
}

// Earned rewards drain even with the producer disabled and without a live position.
export async function privateFarmAlarm(ph){
 const storage=ph.state?.storage;if(typeof storage?.list!=='function')return false;
 const budgets=await storage.list({prefix:PRIVATE_BUDGET_KEY});
 if(!budgets.size){
  if((await storage.list({prefix:'pve:v2:',limit:1})).size)throw Error('private-budget-missing');
  return false;
 }
 const budget=budgets.get(PRIVATE_BUDGET_KEY);if(!budget)throw Error('private-budget-missing');
 const rows=await storage.list({prefix:'pve:v2:zone:'});
 const first=[...rows].find(([key,value])=>key.endsWith(':meta')&&value?.owner);
 if(!first)throw Error('private-alarm-zone-missing');
 if(first[0]!==`pve:v2:zone:${first[1].owner.zone}:meta`)throw Error('private-alarm-zone-invalid');
 const owner={...budget.owner,zone:first[1].owner.zone},store=new PrivateFarmStore(storage,owner);
 // Recheck the freshly loaded owner INSIDE the shared queue before D1 or writes.
 await store.retry(ph.env.DB,{verify:current=>{
  const expected=ph.env.PHONG.idFromName(privateFarmRoomName(current));
  if(ph.state.id?.toString()!==expected.toString())throw Error('private-alarm-room-mismatch');
 }});
 return true;
}
