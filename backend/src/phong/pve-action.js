// Preview issuance obtains context from authenticated current D1 membership.
// Action execution remains internal until combat validation in apply is complete.
import CATALOG from '../pve-catalog.json';
import {PveWorldError} from '../pve-world.js';
import {loadNativePveSource} from '../pve-native-source.js';
import {validateSharedPveWorld} from './pve-world.js';
import {qcEvent} from './qc-storage.js';
import {capturePveLife,observePveDeaths} from './pve-death.js';
const LIMIT=256,KEEP=8,uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const positive=n=>Number.isSafeInteger(n)&&n>0;
const fail=()=>{throw new PveWorldError('Phiên hoặc thứ tự hành động không hợp lệ — cần đối soát','pve-action');};
const keys=(o,list)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===list.length&&list.every(k=>Object.hasOwn(o,k));
const contextKeys=['cid','zone','visit','membership','world','nativeSource','hpSource'];
function validContext(c){return keys(c,contextKeys)&&positive(c.cid)&&Number.isSafeInteger(c.zone)&&c.zone>=0&&Number.isSafeInteger(c.visit)&&c.visit>=0&&typeof c.membership==='string'&&uuid.test(c.membership)&&typeof c.world==='string'&&uuid.test(c.world)&&/^[0-9a-f]{64}$/.test(c.nativeSource)&&/^[0-9a-f]{64}$/.test(c.hpSource);}
const same=(a,b)=>contextKeys.every(k=>a[k]===b[k]);
function world(ph,c,data){
  if(!validContext(c))fail();const q=ph.qc?.get(c.zone);
  if(!q||ph.qc.size!==1||q.epoch!==c.world||q.nativeSource!==c.nativeSource||q.hpSource!==c.hpSource||c.nativeSource!==CATALOG.zones[c.zone]?.nativeSpawns?.sha256||c.hpSource!==CATALOG.hpSource)fail();
  validateSharedPveWorld(q,c.zone,data);return q;
}
function resultCopy(value){
  const visit=(v,depth)=>{
    if(depth>8)fail();if(v===null||typeof v==='boolean'||typeof v==='string')return;
    if(typeof v==='number'){if(!Number.isFinite(v))fail();return;}
    if(!v||typeof v!=='object'||(!Array.isArray(v)&&Object.getPrototypeOf(v)!==Object.prototype&&Object.getPrototypeOf(v)!==null))fail();
    if(Object.keys(v).length>128)fail();for(const x of Object.values(v))visit(x,depth+1);
  };
  visit(value,0);const encoded=JSON.stringify(value);if(new TextEncoder().encode(encoded).length>4096)fail();return JSON.parse(encoded);
}
function state(ph,c){
  const s=ph.qcDon?.get('pve:'+c.cid);if(!s)return null;
  if(s.v!==1||typeof s.stream!=='string'||!uuid.test(s.stream)||!Number.isSafeInteger(s.seq)||s.seq<0||!validContext(s.context)||s.context.cid!==c.cid||s.context.zone!==c.zone||s.context.world!==c.world||s.context.nativeSource!==c.nativeSource||s.context.hpSource!==c.hpSource||!(s.targets instanceof Map)||s.targets.size||!Array.isArray(s.receipts)||s.receipts.length!==Math.min(s.seq,KEEP))fail();
  for(let i=0;i<s.receipts.length;i++){const r=s.receipts[i];if(!keys(r,['seq','intent','result'])||r.seq!==s.seq-s.receipts.length+i+1||typeof r.intent!=='string'||!/^[0-9a-f]{64}$/.test(r.intent))fail();resultCopy(r.result);}
  return s;
}
function controls(ph){
  const map=ph.qcDon;if(!(map instanceof Map)||map.size>LIMIT)fail();const rows=[...map].map(([id,row])=>{
    if(!row||!validContext(row.context)||id!=='pve:'+row.context.cid||state(ph,row.context)!==row)fail();
    return{id,row,context:row.context,receipts:row.receipts,targets:row.targets,value:JSON.stringify([row.v,row.stream,row.seq,row.context,row.receipts])};
  });
  return()=>{if(ph.qcDon!==map||map.size!==rows.length)fail();for(const prior of rows){const row=map.get(prior.id);if(row!==prior.row||row.context!==prior.context||row.receipts!==prior.receipts||row.targets!==prior.targets||state(ph,row.context)!==row||JSON.stringify([row.v,row.stream,row.seq,row.context,row.receipts])!==prior.value)fail();}};
}
export async function issuePveActionStream(ph,context,verify=()=>{}){
  if(!validContext(context))fail();const c=structuredClone(context),data=await loadNativePveSource(ph.env,c.zone);
  return qcEvent(ph,async()=>{
    await verify();
    world(ph,c,data);const prior=state(ph,c);
    if(prior&&same(prior.context,c))return {id:prior.stream,seq:prior.seq};
    if(prior&&c.visit<=prior.context.visit)fail();
    if(!ph.qcDon)ph.qcDon=new Map();if(!prior&&ph.qcDon.size>=LIMIT)fail();
    const s={v:1,stream:crypto.randomUUID(),seq:0,context:c,receipts:[],targets:new Map()};ph.qcDon.set('pve:'+c.cid,s);return {id:s.stream,seq:0};
  });
}
export async function runPveAction(ph,context,packet,apply){
  if(!validContext(context)||!keys(packet,['stream','seq','intent'])||typeof packet.stream!=='string'||!uuid.test(packet.stream)||!positive(packet.seq)||!keys(packet.intent,['type','target','skill'])||packet.intent.type!=='attack'||typeof packet.intent.target!=='string'||packet.intent.target.length>160||!new RegExp('^'+uuid.source.slice(1,-1)+':\\d+:\\d+:\\d+:[1-9]\\d*$').test(packet.intent.target)||!Number.isSafeInteger(packet.intent.skill)||packet.intent.skill<0||typeof apply!=='function')fail();
  if(typeof ph.state?.storage?.transaction!=='function'||typeof ph.state?.storage?.list!=='function')throw new PveWorldError('Hành động cần bộ lưu trạng thái bền vững','pve-storage',503);
  const c=structuredClone(context),p=structuredClone(packet),intent=JSON.stringify([p.intent.type,p.intent.target,p.intent.skill]),fingerprint=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(intent)))].map(n=>n.toString(16).padStart(2,'0')).join(''),data=await loadNativePveSource(ph.env,c.zone);
  return qcEvent(ph,async()=>{
    world(ph,c,data);const s=state(ph,c);if(!s||!same(s.context,c)||s.stream!==p.stream)fail();
    if(p.seq<=s.seq){const receipt=s.receipts.find(r=>r.seq===p.seq);if(!receipt||receipt.intent!==fingerprint)fail();return {stream:s.stream,seq:p.seq,replayed:true,result:resultCopy(receipt.result)};}
    if(p.seq!==s.seq+1)fail();
    const actor=ph.qc.get(c.zone).mobs.get(p.intent.target);if(!actor||actor.kind!==0||actor.hp<=0)fail();
    const before=capturePveLife(ph.qc.get(c.zone)),unchanged=controls(ph);
    const result=resultCopy(await apply(Object.freeze(p.intent)));
    unchanged();
    const current=ph.qc.get(c.zone);if(!current||!Number.isSafeInteger(before.revision+1)||(current.rev!==before.revision&&current.rev!==before.revision+1))fail();
    observePveDeaths(current,before,c,{stream:s.stream,seq:p.seq,intent:fingerprint});
    current.rev=before.revision+1;
    world(ph,c,data);
    s.seq=p.seq;s.receipts.push({seq:p.seq,intent:fingerprint,result});if(s.receipts.length>KEEP)s.receipts.shift();
    return {stream:s.stream,seq:p.seq,replayed:false,result:resultCopy(result)};
  });
}
