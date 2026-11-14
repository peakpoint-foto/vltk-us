import {json} from '../util.js';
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
