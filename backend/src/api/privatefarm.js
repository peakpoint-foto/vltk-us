import {privatePositionBinding,assertPositionBinding} from '../private-position.js';
import {privateFarmResourceReply} from '../private-farm-resource-reply.js';
import {json} from '../util.js';
import {XungDot} from '../nguyentu.js';
import {enrollPrivateFarm} from '../private-farm-legacy.js';
import {activityOwner} from '../activity-schema.js';
import {requirePrivateFarm,readPrivateBody,checkPrivateAction,readPrivateCharacter,privateFarmRoomName,samePrivateOwner,PrivateFarmError,privateFarmFailure} from '../private-farm-access.js';
// Staged transport only. The environment switch remains absent in staging;
// Queued D1 admission and paid cast IDs supply authority; source event lifetime,
// pulse counts, spatial/mana/client rollout remain gated.
export async function privateFarm(c){
 try{
  requirePrivateFarm(c.env);const body=await readPrivateBody(c.request);checkPrivateAction(body,['o','viec','packet']);
  const db=c.env.DB.raw,initial=await readPrivateCharacter(db,c.nd.id,body.o);
  if(!activityOwner(c,initial.row,body.o))throw new PrivateFarmError(409,'Nhân vật đã thay đổi, hãy vào lại nhân vật');
  await enrollPrivateFarm(db,initial.owner,initial.row,initial.hero);
  const name=privateFarmRoomName(initial.owner),id=c.env.PHONG.idFromName(name),room=c.env.PHONG.get(id);
  const response=await room.fetch(new Request('https://phong/private-farm',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({owner:initial.owner,position:privatePositionBinding(initial.hero,initial.owner.characterId,initial.owner.zone),viec:body.viec,...(body.packet!==undefined?{packet:body.packet}:{})})}));
  const current=await readPrivateCharacter(db,c.nd.id,body.o);
  if(!samePrivateOwner(initial.owner,current.owner))throw new PrivateFarmError(409,'Nhân vật hoặc bản đồ đã thay đổi, hãy đồng bộ lại');
  assertPositionBinding(current.hero,current.owner.characterId,current.owner.zone,privatePositionBinding(initial.hero,initial.owner.characterId,initial.owner.zone));
  const result=await response.json(),resources=privateFarmResourceReply(current.hero,current.owner.characterId);return json({...result,...(resources?{privateResources:resources}:{})},response.status);
 }catch(error){if(error instanceof XungDot)throw error;return privateFarmFailure(error);}
}
