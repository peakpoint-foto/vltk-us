// Stream-bound prepaid identities with frozen source projectile envelopes.
// Collision geometry, poison/trigger/aura producers are separate release gates.
import {privateSkillPolicy} from './private-skill-policy.js';
import {privateHitDamage} from './private-farm-combat.js';
import {validPrivateCastEnvelope,privateCastDeadline} from './private-cast-bounds.js';
export const PRIVATE_CASTS=Object.freeze({active:64,packet:16});
const object=o=>!!o&&typeof o==='object'&&!Array.isArray(o);
const keys=(o,list)=>object(o)&&Object.keys(o).sort().join(',')===[...list].sort().join(',');
const int=(n,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const uuid=s=>typeof s==='string'&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(s);
const kinds=['attack','curse','buff','aura','passive','move','other'];
export function validatePrivateCasts(stream,meta){
 if(![2,3].includes(stream?.v))return;
 if(!Array.isArray(stream.casts)||stream.casts.length>PRIVATE_CASTS.active||new Set(stream.casts.map(c=>c?.id)).size!==stream.casts.length)throw Error('private-cast-state-invalid');
 for(const c of stream.casts){
  if(!keys(c,['id','skill','level','kind','seq','index','at','damage',...(stream.v===3?['envelope','expires','used','targets']:[])])||!uuid(c.id)||!int(c.skill,1,100000)||!int(c.level,1,1000)||!kinds.includes(c.kind)||!int(c.seq,1,stream.ack)||!int(c.index,0,PRIVATE_CASTS.packet-1)||!int(c.at,1)||!int(c.damage,1,5000000))throw Error('private-cast-state-invalid');
  if(stream.v===3){
   if(!validPrivateCastEnvelope(c.envelope)||c.expires!==privateCastDeadline(c.at,c.envelope)||!int(c.used,0,c.envelope.total)||!Array.isArray(c.targets)||c.targets.length>meta.capacity+1||c.targets.some(t=>!Array.isArray(t)||t.length!==3||!int(t[0],0,meta.capacity)||!int(t[1],1,meta.generations[t[0]])||!int(t[2],1,c.envelope.perTarget))||new Set(c.targets.map(t=>t[0])).size!==c.targets.length||c.targets.reduce((sum,t)=>sum+t[2],0)>c.used||((c.used===0)!==(c.targets.length===0)))throw Error('private-cast-state-invalid');
  }
 }
}
export function privateCastShape(casts,finish){
 if(!Array.isArray(casts)||casts.length>PRIVATE_CASTS.packet||casts.some(id=>!int(id,1,100000))||!Array.isArray(finish)||finish.length>PRIVATE_CASTS.active||finish.some(id=>!uuid(id))||new Set(finish).size!==finish.length)throw Error('private-cast-shape');
}
export function preparePrivateCasts(stream,commands,combat,actors,wall=Date.now(),recovered=null){
 const now=Math.max(combat?.now??wall,wall);
 for(const id of commands.finish)if(!stream.casts?.some(c=>c.id===id))throw Error('private-cast-missing');
 const kept=(stream.casts||[]).filter(c=>!commands.finish.includes(c.id)&&now<c.expires);
 if(kept.length+commands.casts.length>PRIVATE_CASTS.active)throw Error('private-cast-capacity');
 const policies=recovered?recovered.casts.map(c=>{
  if(!validPrivateCastEnvelope(c.envelope)||!kinds.includes(c.kind)||!int(c.damage,1,5000000))throw Error('private-cast-payment-mismatch');
  if(now>=privateCastDeadline(c.at,c.envelope))throw Error('private-cast-expired');return c;
 }):commands.casts.map(id=>privateSkillPolicy(combat.hero,id));
 // Validate all references before any D1 prepayment, even for stale victims.
 const planned=new Map();
 for(const h of commands.hits){
  if(h.skill!==undefined){privateHitDamage(combat,h.skill);if(h.skill!==0)throw Error('private-cast-required');continue;}
  const c=typeof h.cast==='number'?policies[h.cast]:kept.find(c=>c.id===h.cast);
  if(!c){if(stream.casts?.some(c=>c.id===h.cast&&now>=c.expires))throw Error('private-cast-expired');throw Error('private-cast-missing');}if(c.kind!=='attack')throw Error('private-cast-nondamaging');
  const row=actors.find(a=>a?.spawn.id===h.id);if(!row||row.hp<=0||!row.present&&!commands.spawn.some(r=>r.i===row.i))continue;
  const key=typeof h.cast==='number'?'new:'+h.cast:h.cast;
  if(!planned.has(key))planned.set(key,{envelope:c.envelope,used:c.used||0,targets:structuredClone(c.targets||[])});
  countPrivateCast(planned.get(key),row);
 }
 return kept;
}
export function bindPrivateCastPayment(stream,receipt,packet,digest,owner,combat){
 if(!keys(receipt,['stream','seq','hash','zone','at','casts','after'])||receipt.stream!==packet.stream||receipt.seq!==packet.seq||receipt.hash!==digest||receipt.zone!==owner.zone||!int(receipt.at,1)||!Array.isArray(receipt.casts)||receipt.casts.length!==packet.casts.length||!keys(receipt.after,['hp','mp','st'])||Object.values(receipt.after).some(v=>v!==null&&(!Number.isFinite(v)||v<0)))throw Error('private-cast-payment-mismatch');
 const rows=receipt.casts.map((c,index)=>{
  if(!keys(c,['id','skill','level','cost','costType','at','until','envelope','kind','damage'])||!validPrivateCastEnvelope(c.envelope)||!kinds.includes(c.kind)||!int(c.damage,1,5000000)||!uuid(c.id)||c.skill!==packet.casts[index]||!int(c.level,1,1000)||!Number.isFinite(c.cost)||c.cost<0||![0,1,2].includes(c.costType)||c.at!==receipt.at||!int(c.until,c.at))throw Error('private-cast-payment-mismatch');
  // Freeze the paid level, not a later trained level. Payment snapshot costs
  // survive source refresh; never recalculate/debit a recovered payment.
  if(combat.now>=privateCastDeadline(c.at,c.envelope))throw Error('private-cast-expired');
  return{id:c.id,skill:c.skill,level:c.level,kind:c.kind,seq:packet.seq,index,at:c.at,damage:c.damage,envelope:structuredClone(c.envelope),expires:privateCastDeadline(c.at,c.envelope),used:0,targets:[]};
 });
 const ids=[...(stream.casts||[]),...rows].map(c=>c.id);if(new Set(ids).size!==ids.length)throw Error('private-cast-payment-mismatch');
 return rows;
}
function resolvePrivateCast(stream,hit,now){
 const c=typeof hit.cast==='number'?stream.casts.find(c=>c.seq===stream.ack+1&&c.index===hit.cast):stream.casts.find(c=>c.id===hit.cast);
 if(!c)throw Error('private-cast-missing');if(c.kind!=='attack')throw Error('private-cast-nondamaging');if(now>=c.expires)throw Error('private-cast-expired');return c;
}
function countPrivateCast(c,row){
 let target=c.targets.find(t=>t[0]===row.i),count=target?.[1]===row.spawn.generation?target[2]:0;
 if(c.used>=c.envelope.total||count>=c.envelope.perTarget)throw Error('private-cast-exhausted');
 if(!target){target=[row.i,row.spawn.generation,0];c.targets.push(target);}target[1]=row.spawn.generation;target[2]=count+1;c.used++;
}
export function privateCastDamage(stream,hit,now){
 if(hit.skill===0)return null;
 return resolvePrivateCast(stream,hit,now).damage;
}
export function spendPrivateCast(stream,hit,row,now){
 if(hit.skill!==0)countPrivateCast(resolvePrivateCast(stream,hit,now),row);
}
