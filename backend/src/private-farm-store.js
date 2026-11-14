import SOURCE from './private-farm-source.json';
import {createPrivateSpawn} from './private-spawn.js';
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
function fresh(owner){const capacity=SOURCE.maps[owner.zone].capacity;return{meta:{v:1,owner:{...owner},capacity,generations:Array(capacity).fill(0),stream:null,combat:{last:0,tokens:0,targets:[]}},actors:Array(capacity).fill(null)};}
function validSpawn(a,owner,i,generation){
 return keys(a,['v','id','uid','slot','characterId','zone','actorSlot','generation','tpl','lvl','se','ta','goldenType','hpMax','hp','dropFile','treasure','sourceKey'])&&a.v===1&&uuid(a.id)&&sameOwner(a,owner)&&a.actorSlot===i&&a.generation===generation&&integer(generation,1)&&integer(a.tpl,1,100000)&&integer(a.lvl,1,200)&&integer(a.se,0,4)&&(a.ta===0||a.ta===1)&&integer(a.goldenType,a.ta?1:0,a.ta?1000:0)&&integer(a.hpMax,1,0x7fffffff)&&a.hp===a.hpMax&&integer(a.treasure,0,24)&&typeof a.dropFile==='string'&&a.dropFile.length<=512&&/^\\settings\\droprate\\.+\.ini$/i.test(a.dropFile)&&typeof a.sourceKey==='string'&&a.sourceKey.length>0&&a.sourceKey.length<=256;
}
function validate(state,owner){
 const m=state.meta,capacity=SOURCE.maps[owner.zone].capacity;
 if(!ownerValid(m?.owner)||!sameOwner(m.owner,owner))throw Error('private-owner-mismatch');
 if(!keys(m,['v','owner','capacity','generations','stream','combat'])||m.v!==1||m.capacity!==capacity||!Array.isArray(m.generations)||m.generations.length!==capacity||Array.from(m.generations).some(n=>!integer(n,0))||!Array.isArray(state.actors)||state.actors.length!==capacity)throw Error('private-meta-invalid');
 const s=m.stream;
 if(s!==null&&(!keys(s,['id','ack','hash'])||!uuid(s.id)||!integer(s.ack,0)||typeof s.hash!=='string'||(s.ack===0?s.hash!=='':!/^[0-9a-f]{64}$/.test(s.hash))))throw Error('private-stream-invalid');
 const b=m.combat;
 if(!keys(b,['last','tokens','targets'])||!finite(b.last,Number.MAX_SAFE_INTEGER)||!finite(b.tokens)||!Array.isArray(b.targets)||b.targets.length>capacity||b.targets.some(t=>!Array.isArray(t)||t.length!==3||typeof t[0]!=='string'||t[0].length>128||!finite(t[1],Number.MAX_SAFE_INTEGER)||!finite(t[2]))||new Set(b.targets.map(t=>t[0])).size!==b.targets.length)throw Error('private-combat-invalid');
 const ids=new Set();
 for(let i=0;i<capacity;i++){
  const row=state.actors[i];if(row===null){if(m.generations[i]!==0)throw Error('private-actor-missing');continue;}
  if(!keys(row,['v','i','spawn','hp','x','y','present'])||row.v!==1||row.i!==i||!validSpawn(row.spawn,owner,i,m.generations[i])||!integer(row.hp,1,row.spawn.hpMax)||!Number.isFinite(row.x)||!Number.isFinite(row.y)||Math.abs(row.x)>1000000||Math.abs(row.y)>1000000||typeof row.present!=='boolean'||ids.has(row.spawn.id))throw Error('private-actor-invalid');
  ids.add(row.spawn.id);
 }
}
function packetShape(p,cap){
 if(!isObject(p)||Object.keys(p).some(k=>!['stream','seq','spawn','retire'].includes(k))||!uuid(p.stream)||!integer(p.seq,1)||JSON.stringify(p).length>16384)throw Error('private-packet-shape');
 const spawn=p.spawn??[],retire=p.retire??[];
 if(!Array.isArray(spawn)||spawn.length>cap||!Array.isArray(retire)||retire.length>cap)throw Error('private-packet-shape');
 if(spawn.some(r=>!keys(r,['i','x','y'])||!integer(r.i,0,cap-1)||!Number.isFinite(r.x)||!Number.isFinite(r.y)||Math.abs(r.x)>1000000||Math.abs(r.y)>1000000)||new Set(spawn.map(r=>r.i)).size!==spawn.length)throw Error('private-spawn-shape');
 if(retire.some(id=>!uuid(id)))throw Error('private-retire-shape');
 return{spawn,retire};
}
const view=state=>structuredClone({stream:state.meta.stream?.id||null,ack:state.meta.stream?.ack||0,capacity:state.meta.capacity,actors:state.actors.filter(a=>a?.present)});
// Inactive foundation behind the authenticated, disabled gateway. No damage or reward commands exist.
// The future gateway must derive owner from authenticated D1 character identity.
export class PrivateFarmStore{
 constructor(storage,owner,{random=Math.random}={}){
  if(!ownerValid(owner)||typeof storage?.list!=='function'||typeof storage?.transaction!=='function'||typeof random!=='function')throw Error('invalid-private-store-context');
  this.storage=storage;this.owner=Object.freeze({...owner});this.random=random;this.prefix=`pve:v2:zone:${owner.zone}:`;this.cached=null;this.encoded=null;
 }
 async load(){
  if(this.cached)return this.cached;
  const prefix=this.prefix,rows=await this.storage.list({prefix}),state=fresh(this.owner),encoded=new Map();
  if(rows.size&&!rows.has(prefix+'meta'))throw Error('private-meta-missing');
  for(const[key,value]of rows){
   encoded.set(key,JSON.stringify(value));
   if(key===prefix+'meta')state.meta=structuredClone(value);
   else if(key.startsWith(prefix+'actor:')&&/^(0|[1-9]\d*)$/.test(key.slice((prefix+'actor:').length))){
    const i=Number(key.slice((prefix+'actor:').length));if(!integer(i,0,state.actors.length-1))throw Error('private-actor-key-invalid');state.actors[i]=structuredClone(value);
   }else throw Error('private-storage-key-invalid');
  }
  validate(state,this.owner);this.cached=state;this.encoded=encoded;return state;
 }
 async save(state){
  validate(state,this.owner);const rows=new Map([[this.prefix+'meta',state.meta]]);
  state.actors.forEach((row,i)=>{if(row)rows.set(this.prefix+'actor:'+i,row);});
  const encoded=new Map(),changes=[];
  for(const[key,value]of rows){const text=JSON.stringify(value);if(new TextEncoder().encode(text).length>96*1024)throw Error('private-storage-row-too-large');encoded.set(key,text);if(this.encoded.get(key)!==text)changes.push([key,value]);}
  const removed=[...this.encoded.keys()].filter(k=>!rows.has(k));
  if(changes.length||removed.length)await this.storage.transaction(async tx=>{for(const[k,v]of changes)await tx.put(k,v);for(const k of removed)await tx.delete(k);});
  this.encoded=encoded;this.cached=state;
 }
 work(action,{write=true}={}){
  const pending=(queues.get(this.storage)||Promise.resolve()).then(async()=>{
   try{const next=structuredClone(await this.load()),result=await action(next);if(write)await this.save(next);return result;}
   finally{this.cached=null;this.encoded=null;}
  });queues.set(this.storage,pending.catch(()=>{}));return pending;
 }
 read(){return this.work(state=>structuredClone(state),{write:false});}
 peek(){return this.work(state=>view(state),{write:false});}
 enter(){return this.work(state=>{state.meta.stream={id:crypto.randomUUID(),ack:0,hash:''};return view(state);});}
 command(packet){
  const copy=structuredClone(packet);
  return this.work(async state=>{
   const commands=packetShape(copy,state.meta.capacity),stream=state.meta.stream;
   if(!stream||copy.stream!==stream.id)throw Error('private-stale-stream');
   if(copy.seq<stream.ack)throw Error('private-stale-sequence');
   if(copy.seq>stream.ack+1)throw Error('private-sequence-gap');
   const digest=await hash(copy);
   if(copy.seq===stream.ack){if(digest!==stream.hash)throw Error('private-payload-mismatch');return view(state);}
   for(const id of commands.retire){const row=state.actors.find(a=>a?.spawn.id===id);if(row&&!row.spawn.ta)row.present=false;}
   for(const r of commands.spawn){
    let row=state.actors[r.i];if(row?.present)continue;
    if(!row){const generation=state.meta.generations[r.i]+1,spawn=createPrivateSpawn(this.owner,this.owner.zone,r.i,generation,this.random);row={v:1,i:r.i,spawn,hp:spawn.hpMax,x:r.x,y:r.y,present:true};state.meta.generations[r.i]=generation;state.actors[r.i]=row;}
    else{row.x=r.x;row.y=r.y;row.present=true;}
   }
   stream.ack=copy.seq;stream.hash=digest;return view(state);
  });
 }
}
