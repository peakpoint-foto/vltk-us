// Stream-bound prepaid cast identities. Native event/pulse lifetime and spatial
// admission remain release gates; this is not a complete skill simulator.
import {privateSkillPolicy} from './private-skill-policy.js';
import {privateHitDamage} from './private-farm-combat.js';
export const PRIVATE_CASTS=Object.freeze({active:64,packet:16});
const object=o=>!!o&&typeof o==='object'&&!Array.isArray(o);
const keys=(o,list)=>object(o)&&Object.keys(o).sort().join(',')===[...list].sort().join(',');
const int=(n,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const uuid=s=>typeof s==='string'&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(s);
const kinds=['attack','curse','buff','aura','passive','move','other'];
export function validatePrivateCasts(stream){
 if(stream?.v!==2)return;
 if(!Array.isArray(stream.casts)||stream.casts.length>PRIVATE_CASTS.active||new Set(stream.casts.map(c=>c?.id)).size!==stream.casts.length)throw Error('private-cast-state-invalid');
 for(const c of stream.casts)if(!keys(c,['id','skill','level','kind','seq','index','at','damage'])||!uuid(c.id)||!int(c.skill,1,100000)||!int(c.level,1,1000)||!kinds.includes(c.kind)||!int(c.seq,1,stream.ack)||!int(c.index,0,PRIVATE_CASTS.packet-1)||!int(c.at,1)||!int(c.damage,1,5000000))throw Error('private-cast-state-invalid');
}
export function privateCastShape(casts,finish){
 if(!Array.isArray(casts)||casts.length>PRIVATE_CASTS.packet||casts.some(id=>!int(id,1,100000))||!Array.isArray(finish)||finish.length>PRIVATE_CASTS.active||finish.some(id=>!uuid(id))||new Set(finish).size!==finish.length)throw Error('private-cast-shape');
}
export function preparePrivateCasts(stream,commands,combat){
 for(const id of commands.finish)if(!stream.casts?.some(c=>c.id===id))throw Error('private-cast-missing');
 const kept=(stream.casts||[]).filter(c=>!commands.finish.includes(c.id));
 if(kept.length+commands.casts.length>PRIVATE_CASTS.active)throw Error('private-cast-capacity');
 const policies=commands.casts.map(id=>privateSkillPolicy(combat.hero,id));
 // Validate all references before any D1 prepayment, even for stale victims.
 for(const h of commands.hits){
  if(h.skill!==undefined){privateHitDamage(combat,h.skill);if(h.skill!==0)throw Error('private-cast-required');continue;}
  const c=typeof h.cast==='number'?policies[h.cast]:kept.find(c=>c.id===h.cast);
  if(!c)throw Error('private-cast-missing');if(c.kind!=='attack')throw Error('private-cast-nondamaging');
 }
 return kept;
}
export function bindPrivateCastPayment(stream,receipt,packet,digest,owner,combat){
 if(!keys(receipt,['stream','seq','hash','zone','at','casts','after'])||receipt.stream!==packet.stream||receipt.seq!==packet.seq||receipt.hash!==digest||receipt.zone!==owner.zone||!int(receipt.at,1)||!Array.isArray(receipt.casts)||receipt.casts.length!==packet.casts.length||!keys(receipt.after,['hp','mp','st'])||Object.values(receipt.after).some(v=>v!==null&&(!Number.isFinite(v)||v<0)))throw Error('private-cast-payment-mismatch');
 const rows=receipt.casts.map((c,index)=>{
  if(!keys(c,['id','skill','level','cost','costType','at','until'])||!uuid(c.id)||c.skill!==packet.casts[index]||!int(c.level,1,1000)||!Number.isFinite(c.cost)||c.cost<0||![0,1,2].includes(c.costType)||c.at!==receipt.at||!int(c.until,c.at))throw Error('private-cast-payment-mismatch');
  // Freeze the paid level, not a later trained level. Payment snapshot costs
  // survive source refresh; never recalculate/debit a recovered payment.
  const hero={...combat.hero,skills:{...combat.hero.skills,[c.skill]:c.level}},policy=privateSkillPolicy(hero,c.skill);
  return{id:c.id,skill:c.skill,level:c.level,kind:policy.kind,seq:packet.seq,index,at:c.at,damage:privateHitDamage({...combat,hero},c.skill)};
 });
 const ids=[...(stream.casts||[]),...rows].map(c=>c.id);if(new Set(ids).size!==ids.length)throw Error('private-cast-payment-mismatch');
 return rows;
}
export function privateCastDamage(stream,hit){
 if(hit.skill===0)return null;
 const c=typeof hit.cast==='number'?stream.casts.find(c=>c.seq===stream.ack+1&&c.index===hit.cast):stream.casts.find(c=>c.id===hit.cast);
 if(!c)throw Error('private-cast-missing');if(c.kind!=='attack')throw Error('private-cast-nondamaging');return c.damage;
}
