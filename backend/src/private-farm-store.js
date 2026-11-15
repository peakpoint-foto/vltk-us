import {privatePositionBinding,validPositionBinding,samePositionBinding} from './private-position.js';
import SOURCE from './private-farm-source.json';
import {readPrivateCastPayment} from './private-cast-payment.js';
import {PRIVATE_CASTS,validatePrivateCasts,privateCastShape,preparePrivateCasts,bindPrivateCastPayment,privateCastDamage,spendPrivateCast} from './private-farm-casts.js';
import BOSSES from './private-boss-source.json';
import QC from './quai-chung-config.json';
import {tinhChiso} from './chiso.js';
import {dropLuck} from './npc-luck.js';
import {publishPrivateDeaths} from './private-farm-receipts.js';
import {PRIVATE_RETRY_KEY,freshPrivateRetry,validatePrivateRetry,nextPrivateRetry} from './private-farm-retry.js';
import {createPrivateSpawn,createPrivateBoss} from './private-spawn.js';
import {PRIVATE_COMBAT,PRIVATE_BUDGET_KEY,PRIVATE_DEATH_PREFIX,freshPrivateBudget,validatePrivateLedger,privateCombatContext,privateHitDamage,spendPrivateHit,checkPrivateDeathSource,makePrivateDeath,privateVictim} from './private-farm-combat.js';
// One serialization chain per character storage, shared by every zone/store instance.
const queues=new WeakMap();
const isObject=o=>!!o&&typeof o==='object'&&!Array.isArray(o);
const keys=(o,names)=>isObject(o)&&Object.keys(o).sort().join(',')===[...names].sort().join(',');
const integer=(n,lo,hi=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=lo&&n<=hi;
const finite=(n,hi=1000000)=>Number.isFinite(n)&&n>=0&&n<=hi;
const uuid=s=>typeof s==='string'&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(s);
const ownerValid=o=>keys(o,['uid','slot','characterId','zone'])&&integer(o.uid,1)&&integer(o.characterId,1)&&integer(o.slot,0,2)&&integer(o.zone,1)&&!!SOURCE.maps[o.zone];
const sameOwner=(a,b)=>a.uid===b.uid&&a.slot===b.slot&&a.characterId===b.characterId&&a.zone===b.zone;
const canonical=v=>Array.isArray(v)?'['+v.map(canonical).join(',')+']':isObject(v)?'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}':JSON.stringify(v);
async function hash(packet){const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical(packet)));return[...new Uint8Array(bytes)].map(n=>n.toString(16).padStart(2,'0')).join('');}
function fresh(owner){const capacity=SOURCE.maps[owner.zone].capacity;return{meta:{v:4,bossCredit:0,owner:{...owner},capacity,generations:Array(capacity+1).fill(0),stream:null,combat:{last:0,tokens:0,targets:[]}},actors:Array(capacity+1).fill(null),budget:freshPrivateBudget(owner),deaths:[],retry:null};}
function validSpawn(a,owner,i,generation){
 const boss=a?.boss===1,capacity=SOURCE.maps[owner.zone].capacity,fields=['v','id','uid','slot','characterId','zone','actorSlot','generation','tpl','lvl','se','ta','goldenType','hpMax','hp','dropFile','treasure','sourceKey'];
 return keys(a,boss?[...fields,'boss']:fields)&&a.v===(boss?2:1)&&(boss?i===capacity:i<capacity)&&uuid(a.id)&&sameOwner(a,owner)&&a.actorSlot===i&&a.generation===generation&&integer(generation,1)&&integer(a.tpl,1,100000)&&integer(a.lvl,1,200)&&integer(a.se,0,4)&&(a.ta===0||a.ta===1)&&(!boss||a.ta===0&&a.goldenType===0)&&integer(a.goldenType,a.ta?1:0,a.ta?1000:0)&&integer(a.hpMax,1,0x7fffffff)&&a.hp===a.hpMax&&integer(a.treasure,0,24)&&typeof a.dropFile==='string'&&a.dropFile.length<=512&&/^\\settings\\droprate\\.+\.ini$/i.test(a.dropFile)&&typeof a.sourceKey==='string'&&a.sourceKey.length>0&&a.sourceKey.length<=256;
}
function validate(state,owner){
 const m=state.meta,capacity=SOURCE.maps[owner.zone].capacity,slots=capacity+(m?.v===4?1:0);
 if(!ownerValid(m?.owner)||!sameOwner(m.owner,owner))throw Error('private-owner-mismatch');
 if(!keys(m,['v','owner','capacity','generations','stream','combat',...(m.v===4?['bossCredit']:[]),...(Object.hasOwn(m,'position')?['position']:[])])||![1,2,3,4].includes(m.v)||m.capacity!==capacity||!Array.isArray(m.generations)||m.generations.length!==slots||Array.from(m.generations).some(n=>!integer(n,0))||!Array.isArray(state.actors)||state.actors.length!==slots)throw Error('private-meta-invalid');
 if(Object.hasOwn(m,'position')&&(!validPositionBinding(m.position)||m.position.cid!==owner.characterId))throw Error('private-meta-position');
 if(m.v===4&&!integer(m.bossCredit,0,BOSSES.maps[owner.zone].every))throw Error('private-boss-credit-invalid');
 const s=m.stream;
 if(s!==null&&(!keys(s,s.v===undefined?['id','ack','hash']:['v','id','ack','hash','casts'])||(s.v!==undefined&&![2,3].includes(s.v))||!uuid(s.id)||!integer(s.ack,0)||typeof s.hash!=='string'||(s.ack===0?s.hash!=='':!/^[0-9a-f]{64}$/.test(s.hash))))throw Error('private-stream-invalid');
 validatePrivateCasts(s,m);
 const b=m.combat;
 if(!keys(b,['last','tokens','targets'])||!finite(b.last,Number.MAX_SAFE_INTEGER)||!finite(b.tokens)||!Array.isArray(b.targets)||b.targets.length>capacity||b.targets.some(t=>!Array.isArray(t)||t.length!==3||typeof t[0]!=='string'||t[0].length>128||!finite(t[1],Number.MAX_SAFE_INTEGER)||!finite(t[2]))||new Set(b.targets.map(t=>t[0])).size!==b.targets.length)throw Error('private-combat-invalid');
 validatePrivateLedger(state.budget,state.deaths,owner);
 validatePrivateRetry(state.budget,state.deaths,state.retry);
 const ids=new Set();
 for(let i=0;i<slots;i++){
  const row=state.actors[i];if(row===null){if(m.generations[i]!==0)throw Error('private-actor-missing');continue;}
  const legacy=m.v===1;
  if(!keys(row,legacy?['v','i','spawn','hp','x','y','present']:['v','i','spawn','hp','x','y','present','death'])||row.v!==m.v||row.i!==i||!validSpawn(row.spawn,owner,i,m.generations[i])||!integer(row.hp,legacy?1:0,row.spawn.hpMax)||!Number.isFinite(row.x)||!Number.isFinite(row.y)||Math.abs(row.x)>1000000||Math.abs(row.y)>1000000||typeof row.present!=='boolean'||ids.has(row.spawn.id))throw Error('private-actor-invalid');
  if(row.spawn.boss&&row.hp>0&&!row.present)throw Error('private-boss-hidden');
  if(!legacy){
   if(row.hp>0){if(row.death!==null)throw Error('private-live-death-proof');}
   else{
    const proof=row.death,g=state.deaths.find(g=>g.id===proof?.id);
    if(row.present||!keys(proof,m.v>=3?['id','victim','generation','at','settled']:['id','victim','generation','at'])||!uuid(proof.id)||proof.victim!==row.spawn.id||proof.generation!==row.spawn.generation||!integer(proof.at,1))throw Error('private-death-proof-invalid');
    const settled=m.v>=3?proof.settled:null;
    if(![null,'published','quarantined'].includes(settled)||(settled?!!g:!g||g.at!==proof.at||g.owner.zone!==owner.zone||canonical(g.victim)!==canonical(privateVictim(row.spawn))))throw Error('private-death-proof-invalid');
   }
  }
  ids.add(row.spawn.id);
 }
 for(const g of state.deaths.filter(g=>g.owner.zone===owner.zone)){
  const generation=m.generations[g.victim.actorSlot],row=state.actors[g.victim.actorSlot];
  if(g.victim.actorSlot>=slots||g.victim.generation>generation||(g.victim.generation===generation&&(row?.hp!==0||row.death?.id!==g.id)))throw Error('private-death-generation-invalid');
 }
}
function packetShape(p,cap){
 if(!isObject(p)||Object.keys(p).some(k=>!['stream','seq','spawn','retire','hits','boss','casts','finish'].includes(k))||!uuid(p.stream)||!integer(p.seq,1)||JSON.stringify(p).length>16384)throw Error('private-packet-shape');
 const spawn=p.spawn??[],retire=p.retire??[],hits=p.hits??[],casts=p.casts??[],finish=p.finish??[];
 privateCastShape(casts,finish);
 if(!Array.isArray(spawn)||spawn.length>cap||!Array.isArray(retire)||retire.length>cap)throw Error('private-packet-shape');
 if(spawn.some(r=>!keys(r,['i','x','y'])||!integer(r.i,0,cap-1)||!Number.isFinite(r.x)||!Number.isFinite(r.y)||Math.abs(r.x)>1000000||Math.abs(r.y)>1000000)||new Set(spawn.map(r=>r.i)).size!==spawn.length)throw Error('private-spawn-shape');
 if(retire.some(id=>!uuid(id)))throw Error('private-retire-shape');
 if(!Array.isArray(hits)||hits.length>PRIVATE_COMBAT.hits||hits.some(h=>!uuid(h?.id)||!(keys(h,['id','skill'])&&integer(h.skill,0,100000)||keys(h,['id','cast'])&&(uuid(h.cast)||integer(h.cast,0,PRIVATE_CASTS.packet-1)))))throw Error('private-hit-shape');
 if(p.boss!==undefined&&(!keys(p.boss,['x','y'])||!Number.isFinite(p.boss.x)||!Number.isFinite(p.boss.y)||Math.abs(p.boss.x)>1000000||Math.abs(p.boss.y)>1000000))throw Error('private-boss-shape');
 return{spawn,retire,hits,boss:p.boss,casts,finish};
}
function checkPosition(state,authority,owner){if(!samePositionBinding(state.meta.position??null,privatePositionBinding(authority?.hero,owner.characterId,owner.zone)))throw Error('private-position-stale');}
const view=state=>structuredClone({...(state.meta.position?{position:state.meta.position}:{}),stream:state.meta.stream?.id||null,ack:state.meta.stream?.ack||0,capacity:state.meta.capacity,bossCredit:state.meta.bossCredit,bossEvery:BOSSES.maps[state.meta.owner.zone].every,casts:state.meta.stream?.casts||[],actors:state.actors.filter(a=>a?.present)});
// Inactive rollout. The gateway derives D1 authority; cast event/mana/spatial
// and frontend release gates still precede any deployment or activation.
export class PrivateFarmStore{
 constructor(storage,owner,{random=Math.random,lootSeed=()=>crypto.getRandomValues(new Uint32Array(1))[0]}={}){
  if(!ownerValid(owner)||typeof storage?.list!=='function'||typeof storage?.transaction!=='function'||typeof random!=='function'||typeof lootSeed!=='function')throw Error('invalid-private-store-context');
  this.storage=storage;this.owner=Object.freeze({...owner});this.random=random;this.lootSeed=lootSeed;this.prefix=`pve:v2:zone:${owner.zone}:`;this.cached=null;this.encoded=null;
 }
 async load(){
  const prefix=this.prefix,rows=await this.storage.list({prefix}),state=fresh(this.owner),encoded=new Map();
  if(rows.size&&!rows.has(prefix+'meta'))throw Error('private-meta-missing');
  for(const[key,value]of rows){
   encoded.set(key,JSON.stringify(value));
   if(key===prefix+'meta')state.meta=structuredClone(value);
   else if(key.startsWith(prefix+'actor:')&&/^(0|[1-9]\d*)$/.test(key.slice((prefix+'actor:').length))){
    const i=Number(key.slice((prefix+'actor:').length));if(!integer(i,0,state.actors.length-1))throw Error('private-actor-key-invalid');state.actors[i]=structuredClone(value);
   }else throw Error('private-storage-key-invalid');
  }
  const globalRows=await this.storage.list({prefix:PRIVATE_BUDGET_KEY}),deathRows=await this.storage.list({prefix:PRIVATE_DEATH_PREFIX});
  if([...globalRows.keys()].some(k=>k!==PRIVATE_BUDGET_KEY)||(!globalRows.has(PRIVATE_BUDGET_KEY)&&deathRows.size))throw Error('private-budget-missing');
  if(!globalRows.has(PRIVATE_BUDGET_KEY)){
   // A missing established budget cannot mint a fresh burst by entering a new zone.
   const zones=await this.storage.list({prefix:'pve:v2:zone:'});
   if([...zones].some(([key,value])=>key.endsWith(':meta')&&[2,3,4].includes(value?.v)))throw Error('private-budget-missing');
  }
  if(globalRows.has(PRIVATE_BUDGET_KEY)){state.budget=structuredClone(globalRows.get(PRIVATE_BUDGET_KEY));encoded.set(PRIVATE_BUDGET_KEY,JSON.stringify(state.budget));}
  for(const[key,g]of deathRows){if(key!==PRIVATE_DEATH_PREFIX+g?.id)throw Error('private-death-key-invalid');state.deaths.push(structuredClone(g));encoded.set(key,JSON.stringify(g));}
  const retries=await this.storage.list({prefix:PRIVATE_RETRY_KEY});
  if([...retries.keys()].some(key=>key!==PRIVATE_RETRY_KEY))throw Error('private-retry-key-invalid');
  if(retries.has(PRIVATE_RETRY_KEY)){state.retry=structuredClone(retries.get(PRIVATE_RETRY_KEY));encoded.set(PRIVATE_RETRY_KEY,JSON.stringify(state.retry));}
  if(state.meta.v<4){if(state.actors[state.meta.capacity]!==null)throw Error('private-legacy-boss-row');state.actors.pop();}
  validate(state,this.owner);
  // Unpublished v1 budgets predate scheduling. Never overwrite a malformed marker.
  if(state.budget.v===1){state.budget.v=2;state.retry=state.deaths.length?freshPrivateRetry():null;}
  // v1 had only living actors; v2 added pending death proofs. Never infer settlement.
  if(state.meta.v<3){state.meta.v=3;for(const row of state.actors)if(row){row.v=3;row.death=row.death?{...row.death,settled:null}:null;}}
  if(state.meta.v<4){state.meta.v=4;state.meta.bossCredit=0;state.meta.generations.push(0);state.actors.push(null);for(const row of state.actors)if(row)row.v=4;}
  // Old unbounded identities cannot be given a fresh unused source allowance.
  // They were never deployed; cancel identities while preserving actor HP,
  // ack and all D1 charges/cooldowns. Never recreate old paid UUIDs.
  if(state.meta.stream?.v===2){state.meta.stream.v=3;state.meta.stream.casts=[];}
  this.cached=state;this.encoded=encoded;return state;
 }
 async save(state,{forceAlarm=false}={}){
  if(!state.deaths.length)state.retry=null;else if(!state.retry)state.retry=freshPrivateRetry();
  validate(state,this.owner);const rows=new Map([[this.prefix+'meta',state.meta]]);
  state.actors.forEach((row,i)=>{if(row)rows.set(this.prefix+'actor:'+i,row);});
  for(const related of this.related||[]){
   related.budget=state.budget;related.deaths=state.deaths;related.retry=state.retry;validate(related,related.meta.owner);
   const prefix=`pve:v2:zone:${related.meta.owner.zone}:`;rows.set(prefix+'meta',related.meta);
   related.actors.forEach((row,i)=>{if(row)rows.set(prefix+'actor:'+i,row);});
  }
  rows.set(PRIVATE_BUDGET_KEY,state.budget);for(const g of state.deaths)rows.set(PRIVATE_DEATH_PREFIX+g.id,g);
  if(state.retry)rows.set(PRIVATE_RETRY_KEY,state.retry);
  const encoded=new Map(),changes=[];
  for(const[key,value]of rows){const text=JSON.stringify(value);if(new TextEncoder().encode(text).length>96*1024)throw Error('private-storage-row-too-large');encoded.set(key,text);if(this.encoded.get(key)!==text)changes.push([key,value]);}
  const removed=[...this.encoded.keys()].filter(k=>!rows.has(k));
  const retryChanged=changes.some(([key])=>key===PRIVATE_RETRY_KEY)||removed.includes(PRIVATE_RETRY_KEY);
  if(changes.length||removed.length||forceAlarm)await this.storage.transaction(async tx=>{
   for(const[k,v]of changes)await tx.put(k,v);for(const k of removed)await tx.delete(k);
   if(forceAlarm||retryChanged){if(state.retry)await tx.setAlarm(state.retry.at);else await tx.deleteAlarm();}
  });
  this.encoded=encoded;this.cached=state;
 }
 work(action,{write=true,admit,confirm}={}){
  if((admit!==undefined||confirm!==undefined)&&(typeof admit!=='function'||typeof confirm!=='function'))return Promise.reject(Error('private-admission-pair'));
  const pending=(queues.get(this.storage)||Promise.resolve()).then(async()=>{
   try{const next=structuredClone(await this.load()),authority=admit?await admit():undefined,result=await action(next,authority);if(confirm)await confirm(authority);if(write)await this.save(next);return result;}
   finally{this.cached=null;this.encoded=null;this.related=null;}
  });queues.set(this.storage,pending.catch(()=>{}));return pending;
 }
 read(){return this.work(state=>structuredClone(state),{write:false});}
 peek(admission={}){return this.work((state,authority)=>{checkPosition(state,authority,this.owner);return view(state);},{...admission,write:false});}
 enter(admission={}){return this.work((state,authority)=>{const binding=privatePositionBinding(authority?.hero,this.owner.characterId,this.owner.zone);if(state.meta.position&&!binding)throw Error('private-position-missing');if(binding)state.meta.position=binding;state.meta.stream={v:3,id:crypto.randomUUID(),ack:0,hash:'',casts:[]};return view(state);},admission);}
 reserveShared(packet,loadCharacter){
  const copy=structuredClone(packet);
  return this.work(async state=>{
   if(!keys(copy,['zone','targets'])||!integer(copy.zone,1,99999)||!QC.zones[copy.zone]||!Array.isArray(copy.targets)||copy.targets.length>PRIVATE_COMBAT.hits||copy.targets.some(u=>!integer(u,1,0x7fffffff))||new Set(copy.targets).size!==copy.targets.length||typeof loadCharacter!=='function')throw Error('private-shared-shape');
   const {row,hero,owner}=await loadCharacter();
   if(owner.uid!==this.owner.uid||owner.slot!==this.owner.slot||owner.characterId!==this.owner.characterId||owner.zone!==copy.zone)throw Error('private-owner-mismatch');
   const stats=tinhChiso(hero).dmg,average=(stats[0]+stats[1])/2;
   if(!stats.every(Number.isFinite)||!Number.isFinite(average)||average<0||average>5000000)throw Error('private-combat-stats');
   const now=Date.now(),accepted=copy.targets.filter(u=>spendPrivateHit(state.budget,`qc:${copy.zone}:${u}`,now));
   // No permit replay cache: a dropped response may cost tokens, never grant free hits.
   return{owner,accepted,damage:Math.max(1,Math.round(average)),luck:Math.min(255,dropLuck(hero)),level:Number(hero.lvl),version:Number(row.ver)||0};
  });
 }
 async publicationZones(state){
  // Raw loaders run under the existing character queue: never enqueue nested work.
  const zones=new Map([[this.owner.zone,state]]);this.related=[];
  for(const zone of new Set(state.deaths.map(g=>g.owner.zone))){
   if(zones.has(zone))continue;
   const store=new PrivateFarmStore(this.storage,{...this.owner,zone}),related=await store.load();
   zones.set(zone,related);this.related.push(related);
   for(const[key,value]of store.encoded)this.encoded.set(key,value);
  }
  return zones;
 }
 settlePublication(state,zones,settlements){
  const ack=new Map(settlements.map(s=>[s.id,s.status]));
  for(const g of state.deaths){
   const status=ack.get(g.id);if(!status)continue;
   const row=zones.get(g.owner.zone).actors[g.victim.actorSlot];
   if(row.spawn.generation===g.victim.generation)row.death.settled=status;
  }
  state.deaths=state.deaths.filter(g=>!ack.has(g.id));state.budget.pending=state.budget.pending.filter(id=>!ack.has(id));
 }
 publish(db){return this.work(async state=>{
  const zones=await this.publicationZones(state),settlements=await publishPrivateDeaths(db,state.deaths);
  this.settlePublication(state,zones,settlements);return settlements;
 });}
 retry(db,{verify=()=>{}}={}){return this.work(async state=>{
  await verify(state.meta.owner);
  if(!state.deaths.length){await this.save(state,{forceAlarm:true});return[];}
  const now=Date.now();
  if(state.retry.at>now){await this.save(state,{forceAlarm:true});return[];}
  // Validate all owning zones before scheduling/publication, under this same queue.
  const zones=await this.publicationZones(state);
  state.retry=nextPrivateRetry(state.retry);
  await this.save(state,{forceAlarm:true});
  let settlements;
  try{settlements=await publishPrivateDeaths(db,state.deaths);}
  catch(error){
   // Only downstream publication may wait for the durably confirmed next wake-up.
   if(state.retry.at>Date.now()){console.error('private-retry-publication-pending');return[];}
   throw error;
  }
  this.settlePublication(state,zones,settlements);
  // Storage or scheduling failure here must propagate, even if D1 committed.
  await this.save(state,{forceAlarm:true});return settlements;
 },{write:false});}
 command(packet,authority,admission={}){
  const copy=structuredClone(packet),trusted=authority===undefined?undefined:structuredClone(authority);
  return this.work(async (state,admitted)=>{
   checkPosition(state,admitted??trusted,this.owner);
   const commands=packetShape(copy,state.meta.capacity),stream=state.meta.stream;
   if(!stream||copy.stream!==stream.id)throw Error('private-stale-stream');
   if(copy.seq<stream.ack)throw Error('private-stale-sequence');
   if(copy.seq>stream.ack+1)throw Error('private-sequence-gap');
   const digest=await hash(copy);
   if(copy.seq===stream.ack){if(digest!==stream.hash)throw Error('private-payload-mismatch');return view(state);}
   const bossSlot=state.meta.capacity;
   if(commands.boss&&!(state.actors[bossSlot]?.hp>0)&&state.meta.bossCredit<BOSSES.maps[this.owner.zone].every)throw Error('private-boss-unearned');
   let combat=commands.hits.length||commands.casts.length?privateCombatContext(admitted??trusted,this.owner):null;
   const paidIntent=commands.casts.length?{stream:copy.stream,seq:copy.seq,hash:digest,skills:commands.casts}:null;
   const recovered=paidIntent?readPrivateCastPayment(combat.hero,this.owner,paidIntent):null;
   const kept=preparePrivateCasts(stream,commands,combat,state.actors,Math.max(Date.now(),state.budget.last),recovered);
   if(commands.casts.length){
    if(typeof admission.pay!=='function')throw Error('private-cast-payment-required');
    const receipt=await admission.pay(paidIntent,admitted??trusted);
    // Re-read saved hero stats after the independent prepaid D1 commit. A failed
    // DO transaction later retries the same immutable D1 receipt, not a new charge.
    if(admission.admit)combat=privateCombatContext(await admission.admit(),this.owner);
    stream.v=3;stream.casts=kept;
    stream.casts.push(...bindPrivateCastPayment(stream,receipt,copy,digest,this.owner,combat));
   }else if(stream.v===3)stream.casts=kept;
   const damages=commands.hits.map(h=>privateCastDamage(stream,h,Math.max(combat.now,state.budget.last))??privateHitDamage(combat,0));
   for(const id of commands.retire){const row=state.actors.find(a=>a?.spawn.id===id);if(row&&row.hp>0&&!row.spawn.ta&&!row.spawn.boss)row.present=false;}
   for(const r of commands.spawn){
    let row=state.actors[r.i];if(row?.present)continue;
    if(!row||row.hp===0){const generation=state.meta.generations[r.i]+1,spawn=createPrivateSpawn(this.owner,this.owner.zone,r.i,generation,this.random);row={v:4,i:r.i,spawn,hp:spawn.hpMax,x:r.x,y:r.y,present:true,death:null};state.meta.generations[r.i]=generation;state.actors[r.i]=row;}
    else{row.x=r.x;row.y=r.y;row.present=true;}
   }
   if(commands.boss){
    const previous=state.actors[bossSlot];
    if(!previous||previous.hp===0){
     const generation=state.meta.generations[bossSlot]+1,spawn=createPrivateBoss(this.owner,this.owner.zone,generation,this.random);
     state.actors[bossSlot]={v:4,i:bossSlot,spawn,hp:spawn.hpMax,x:commands.boss.x,y:commands.boss.y,present:true,death:null};
     state.meta.generations[bossSlot]=generation;state.meta.bossCredit=0;
    }
   }
   let bossAlive=state.actors[bossSlot]?.hp>0;
   const lethal=[];
   for(let i=0;i<commands.hits.length;i++){
    const hit=commands.hits[i],row=state.actors.find(a=>a?.spawn.id===hit.id);
    if(!row?.present||row.hp<=0||!spendPrivateHit(state.budget,hit.id,combat.now))continue;
    spendPrivateCast(stream,hit,row,Math.max(combat.now,state.budget.last));
    row.hp=Math.max(0,row.hp-damages[i]);if(row.hp===0){checkPrivateDeathSource(row.spawn);lethal.push(row);}
   }
   // Whole-packet admission happens before any loot seed is drawn.
   if(state.deaths.length+lethal.length>PRIVATE_COMBAT.pending)throw Error('private-death-capacity');
   for(const row of lethal){
    const grant=makePrivateDeath(this.owner,row,combat,this.lootSeed());
    state.deaths.push(grant);state.budget.pending.push(grant.id);row.present=false;
    if(row.spawn.boss){bossAlive=false;state.meta.bossCredit=0;}else if(!bossAlive)state.meta.bossCredit=Math.min(BOSSES.maps[this.owner.zone].every,state.meta.bossCredit+1);
    row.death={id:grant.id,victim:row.spawn.id,generation:row.spawn.generation,at:grant.at,settled:null};
   }
   stream.ack=copy.seq;stream.hash=digest;return view(state);
  },admission);
 }
}
