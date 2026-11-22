import {privateResourceProfile} from '../private-resource-profile.js';
import {privateManaEnabled,settlePrivateMana,privateManaSnapshot} from '../private-mana.js';
import {SO_O,json,loi} from '../util.js';
import CATALOG from '../travel-catalog.json';
import PLD from '../phong-lang-do.json';
import PH from '../phong-hoa.json';
import {activityOwner,activityWrite} from '../activity-schema.js';
import {chayNT} from '../nguyentu.js';
import {savedMovementPosition} from '../movement-anchor.js';
import {beginMovementIntent,commitMovementIntent} from '../movement-intent.js';
import {drinkSnapshot} from '../drink-stream.js';
import {knownDead,deathToken,applyReviveState} from '../revive-state.js';
import {tinhChiso} from '../chiso.js';
import {activityView,activityZone,settleActivity} from '../activity-exit.js';
import {orphanRecoveryView} from '../activity-orphan.js';
import {serverTransfer} from '../server-transfer.js';

const town=entry=>entry&&['thành','thôn'].includes(entry.kind);
const boat=z=>Number.isInteger(z)&&z>=337&&z<=339;
function health(hero){
  const stats=privateManaEnabled(hero)?privateResourceProfile(hero):tinhChiso(hero),mau=hero.srv?.mau;
  const value=(n,max)=>n!=null&&Number.isFinite(Number(n))?Math.max(0,Math.min(max,Number(n))):max;
  return {hp:knownDead(hero)?0:value(mau?.hp,stats.hpMax),hpMax:stats.hpMax,
    mp:value(mau?.mp,stats.mpMax),mpMax:stats.mpMax};
}
// Public and ferry resurrection use the same registered movement receipt as
// transfers. Private activities are authorized by their own run/room handlers.
export async function revive(c,body){
  const slot=body.o??0;
  if(!Number.isInteger(slot)||slot<0||slot>=SO_O)return loi(400,'Ô nhân vật 0..2');
  const raw=c.env.DB.raw,row=await raw.prepare('SELECT id,data,ver FROM characters WHERE user_id = ? AND slot = ?').bind(c.nd.id,slot).first();
  if(!row||!activityOwner(c,row,slot))return loi(409,'Nhân vật đã thay đổi — hãy vào lại nhân vật');
  const hero=JSON.parse(row.data),origin=savedMovementPosition(hero);
  const frame=async(h,r)=>({nv:h,drinks:drinkSnapshot(h,r.id),character:{cid:r.id,ver:r.ver,epoch:h.srv?.travelEpoch??0},health:health(h),...(h.srv?.privateMana!==undefined?{nhipBo:{mana:privateManaSnapshot(h,r.id)}}:{}),death:{dead:knownDead(h),id:await deathToken(h,r.id)},activity:await activityView(h,r.id,savedMovementPosition(h)),recover:await orphanRecoveryView(h,r.id)});
  const deny=async(status,message,ma)=>json({...await frame(JSON.parse(row.data),row),loi:message,...(ma?{ma}:{})},status);
  if(!origin)return deny(409,'Hãy vào lại nhân vật để khôi phục vị trí');
  if(body.kind==='revive-info')return json(await frame(hero,row));
  if(body.z!==undefined&&(!Number.isSafeInteger(body.z)||body.z<=0))return deny(400,'Thành hồi sinh không hợp lệ');
  if(!body.intent)return deny(409,'Thiếu xác nhận yêu cầu hồi sinh hoặc rời ải');
  const reviving=body.kind==='revive';
  if(reviving&&(typeof body.death!=='string'||!body.death.length||body.death.length>80))return deny(400,'Xác nhận trọng thương không hợp lệ');
  if((body.activity!==undefined||body.run!==undefined)&&(!['va','vd'].includes(body.activity)||typeof body.run!=='string'||!body.run.length||body.run.length>80))return deny(400,'Lượt hoạt động không hợp lệ');
  const fingerprint=JSON.stringify(reviving?['revive',body.z??null,body.death,body.intent?.from,body.intent?.epoch,...(body.activity!==undefined?[body.activity,body.run]:[])]:['activity-exit',body.activity??null,body.run??null,body.intent?.from,body.intent?.epoch]);
  const ticket=beginMovementIntent(hero,row.id,body.intent,fingerprint);
  if(!ticket.ok)return deny(409,'Yêu cầu hồi sinh đã cũ hoặc không đúng thứ tự',ticket.reason);
  let payload={};
  const respond=async(saved)=>{
    const position=savedMovementPosition(hero);
    return json({...payload,...await frame(hero,{...row,ver:row.ver+(saved?1:0)}),
      travel:{kind:body.kind,cid:row.id,stream:ticket.stream,seq:ticket.seq,replay:ticket.replay},
      di:{z:position.z,at:[position.x,position.y]}});
  };
  // The old receipt acknowledges its effect only. Health and death in the
  // response always describe the current character, including a later death.
  if(ticket.replay)return respond(false);
  if(reviving?(!knownDead(hero)||await deathToken(hero,row.id)!==body.death):knownDead(hero))return deny(409,'Trạng thái trọng thương đã thay đổi','death-changed');
  let destination,guards=[],after=[];
  if(activityZone(origin.z)){
    const view=await activityView(hero,row.id,origin);
    if(!view||body.activity!==view.kind||body.run!==view.run)return deny(409,'Lượt hoạt động đã thay đổi','activity-changed');
    if(body.z!==undefined)return deny(400,'Hoạt động quyết định điểm trở về');
    const plan=await settleActivity(c,row,hero,view,reviving,slot);
    if(!plan.ok)return deny(plan.status,plan.message);
    destination=plan.destination;after=plan.commands;payload=plan.payload;
  }else if(!reviving||body.activity!==undefined||body.run!==undefined)return deny(403,'Không ở trong lượt hoạt động hợp lệ');
  else if(boat(origin.z)){
    if(body.z!==undefined)return deny(400,'Thuyền phu quyết định bến hồi sinh');
    destination={z:PLD.nam,x:PLD.ben.nam[origin.z-337][0],y:PLD.ben.nam[origin.z-337][1]};
    delete hero.pld;
  }else if(origin.z===PH.bai){
    if(body.z!==undefined)return deny(400,'Chiến trường quyết định điểm hồi sinh');
    const day=new Date().toISOString().slice(0,10);
    if(hero.ph?.ngay!==day||!await raw.prepare('SELECT id FROM phong_hoa WHERE user_id=? AND slot=? AND ngay=? AND ket=0').bind(c.nd.id,slot,day).first())return deny(403,'Không còn lượt tham gia chiến trường hợp lệ');
    // Recheck membership within the same batch as the character CAS. Ending
    // the session between this read and the write must abort the entire effect.
    guards=[raw.prepare('INSERT INTO chan_nt(x) SELECT NULL WHERE NOT EXISTS(SELECT 1 FROM phong_hoa WHERE user_id=? AND slot=? AND ngay=? AND ket=0)').bind(c.nd.id,slot,day)];
    destination={z:PH.bai,x:PH.hoiSinh[0][0],y:PH.hoiSinh[0][1]};
  }else{
    const source=CATALOG.zones[origin.z],target=CATALOG.zones[body.z];
    if((!source&&origin.z!==PLD.bac)||!town(target)||body.z===CATALOG.signup.z)return deny(403,'Không thể hồi sinh về thành này');
    destination={z:body.z,x:target.at[0],y:target.at[1]};
  }
  const resourceTime=Date.now(),managedRevive=reviving&&privateManaEnabled(hero);
  // Settle while still dead: expired potion tails and the dead interval cannot
  // become regeneration after the authorized revival changes health.
  const nativeStats=managedRevive?settlePrivateMana(hero,row.id,resourceTime):null;
  const di=reviving?applyReviveState(hero,destination,resourceTime,nativeStats).di:serverTransfer(hero,destination.z,destination.x,destination.y);
  // Second settle is intentional, not a duplicate: the first ran while dead
  // (regen rate 0). After applyReviveState the hero is alive, so this refreshes
  // privateMana.rate/max/rev for the revived state at the same timestamp (dt=0,
  // no extra regeneration). Merging the calls would persist the dead-state rate.
  if(managedRevive)settlePrivateMana(hero,row.id,resourceTime);
  commitMovementIntent(hero,ticket,{...di,...(reviving?{death:body.death}:{}),...(body.activity?{activity:body.activity,run:body.run}:{}),epoch:hero.srv.travelEpoch});
  await chayNT(raw,[...guards,...activityWrite(raw,c.nd.id,slot,hero,row),...after]);
  return respond(true);
}
