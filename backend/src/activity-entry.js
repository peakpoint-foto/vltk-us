import {json} from './util.js';
import {beginMovementIntent,commitMovementIntent} from './movement-intent.js';
import {drinkSnapshot} from './drink-stream.js';
import {savedMovementPosition} from './movement-anchor.js';

const frame=(hero,row)=>({nv:hero,drinks:drinkSnapshot(hero,row.id),character:{cid:row.id,ver:row.ver,epoch:hero.srv?.travelEpoch??0}});
export const activityEntryDenial=(row,status,message)=>json({...frame(JSON.parse(row.data),row),loi:message},status);
export function activityEntryReply(hero,row,ticket,payload={}){
  const point=savedMovementPosition(hero);
  return json({...payload,...frame(hero,row),travel:{kind:'activity-enter',cid:row.id,stream:ticket.stream,seq:ticket.seq,replay:ticket.replay},di:{z:point.z,at:[point.x,point.y]}});
}
export function beginActivityEntry(hero,row,body,activity){
  // Temporary legacy caller path while client entry is being migrated. The
  // shared /travel route always sets kind and therefore requires an intent.
  if(body.kind!=='activity-enter'&&body.intent===undefined)return null;
  const deny=(status,message)=>({response:json({...frame(hero,row),loi:message},status)});
  if(body.activity!==undefined&&body.activity!==activity)return deny(400,'Hoạt động không khớp');
  if(activity==='va'&&body.cap!==undefined&&(!Number.isInteger(body.cap)||![1,2].includes(body.cap)))return deny(400,'Bậc ải không hợp lệ');
  const fingerprint=JSON.stringify(['activity-enter',activity,activity==='va'?body.cap??null:null,body.test===1?1:0,body.intent?.from,body.intent?.epoch]);
  const ticket=beginMovementIntent(hero,row.id,body.intent,fingerprint);
  if(!ticket.ok)return deny(409,'Yêu cầu vào ải đã cũ hoặc không đúng thứ tự');
  if(ticket.replay)return {response:activityEntryReply(hero,row,ticket)};
  return {ticket};
}
export function commitActivityEntry(hero,ticket,di,run){
  if(ticket)commitMovementIntent(hero,ticket,{...di,run,epoch:hero.srv.travelEpoch});
}
