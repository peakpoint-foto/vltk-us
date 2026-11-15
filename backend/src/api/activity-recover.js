import {SO_O,json,loi} from '../util.js';
import {activityOwner,activityWrite} from '../activity-schema.js';
import {chayNT,XungDot} from '../nguyentu.js';
import {beginMovementIntent,commitMovementIntent} from '../movement-intent.js';
import {orphanRecoveryView,orphanDestination} from '../activity-orphan.js';
import {characterStateView} from '../character-state-view.js';
import {savedMovementPosition} from '../movement-anchor.js';
import {serverTransfer} from '../server-transfer.js';

export async function recoverActivity(c,body){
  const slot=body.o??0;
  if(!Number.isInteger(slot)||slot<0||slot>=SO_O)return loi(400,'Ô nhân vật không hợp lệ');
  const raw=c.env.DB.raw,row=await raw.prepare('SELECT id,data,ver FROM characters WHERE user_id = ? AND slot = ?').bind(c.nd.id,slot).first();
  if(!row||!activityOwner(c,row,slot))return loi(409,'Nhân vật đã thay đổi — hãy vào lại nhân vật');
  const hero=JSON.parse(row.data),deny=async(status,message)=>json({...await characterStateView(JSON.parse(row.data),row),loi:message},status);
  if(!['va','vd'].includes(body.activity)||typeof body.run!=='string'||body.run.length>80||body.z!==undefined)return deny(400,'Yêu cầu khôi phục ải không hợp lệ');
  const fingerprint=JSON.stringify(['activity-recover',body.activity,body.run,body.intent?.from,body.intent?.epoch]);
  const ticket=beginMovementIntent(hero,row.id,body.intent,fingerprint);
  if(!ticket.ok)return deny(409,'Yêu cầu khôi phục đã cũ hoặc không đúng thứ tự');
  let saved=false;
  if(!ticket.replay){
    const offered=await orphanRecoveryView(hero,row.id);
    if(!offered||offered.activity!==body.activity||offered.run!==body.run)return deny(409,'Dữ liệu lượt chơi đã thay đổi — cần đối soát');
    const point=orphanDestination(offered.activity),di=serverTransfer(hero,point.z,point.x,point.y);
    // Transport only: preserve health/death, all activity records and rewards.
    commitMovementIntent(hero,ticket,{...di,epoch:hero.srv.travelEpoch});
    try{await chayNT(raw,activityWrite(raw,c.nd.id,slot,hero,row));}catch(error){if(error instanceof XungDot)return deny(409,'Dữ liệu lượt chơi đã thay đổi — cần đối soát');throw error;}saved=true;
  }
  const point=savedMovementPosition(hero);
  return json({...await characterStateView(hero,{...row,ver:row.ver+(saved?1:0)}),travel:{kind:'activity-recover',cid:row.id,stream:ticket.stream,seq:ticket.seq,replay:ticket.replay},di:{z:point.z,at:[point.x,point.y]}});
}
