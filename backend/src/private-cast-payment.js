import {privatePositionEnabled,assertPositionBinding} from './private-position.js';
// Internal prepaid phase, NOT a public API or a hit permit. The character DO
// must first verify its exact owner, active stream, next seq and canonical whole
// packet hash under its queue. Only then call this function. Paid receipts must
// later be consumed by that DO; they do not themselves authorize any victim.
// A failed DO commit may leave a prepaid cast; retry the SAME packet, never pay
// again per victim. Cancellation does not refund. The gated private DO is the
// only caller; full gameplay activation remains disabled.
import {XungDot} from './nguyentu.js';
import {requirePrivateFarm,readPrivateCharacter,samePrivateOwner} from './private-farm-access.js';
import {privateSkillPolicy} from './private-skill-policy.js';
import {validPrivateCastEnvelope} from './private-cast-bounds.js';
import {privateCombatContext,privateHitDamage} from './private-farm-combat.js';
import {settlePrivateMana,validatePrivateMana} from './private-mana.js';
export const PRIVATE_CAST_PAYMENT=Object.freeze({casts:16,history:16,cooldowns:311});
const object=o=>!!o&&typeof o==='object'&&!Array.isArray(o);
const keys=(o,list)=>object(o)&&Object.keys(o).sort().join(',')===[...list].sort().join(',');
const int=(n,min=0)=>Number.isSafeInteger(n)&&n>=min;
const uuid=s=>typeof s==='string'&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(s);
const digest=s=>typeof s==='string'&&/^[0-9a-f]{64}$/.test(s);
const resource=n=>n===null||typeof n==='number'&&Number.isFinite(n)&&n>=0;
const kinds=['attack','curse','buff','aura','passive','move','other'];
function shape(p){
 if(!keys(p,['stream','seq','hash','skills'])||!uuid(p.stream)||!int(p.seq,1)||!digest(p.hash)||!Array.isArray(p.skills)||p.skills.length<1||p.skills.length>PRIVATE_CAST_PAYMENT.casts||p.skills.some(id=>!int(id,1)))throw Error('private-cast-shape');
}
function validate(l){
 const policy=PRIVATE_CAST_PAYMENT;
 if(!keys(l,['v','last','packets','cd'])||![1,2].includes(l.v)||!int(l.last,1)||!Array.isArray(l.packets)||!l.packets.length||l.packets.length>policy.history||!Array.isArray(l.cd)||l.cd.length>policy.cooldowns)throw Error('private-cast-ledger-invalid');
 const seen=new Set(),ids=new Set();
 for(const p of l.packets){
  if(!keys(p,['stream','seq','hash','zone','at','casts','after'])||!uuid(p.stream)||!int(p.seq,1)||!digest(p.hash)||!int(p.zone,1)||!int(p.at,1)||p.at>l.last||!Array.isArray(p.casts)||p.casts.length<1||p.casts.length>policy.casts||!keys(p.after,['hp','mp','st'])||!Object.values(p.after).every(resource))throw Error('private-cast-ledger-invalid');
  const key=p.stream+':'+p.seq;if(seen.has(key))throw Error('private-cast-ledger-invalid');seen.add(key);
  for(const c of p.casts){
   if(!object(c))throw Error('private-cast-ledger-invalid');
   const frozen=Object.hasOwn(c,'kind')||Object.hasOwn(c,'damage');
   if(!keys(c,['id','skill','level','cost','costType','at','until',...(Object.hasOwn(c,'envelope')?['envelope']:[]),...(frozen?['kind','damage']:[])])||('envelope'in c&&!validPrivateCastEnvelope(c.envelope))||(frozen&&(!validPrivateCastEnvelope(c.envelope)||!kinds.includes(c.kind)||!int(c.damage,1)||c.damage>5000000))||!uuid(c.id)||ids.has(c.id)||!int(c.skill,1)||!int(c.level,1)||typeof c.cost!=='number'||!Number.isFinite(c.cost)||c.cost<0||![0,1,2].includes(c.costType)||c.at!==p.at||!int(c.until,c.at))throw Error('private-cast-ledger-invalid');ids.add(c.id);
  }
 }
 if(l.cd.some(c=>!Array.isArray(c)||c.length!==2||!int(c[0],1)||!int(c[1],1))||new Set(l.cd.map(c=>c[0])).size!==l.cd.length)throw Error('private-cast-ledger-invalid');
}
export function readPrivateCastPayment(hero,owner,intent){
 const p=intent;shape(p);const existing=hero.srv?.privateCastPayments;
 if(existing!==undefined)validate(existing);
 if(existing?.v===2)validatePrivateMana(hero,owner.characterId);
 const found=existing?.packets.find(q=>q.stream===p.stream&&q.seq===p.seq);
 if(found){
  if(found.hash!==p.hash||found.zone!==owner.zone||JSON.stringify(found.casts.map(c=>c.skill))!==JSON.stringify(p.skills))throw Error('private-cast-payload-mismatch');
  return structuredClone(found);
 }
 // An evicted packet in the same stream cannot be paid again. Retired streams
 // are rejected by the mandatory DO stream check before this internal phase.
 if(existing?.packets.some(q=>q.stream===p.stream&&q.seq>=p.seq))throw Error('private-cast-replay-expired');
 return null;
}
export async function payPrivateCastPacket(env,owner,intent,expectedPosition){
 const p=structuredClone(intent);shape(p);requirePrivateFarm(env);
 const {row,hero,owner:current}=await readPrivateCharacter(env.DB,owner.uid,owner.slot);requirePrivateFarm(env);
 if(!samePrivateOwner(owner,current)||hero.srv?.privateFarmV2!==1||hero.srv?.privateFarmBossV2!==1)throw Error('private-owner-mismatch');
 if(expectedPosition!==undefined||privatePositionEnabled(hero))assertPositionBinding(hero,owner.characterId,owner.zone,expectedPosition);
 const srv=hero.srv,existing=srv.privateCastPayments,found=readPrivateCastPayment(hero,owner,p);if(found)return found;
 const now=Math.max(Date.now(),existing?.last||0);if(!int(now,1))throw Error('private-cast-clock');
 settlePrivateMana(hero,owner.characterId,now,{initialize:true});
 const ledger=existing||{v:2,last:now,packets:[],cd:[]},cd=new Map(ledger.cd.filter(([,until])=>until>now)),casts=[],combat=privateCombatContext({owner,hero,now},owner);
 for(const skill of p.skills){
  const policy=privateSkillPolicy(hero,skill);
  if((cd.get(skill)||0)>now)throw Error('private-cast-cooldown');
  const field=['mp','st','hp'][policy.costType];if(!field)throw Error('private-cast-resource');
  if(policy.cost>0){
   const have=srv.mau?.[field];
   if(typeof have!=='number'||!Number.isFinite(have)||have<(policy.costType===2?policy.cost+1:policy.cost))throw Error('private-cast-resource');
   srv.mau[field]=have-policy.cost;
  }
  const until=now+Math.ceil(policy.cooldownMs);if(!int(until,now))throw Error('private-cast-clock');
  if(until>now)cd.set(skill,until);
  casts.push({id:crypto.randomUUID(),skill,level:policy.level,cost:policy.cost,costType:policy.costType,at:now,until,envelope:policy.envelope,kind:policy.kind,damage:privateHitDamage(combat,skill)});
 }
 const after=Object.fromEntries(['hp','mp','st'].map(k=>[k,srv.mau?.[k]??null]));
 const receipt={stream:p.stream,seq:p.seq,hash:p.hash,zone:owner.zone,at:now,casts,after};
 ledger.last=now;ledger.cd=[...cd];ledger.packets=[...ledger.packets,receipt].slice(-PRIVATE_CAST_PAYMENT.history);validate(ledger);
 srv.privateCastPayments=ledger;
 const r=await env.DB.prepare("UPDATE characters SET data = ?, sua_luc = datetime('now'), ver = ver + 1 WHERE user_id = ? AND slot = ? AND id = ? AND ver = ?").bind(JSON.stringify(hero),owner.uid,owner.slot,owner.characterId,row.ver).run();
 if(r?.meta?.changes!==1)throw new XungDot();
 return structuredClone(receipt);
}
