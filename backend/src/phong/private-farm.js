import {json} from '../util.js';
import {PRIVATE_BUDGET_KEY} from '../private-farm-combat.js';
import {PrivateFarmStore} from '../private-farm-store.js';
import {requirePrivateFarm,readPrivateBody,checkPrivateAction,readPrivateCharacter,privateFarmRoomName,samePrivateOwner,PrivateFarmError,privateFarmFailure} from '../private-farm-access.js';
export async function privateFarmRoom(ph,request){
 try{
  requirePrivateFarm(ph.env);if(request.method!=='POST')throw new PrivateFarmError(405,'Phương thức không hợp lệ');
  const body=await readPrivateBody(request);checkPrivateAction(body,['owner','viec','packet']);
  const name=privateFarmRoomName(body.owner),expected=ph.env.PHONG.idFromName(name);
  if(ph.state.id?.toString()!==expected.toString())throw new PrivateFarmError(403,'Phòng luyện công không khớp nhân vật');
  const initial=await readPrivateCharacter(ph.env.DB,body.owner.uid,body.owner.slot);
  if(!samePrivateOwner(initial.owner,body.owner))throw new PrivateFarmError(409,'Nhân vật hoặc bản đồ đã thay đổi');
  // Map pools share the character DO and storage queue; each operation reloads its zone.
  const store=new PrivateFarmStore(ph.state.storage,body.owner);
  const result=body.viec==='vao'?await store.enter():body.viec==='xem'?await store.peek():await store.command(body.packet);
  const current=await readPrivateCharacter(ph.env.DB,body.owner.uid,body.owner.slot);
  if(!samePrivateOwner(current.owner,body.owner))throw new PrivateFarmError(409,'Nhân vật hoặc bản đồ đã thay đổi');
  return json({pve:{owner:current.owner,...result}});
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
