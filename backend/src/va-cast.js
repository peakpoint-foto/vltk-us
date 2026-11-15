import CATALOG from './va-combat-catalog.json';
import {basicVaAttack,vaAttackGeometry} from './va-hit-geometry.js';
import {vaCombatStats} from './va-combat-stats.js';
import {PveError} from './pve-va-state.js';

export const VA_CAST_LIMITS=Object.freeze({history:64,pending:32,graceMs:3000,maxSequence:1000000000});
const check=(value,code)=>{if(!value)throw new PveError(code);};
const owner=new Map(),milestones=new Map();
for(const faction of CATALOG.factions){
  for(const id of faction.skills||[])owner.set(id,faction.id);
  for(const [level,ids] of Object.entries({...faction.tiers,...faction.books}))for(const id of ids){owner.set(id,faction.id);milestones.set(id,Number(level));}
}
const attributes=(definition,level)=>Object.fromEntries(Object.entries(definition.attrs||{}).map(([key,rows])=>[key,rows[Math.min(level,rows.length)-1]]).filter(([,row])=>Array.isArray(row)));
const numeric=value=>typeof value==='number'&&Number.isFinite(value);
const knownSkill=(hero,id)=>owner.has(id)&&owner.get(id)===hero.fac||id>=534&&id<=538;
const timedBuff=definition=>definition.style===3&&definition.attrs?.skill_cost_v&&Object.entries(definition.attrs).some(([key,rows])=>!/^(skill_|addskill)/.test(key)&&rows[0]?.[1]>0);
const requiredLevel=(id,definition)=>Math.max(definition.req||0,milestones.get(id)||0);
export function vaCastMode(env){
  if(env.VA_COMBAT_MODE===undefined||env.VA_COMBAT_MODE==='legacy-v2')return 2;
  check(env.VA_COMBAT_MODE==='intent-v3','pve-combat-config');return 3;
}
export function vaCastProfile(hero,id){
  check(hero&&typeof hero==='object'&&Number.isSafeInteger(id)&&id>=0,'pve-cast-skill');
  let basic;try{basic=basicVaAttack(hero);}catch{throw new PveError('pve-cast-weapon');}
  const {stats,riding,support}=vaCombatStats(hero),frames=spd=>Math.max(1,Math.floor(1800/(100+Math.max(-90,spd)))),ms=frames=>Math.ceil(frames*1000/18);
  if(id===0)return {...basic,skill:0,level:0,castMs:ms(frames(stats.atkSpeed)),fireMs:Math.ceil(ms(frames(stats.atkSpeed))*.55),cooldownMs:0,cost:{resource:'mp',amount:0},target:{enemy:1,only:1},style:0,stats};
  const definition=Object.hasOwn(CATALOG.skills,id)&&CATALOG.skills[id],cast=Object.hasOwn(CATALOG.casts,id)&&CATALOG.casts[id],level=hero.skills?.[id];
  check(definition&&cast&&knownSkill(hero,id)&&Number.isInteger(level)&&level>0&&level<=definition.max&&hero.lvl>=requiredLevel(id,definition)&&(definition.style!==3||timedBuff(definition)),'pve-cast-skill');
  check(definition.eqt===undefined||definition.eqt===-2||definition.eqt===basic.kind,'pve-cast-weapon');
  check(!(definition.horse===1&&riding||definition.horse===2&&!riding),'pve-cast-horse');
  const attrs=attributes(definition,level),reach=((attrs.skill_attackradius?.[0])||definition.radius||75)*CATALOG.scale;
  let duration=frames(definition.phys?stats.atkSpeed:stats.castSpeed),first=duration*.55;
  if(definition.style===1&&cast.form===12&&cast.genData>0){const gap=cast.genData*(owner.get(id)===1?1.25:1);duration=Math.max(1,cast.num||1)*gap;first=gap*.55;}
  const amount=attrs.skill_cost_v?.[0]||0,cooldown=attrs.skill_mintimepercast_v?.[0]||cast.tpc||0;
  check([duration,first,amount,cooldown,reach].every(n=>numeric(n)&&n>=0)&&duration>0&&duration<=10800&&cooldown<=108000,'pve-cast-stats');
  const resource=definition.cost?.type===1?'st':definition.cost?.type===2?'hp':'mp';
  return {kind:basic.kind,skill:id,level,reach,projectile:null,castMs:ms(duration),fireMs:ms(first),cooldownMs:ms(cooldown),cost:{resource,amount},target:definition.target||{},style:definition.style,form:cast.form,series:hero.series,support,stats};
}
export function canonicalVaCast(saved,packet){
  check(packet?.v===3&&packet.epoch===saved.runId&&packet.stream===saved.runId,'pve-envelope');
  check(Number.isSafeInteger(packet.castSeq)&&packet.castSeq>0&&packet.castSeq<=VA_CAST_LIMITS.maxSequence&&Number.isSafeInteger(packet.skill)&&packet.skill>=0&&Number.isSafeInteger(packet.targetUid)&&packet.targetUid>=0&&Number.isSafeInteger(packet.wave)&&packet.wave>0,'pve-cast-input');
  const aim=packet.targetUid===0&&packet.aim!==undefined?packet.aim:null;
  check(aim===null||Array.isArray(aim)&&aim.length===2&&aim.every(n=>numeric(n)&&n>=0),'pve-cast-input');
  return JSON.stringify([packet.castSeq,packet.skill,packet.targetUid,packet.wave,aim]);
}
export function applyVaCast(saved,packet,hero,now,intentHash){
  check(saved.combat?.version===3,'pve-cast-mode');
  const canonical=canonicalVaCast(saved,packet),combat=saved.combat;
  check(Number.isSafeInteger(now)&&now>=0&&now<=Number.MAX_SAFE_INTEGER-7000000&&typeof intentHash==='string'&&/^[a-f0-9]{64}$/.test(intentHash),'pve-cast-input');
  const prior=combat.proofs.find(p=>p.castSeq===packet.castSeq);
  if(prior){check(prior.intent===canonical&&prior.intentHash===intentHash,'pve-cast-conflict');return {state:saved,proof:prior,replayed:true};}
  check(packet.castSeq>combat.seq,'pve-cast-stale');check(packet.castSeq===combat.seq+1,'pve-cast-sequence');
  now=Math.max(now,saved.lastAt);
  check(saved.phase==='running'&&now<saved.deadline,'pve-cast-phase');check(now>=saved.waveReadyAt,'pve-cast-prep');check(packet.wave===saved.wave,'pve-cast-wave');
  check(!hero.srv?.chet&&!(hero.srv?.mau&&Number(hero.srv.mau.hp)<=0),'pve-dead');
  const position=hero.srv?.vt??hero.viTri,zone=saved.cap===1?464:480;
  check(position?.z===zone&&numeric(position.x)&&numeric(position.y),'pve-location');
  const profile=vaCastProfile(hero,packet.skill),from=[position.x,position.y];let target=null,to,radius=0;
  if(packet.targetUid>0){
    check(!!profile.target.enemy,'pve-cast-target');target=saved.targets.find(t=>t.uid===packet.targetUid&&t.hp>0);check(target,'pve-cast-target');
    to=[target.x,target.y];radius=target.boss?CATALOG.bodyRadius.boss:CATALOG.bodyRadius.normal;
  }else{
    check(packet.skill!==0&&!profile.target.only,'pve-cast-target');
    if(profile.target.enemy){check(Array.isArray(packet.aim),'pve-cast-target');to=packet.aim.slice();}else to=from.slice();
  }
  check(vaAttackGeometry({zone,from,to,reach:profile.reach+radius}).allowed,'pve-cast-range');
  check(now>=combat.readyAt&&now>=(combat.skillReady[packet.skill]||0),'pve-cast-cooldown');
  const pending=combat.proofs.filter(p=>p.status==='pending'&&p.expiresAt>now);check(pending.length<VA_CAST_LIMITS.pending,'pve-cast-cap');
  const cost=profile.cost,available=cost.resource==='st'?hero.srv?.stamina?.value:hero.srv?.mau?.[cost.resource];
  const reserved=pending.filter(p=>p.cost.resource===cost.resource).reduce((sum,p)=>sum+p.cost.amount,0);
  check(cost.amount===0||numeric(available)&&available-reserved-cost.amount>=(cost.resource==='hp'?1:0),'pve-cast-resource');
  const proof={id:saved.runId+':cast:'+packet.castSeq,castSeq:packet.castSeq,intent:canonical,intentHash,status:'pending',
    characterId:saved.actor.characterId,wave:saved.wave,skill:packet.skill,level:profile.level,targetUid:packet.targetUid,
    from,to:to.slice(),zone,at:now,fireAt:now+profile.fireMs,readyAt:now+profile.castMs,expiresAt:now+profile.castMs+VA_CAST_LIMITS.graceMs,
    cost:{...cost},profile:structuredClone(profile)};
  const state=structuredClone(saved);state.lastAt=now;state.combat.seq=packet.castSeq;state.combat.readyAt=proof.readyAt;
  state.combat.skillReady[packet.skill]=proof.fireAt+profile.cooldownMs;
  state.combat.proofs=[...state.combat.proofs,proof].slice(-VA_CAST_LIMITS.history);
  return {state,proof,replayed:false};
}
export function publicVaCast(proof){return Object.fromEntries(['id','castSeq','wave','skill','level','targetUid','at','fireAt','readyAt','expiresAt'].map(key=>[key,proof[key]]));}
