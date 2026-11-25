// QC/SN/scenic actor state and pending grants commit together before output.
// Separate bounded rows avoid rewriting every mob/contributor on each hit.
import {publishRoomRewards,publishRoomRewardCheckpoint,preflightRoomRewardSource} from '../room-rewards.js';
import {sealRoomRewardSnapshot} from '../room-reward-budget.js';
import {QUAI_CANH} from './quai-canh.js';
import {validQcLootGrant,QC_LOOT} from '../qc-loot.js';
import {initEliteSlots} from './qc-elite-slots.js';
import {prepareReceiptPositions,validateReceiptState,receiptCheckpointPending,ReceiptCheckpointConflict} from './receipt-sequence.js';
import {validateActorRecord,ACTOR_SNAPSHOT_LIMITS} from './actor-state.js';
const storageOf=ph=>ph.state?.storage;
const FIELDS=['qc','qcDon','qcActorViews','qcCho','qcDrops','snh','snCho','mcv','mcvCho','mcvImported','qcRetry','qcReceiptState'];
const REWARD_MAPS=['qcCho','snCho','mcvCho'];
export const QC_RETRY_LIMITS=Object.freeze({baseMs:5000,maxMs:300000,maxAttempt:16});
const pendingCombat=ph=>!!ph.qcDrops?.size||REWARD_MAPS.some(key=>[...(ph[key]?.values()||[])].some(e=>e._grants?.length||e._legacy||(!e._published&&Number(e.kn)>0)));
const pendingWork=ph=>ph.qcReceiptState?.blockedCheckpoint===undefined&&(pendingCombat(ph)||receiptCheckpointPending(ph));
const seal=ph=>{for(const key of REWARD_MAPS)sealRoomRewardSnapshot(ph,key);};
function capture(ph){return structuredClone(Object.fromEntries(FIELDS.map(key=>[key,ph[key]])));}
function restore(ph,before){
  for(const key of FIELDS)if(before[key]===undefined)delete ph[key];else ph[key]=before[key];
  // Socket cleanup is synchronous and can run while a storage await yields.
  for(const [zone,q] of ph.qc||[])if(q.chu&&![...(ph.socks||[])].some(s=>!s.closed&&s.ten===q.chu&&(s.zone|0)===(zone|0)))q.chu='';
}
function rowsOf(ph){
  const rows=new Map(),put=(key,type,value,zone)=>rows.set(key,{v:1,type,...(zone===undefined?{}:{zone}),value});
  if((ph.qcActorViews?.size||0)>ACTOR_SNAPSHOT_LIMITS.actors)throw Error('actor-view-capacity');
  for(const [zone,q] of ph.qc||[]){
    const meta={...q};delete meta.mobs;delete meta.chu;
    put('qc:meta:'+zone,'meta',meta,zone);
    for(const [id,mob] of q.mobs)put('qc:mob:'+zone+':'+id,'mob',{...mob,dmg:[...(mob.dmg||[])],rewardOwners:[...(mob.rewardOwners||[])]},zone);
  }
  for(const [id,actor] of ph.qcDon||[])put('qc:actor:'+id,'actor',{...actor,targets:[...actor.targets],id});
  for(const [id,view] of ph.qcActorViews||[]){validateActorRecord(view);rows.set('qc:actorView:'+id,{v:2,type:'actorView',value:view});}
  for(const [account,entry] of ph.qcCho||[])put('qc:reward:'+encodeURIComponent(account),'reward',{account,entry});
  for(const [id,grant] of ph.qcDrops||[])put('qc:drop:'+id,'drop',grant);
  if(ph.snh){
    const meta={...ph.snh};delete meta.ds;put('qc:snMeta:37','snMeta',meta);
    for(const [id,mob] of ph.snh.ds)put('qc:snMob:'+id,'snMob',{...mob,nhan:[...mob.nhan]});
  }
  for(const [account,entry] of ph.snCho||[])put('qc:snReward:'+encodeURIComponent(account),'snReward',{account,entry});
  if(ph.mcv||ph.mcvImported){
    const meta=ph.mcv?{...ph.mcv}:{u:0,v:0,seq:0,het:0};delete meta.ds;put('qc:mcMeta:53','mcMeta',meta);
    for(const [id,mob] of ph.mcv?.ds||[])put('qc:mcMob:'+id,'mcMob',{...mob,nhan:[...mob.nhan]});
  }
  for(const [account,entry] of ph.mcvCho||[])put('qc:mcReward:'+encodeURIComponent(account),'mcReward',{account,entry});
  if(ph.qcRetry)put('qc:retry:state','retry',ph.qcRetry);
  // Older publishers must reject this source after checkpoint support is active.
  if(ph.qcReceiptState)rows.set('qc:receiptState:source',{v:2,type:'receiptState',value:ph.qcReceiptState});
  return rows;
}
export async function loadQc(ph){
  const storage=storageOf(ph);if(!storage)return;
  if(ph.qcReceiptPoison){await blockReceiptSource(ph,ph.qcReceiptPoison);throw Error('receipt-source-blocked');}
  if(!ph.qcLoaded)ph.qcLoaded=(async()=>{
    const rows=await storage.list({prefix:'qc:'}),qc=new Map(),actors=new Map(),actorViews=new Map(),rewards=new Map(),drops=new Map(),snRewards=new Map(),mcRewards=new Map(),known=new Map();let retry,snh,mcv,receiptState;
    for(const [key,row] of rows){
      if(row?.v!==1&&!(row?.v===2&&['receiptState','actorView'].includes(row.type))){
        const version=Number.isSafeInteger(row?.v)?row.v:typeof row?.v;
        const type=typeof row?.type==='string'?row.type.slice(0,32):typeof row?.type;
        throw Error('qc-storage-version '+JSON.stringify({version,type}));
      }
      if(!['meta','mob','actor','actorView','reward','drop','snMeta','snMob','snReward','mcMeta','mcMob','mcReward','retry','receiptState'].includes(row.type)||!key.startsWith('qc:'+row.type+':'))throw Error('qc-storage-row');
      if(row.type==='actorView'){
        if(row.v!==2)throw Error('actor-view-version');validateActorRecord(row.value);
        if(key!=='qc:actorView:'+row.value.uid+':'+row.value.slot)throw Error('actor-view-key');
        if(actorViews.size>=ACTOR_SNAPSHOT_LIMITS.actors)throw Error('actor-view-capacity');
        actorViews.set(row.value.uid+':'+row.value.slot,structuredClone(row.value));
      }
      if(row.type==='receiptState'&&key!=='qc:receiptState:source')throw Error('receipt-sequence-state');
      known.set(key,JSON.stringify(row));
      if(row.type==='meta')qc.set(row.zone,{...row.value,mobs:new Map()});
      if(row.type==='snMeta')snh={...row.value,ds:new Map()};
      if(row.type==='mcMeta')mcv={...row.value,ds:new Map()};
      if(row.type==='receiptState'){
        if(!row.value||typeof row.value!=='object'||Array.isArray(row.value))throw Error('receipt-sequence-state');
        receiptState=structuredClone(row.value);
      }
    }
    for(const [key,row] of rows){
      const value=structuredClone(row.value);
      if(row.type==='mob'){
        const q=qc.get(row.zone);if(!q)throw Error('qc-storage-parent');
        q.mobs.set(value.u,{...value,dmg:new Map(value.dmg),rewardOwners:new Map(value.rewardOwners)});
      }else if(row.type==='actor'){const {id,...actor}=value;actors.set(id,{...actor,targets:new Map(actor.targets)});}
      else if(row.type==='drop'){if(!validQcLootGrant(value)||key!=='qc:drop:'+value.id)throw Error('qc-storage-drop');drops.set(value.id,value);}
      else if(row.type==='reward')rewards.set(value.account,value.entry);
      else if(row.type==='snMob'){
        if(!snh)throw Error('qc-storage-sn-parent');snh.ds.set(value.u,{...value,nhan:new Map(value.nhan)});
      }
      else if(row.type==='snReward')snRewards.set(value.account,value.entry);
      else if(row.type==='mcMob'){
        if(!mcv)throw Error('qc-storage-mc-parent');mcv.ds.set(value.u,{...value,nhan:new Map(value.nhan)});
      }
      else if(row.type==='mcReward')mcRewards.set(value.account,value.entry);
      else if(row.type==='retry'){
        if(!Number.isInteger(value.attempt)||value.attempt<0||value.attempt>QC_RETRY_LIMITS.maxAttempt||!Number.isSafeInteger(value.at)||value.at<=0)throw Error('qc-storage-retry');
        retry=value;
      }
    }
    // Shared PvE worlds use native actor ids and their own slots; elite tickets
    // are a QC-only invariant.
    for(const q of qc.values())if(q.v!==2)initEliteSlots(q);
    if(drops.size>QC_LOOT.pending)throw Error('qc-storage-drop-capacity');
    ph.qc=qc;ph.qcDon=actors;ph.qcActorViews=actorViews;ph.qcCho=rewards;ph.qcDrops=drops;ph.snh=snh;ph.snCho=snRewards;ph.mcv=mcv;ph.mcvCho=mcRewards;ph.mcvImported=!!mcv;
    ph.qcRetry=retry;ph.qcReceiptState=receiptState;ph.qcStored=known;validateReceiptState(ph);seal(ph);
    if(receiptState?.blockedCheckpoint!==undefined){ph.qcReceiptPoison={producer:receiptState.producer,checkpoint:receiptState.blockedCheckpoint,persisted:true};throw Error('receipt-source-blocked');}
    await preflightRoomRewardSource(ph);
    // Upgrade older durable pending queues and remove obsolete retry markers.
    if(pendingWork(ph)!==!!retry)await save(ph);
  })().catch(async error=>{ph.qcLoaded=null;if(error instanceof ReceiptCheckpointConflict)await blockReceiptSource(ph,error);throw error;});
  await ph.qcLoaded;
}
async function save(ph){
  if(ph.qcReceiptState?.blockedCheckpoint===undefined)prepareReceiptPositions(ph);else validateReceiptState(ph);
  seal(ph);
  if(pendingWork(ph)){if(!ph.qcRetry)ph.qcRetry={attempt:0,at:Date.now()+QC_RETRY_LIMITS.baseMs};}
  else delete ph.qcRetry;
  const rows=rowsOf(ph),known=ph.qcStored||new Map(),changed=[];
  for(const [key,value] of rows){
    const encoded=JSON.stringify(value),bytes=new TextEncoder().encode(encoded).byteLength;
    // Q2: 96 KB là trần cứng cho mỗi value của Durable Object. Khi vượt, nêu rõ key + số
    // byte để tìm được quái gây phình; KHÔNG tự cắt dmg/rewardOwners (sẽ làm mất phần
    // thưởng của người đóng góp — cần quyết định thiết kế riêng).
    if(bytes>96*1024)throw Error('qc-storage-row-too-large '+key+' bytes='+bytes);
    if(known.get(key)!==encoded)changed.push([key,value,encoded]);
  }
  const removed=[...known.keys()].filter(key=>!rows.has(key));
  if(changed.length||removed.length)await storageOf(ph).transaction(async txn=>{
    for(const [key,value] of changed)await txn.put(key,value);
    for(const key of removed)await txn.delete(key);
    if(ph.qcReceiptState?.blockedCheckpoint!==undefined)await txn.deleteAlarm();
    else if(changed.some(([key])=>key==='qc:retry:state'))await txn.setAlarm(ph.qcRetry.at);
    else if(removed.includes('qc:retry:state'))await txn.deleteAlarm();
  });
  for(const [key,,encoded] of changed)known.set(key,encoded);
  for(const key of removed)known.delete(key);ph.qcStored=known;
}
async function blockReceiptSource(ph,conflict){
  const poison=ph.qcReceiptPoison||(ph.qcReceiptPoison={producer:conflict.producer,checkpoint:conflict.checkpoint,persisted:false});
  if(poison.persisted)return;
  ph.qcReceiptState||={producer:poison.producer,sequence:0};
  ph.qcReceiptState.blockedCheckpoint=poison.checkpoint;
  // Poison lives outside rollback snapshots: an uncertain block write must not
  // reopen this instance. A cold instance repeats preflight before any action.
  if(!ph.qcBlockSave)ph.qcBlockSave=save(ph).then(()=>{poison.persisted=true;}).finally(()=>{ph.qcBlockSave=null;});
  await ph.qcBlockSave;
}
export function sendQc(ph,sock,message){
  if(ph.qcOutbox){ph.qcOutbox.push([sock,message]);return;}
  // Q1: socket có thể vừa đóng; lỗi gửi không được làm hỏng caller. Mọi caller hiện đã
  // bọc try/catch, nhưng chặn tại đây để caller mới không phải nhớ.
  try{sock.ws.send(message);}catch{/* kết nối đã đóng */}
}
export function qcEvent(ph,action,{publish=false,retry=false,admit}={}){
  const work=(ph.qcQueue||Promise.resolve()).catch(()=>{}).then(async()=>{
    const storage=storageOf(ph);
    if(!storage){const permit=await admit?.();if(admit&&!permit)return;const result=await action(permit);if(publish)await publishRoomRewards(ph);return result;}
    await loadQc(ph);let before=capture(ph),committed=false,retryDeadline=0;ph.qcOutbox=[];
    try{
      let permit;
      if(admit){
        permit=await admit();
        if(!permit){restore(ph,before);ph.qcOutbox=null;return;}
        // Charge admission durably before downstream reads. Later failures
        // roll back to this paid state, so reconnect cannot refund the credit.
        await save(ph);before=capture(ph);
      }
      if(retry){
        if(!pendingWork(ph)){await save(ph);ph.qcOutbox=null;return;}
        if(ph.qcRetry.at>Date.now()){
          // At-least-once delivery can include a stale callback after new work.
          await storage.transaction(txn=>txn.setAlarm(ph.qcRetry.at));ph.qcOutbox=null;return;
        }
        const attempt=Math.min(ph.qcRetry.attempt+1,QC_RETRY_LIMITS.maxAttempt);
        ph.qcRetry={attempt,at:Date.now()+Math.min(QC_RETRY_LIMITS.maxMs,QC_RETRY_LIMITS.baseMs*2**attempt)};
      }
      const result=await action(permit);await save(ph);committed=true;retryDeadline=ph.qcRetry?.at||0;
      const output=ph.qcOutbox;ph.qcOutbox=null;
      for(const [sock,message] of output)if(!sock.closed&&ph.socks?.has(sock))try{sock.ws.send(message);}catch{}
      if(publish){await publishRoomRewards(ph);await save(ph);}
      if(await publishRoomRewardCheckpoint(ph))await save(ph);
      return result;
    }catch(error){
      ph.qcOutbox=null;if(!committed)restore(ph,before);
      // A rejected storage promise may have committed. Reload authoritative
      // rows before the next action instead of guessing from the old heap.
      ph.qcLoaded=null;
      if(error instanceof ReceiptCheckpointConflict){await blockReceiptSource(ph,error);throw error;}
      // Only absorb a downstream failure after the next wake-up is durably
      // acknowledged. Storage/scheduling failures still use platform retries.
      if(retry&&committed&&retryDeadline>Date.now()){console.error('qc-retry-publish-pending');return;}
      throw error;
    }
  });
  ph.qcQueue=work;return work;
}
export function qcAlarm(ph){return qcEvent(ph,()=>{},{publish:true,retry:true}).catch(error=>{
  if(ph.qcReceiptPoison?.persisted){console.error('qc-receipt-source-blocked');return;}
  throw error;
});}
// Only call for zone 53. Persist the import marker even when D1 has no row,
// so later stale legacy snapshots cannot replace live committed room state.
export function migrateMcv(ph){return qcEvent(ph,async()=>{if(ph.mcvImported)return;await QUAI_CANH.nap(ph);ph.mcvImported=true;});}
