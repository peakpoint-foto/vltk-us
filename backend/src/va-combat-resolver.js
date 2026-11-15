import CATALOG from './va-combat-catalog.json';
import {vaAttackGeometry} from './va-hit-geometry.js';
import {vaTargetStats} from './va-combat-stats.js';
import {advanceVaMotion} from './pve-va-motion.js';
import {completeVaWave,PveError} from './pve-va-state.js';
import {heroDamage} from '../../src/game/rules.js';
import {installVoCong,lvAttrs} from '../../src/game/vocong.js';

// The native 18Hz cursor, shots and effects survive runtime restarts. A call
// advances at most nine frames; missing time never becomes attack credit.
export const VA_RESOLVE=Object.freeze({hz:18,maxFrames:9,maxShots:32,maxPoison:64,events:64});
const frameTime=(state,frame)=>state.startAt+Math.ceil(frame*1000/VA_RESOLVE.hz);
const alive=hero=>!hero.srv?.chet&&!(hero.srv?.mau&&Number(hero.srv.mau.hp)<=0);
const distance=(a,b)=>Math.hypot(b[0]-a[0],2*(b[1]-a[1]));
const fail=code=>{throw new PveError(code);};
const DB=Object.fromEntries(Object.entries(CATALOG.skills).map(([id,s])=>[id,{...s,id:Number(id),lv:s.attrs}]));
class CombatMath {}
installVoCong(CombatMath);
function mathFor(proof,state,at){
  return Object.assign(new CombatMath(),{player:proof.profile.stats,hero:{series:proof.profile.series??state.actor.series,skills:{[proof.skill]:proof.level}},
    vcSupport:proof.profile.support||{},noiCong:0,time:at/1000,P:{skillDb:DB,vc:{sk:id=>CATALOG.casts[id]}}});
}

// Initial physical recipe: one straight, single-hit projectile and a bounded
// single child chain. AOE, delayed groups, events, buffs and magic stay explicit
// unsupported cancellations, with no charge, until the next H3 resolver slice.
export function vaPhysicalRecipe(proof){
  let id=proof.skill,level=proof.level;
  for(let depth=0;depth<4;depth++){
    const s=DB[id],k=CATALOG.casts[id],A=lvAttrs(s,level);
    if(!s?.phys||!k||Object.values(k.ev||{}).some(Boolean)||Object.keys(A).some(key=>/event|stun_p|poisondamage_v/.test(key)))return null;
    if(k.kid){if(k.style!==1||k.form!==8||(k.num||1)!==1)return null;level=k.kidLv>0?k.kidLv:level;id=k.kid;continue;}
    const d=CATALOG.missiles[k.mis],num=A.skill_misslenum_v?.[0]||k.num||1;
    if(k.style!==0||k.form!==1||num!==1||!d||d.move!==1||!d.colVanish||d.range||d.explode||d.dmgInt||Object.keys(A).some(key=>!/^((physicsenhance_p|physicsdamage_v|attackrating_p|ignoredefense_p|seriesdamage_p|deadlystrike_p|colddamage_v|firedamage_v|lightingdamage_v)|addskilldamage\d+|missle_(speed|lifetime)_v|skill_(attackradius|cost_v|mintimepercast_v))$/.test(key)))return null;
    const speed=(A.missle_speed_v?.[0]||d.speed)*CATALOG.scale*18,lifetime=Math.ceil((A.missle_lifetime_v?.[0]||d.life)*1000/18);
    if(!(speed>0&&Number.isFinite(speed)&&lifetime>0&&lifetime<=60000))return null;
    return {id,level,speed,lifetime,colR:Math.max(1,d.colR||1)};
  }
  return null;
}
const cancel=(proof,reason,at)=>{proof.status='cancelled';proof.outcome={reason,at};};
function event(state,proof,target,result,at){
  const c=state.combat;c.eventSeq=(c.eventSeq||0)+1;
  c.events=[...(c.events||[]),{eventSeq:c.eventSeq,castSeq:proof.castSeq,uid:target.uid,at,...result}].slice(-VA_RESOLVE.events);
}
function damage(state,proof,target,result,at){
  if(!result.miss&&result.v>0){
    if(!Number.isSafeInteger(result.v))fail('pve-combat-damage');
    target.hp=Math.max(0,target.hp-result.v);target.aggro=true;if(target.hp===0)state.kills++;
  }
  event(state,proof,target,result,at);
}
function impact(state,hero,proof,target,at,random,recipe){
  const stats=vaTargetStats(target),math=recipe?mathFor(proof,state,at):null;
  const result=recipe?math.skDamage(DB[recipe.id],lvAttrs(DB[recipe.id],recipe.level),{id:recipe.id,lv:recipe.level,root:proof.skill},stats,random):heroDamage(proof.profile.stats,stats,random);
  damage(state,proof,target,result,at);proof.status='resolved';proof.outcome={targetUid:target.uid,at,...result};
  if(result.miss)return;
  const p=proof.profile.stats;
  if(alive(hero)&&hero.srv?.mau){
    for(const [resource,percent,max] of [['hp',(p.lifeSteal||0)+(p.hutSinh||0),p.hpMax],['mp',recipe?(p.manaSteal||0)+(p.hutNoi||0):p.hutNoi||0,p.mpMax]]){
      if(percent>0&&Number.isFinite(hero.srv.mau[resource]))hero.srv.mau[resource]=Math.min(max,hero.srv.mau[resource]+(result.v||0)*percent/100);
    }
  }
  if(target.hp<=0)return;
  const effects=target.combatEffects??={poison:[]};
  // Current server advertises quaiVoCong; native cold lasts at least60frames
  // and another cold hit does not renew an already active slow.
  if(result.cold>0&&!(effects.slowUntil>at))effects.slowUntil=at+Math.ceil((60+(p.enh?.cold||0))*1000/18);
  const poison=recipe?Math.max(0,Math.floor((p.elem.poison||0)*(100-stats.res.poison)/100*math.serK(DB[recipe.id],lvAttrs(DB[recipe.id],recipe.level),{id:recipe.id,lv:recipe.level,root:proof.skill},stats))):result.doc||0;
  if(poison>0){
    const count=state.targets.reduce((n,t)=>n+(t.combatEffects?.poison?.length||0),0);if(count>=VA_RESOLVE.maxPoison)fail('pve-combat-effects');
    effects.poison.push({castSeq:proof.castSeq,damage:poison,nextAt:at+Math.ceil(10*1000/18),remaining:6,until:at+Math.ceil(65*1000/18)});
  }
}
function pay(hero,proof,at){
  const {resource,amount}=proof.cost;
  if(!['mp','hp','st'].includes(resource)||!Number.isFinite(amount)||amount<0)fail('pve-cast-resource');
  if(amount){
    const store=resource==='st'?hero.srv?.stamina:hero.srv?.mau,key=resource==='st'?'value':resource,value=store?.[key];
    if(!Number.isFinite(value)||value-amount<(resource==='hp'?1:0))return false;
    store[key]=value-amount;if(resource!=='st')store.t=at;
  }
  proof.costConsumedAt=at;return true;
}
function fire(state,hero,proof,at,terrain,random){
  if(proof.wave!==state.wave)return cancel(proof,'wave',at);
  if(at>=proof.expiresAt)return cancel(proof,'expired',at);
  if(!alive(hero))return cancel(proof,'dead',at);
  const target=state.targets.find(t=>t.uid===proof.targetUid&&t.hp>0);if(!target)return cancel(proof,'target',at);
  const position=hero.srv?.vt??hero.viTri,from=[position?.x,position?.y],to=[target.x,target.y];
  const radius=target.boss?CATALOG.bodyRadius.boss:CATALOG.bodyRadius.normal;
  if(position?.z!==proof.zone||!vaAttackGeometry({zone:proof.zone,from,to,reach:proof.profile.reach+radius+(proof.skill===0?20:0)},terrain).allowed)return cancel(proof,'geometry',at);
  const recipe=proof.skill?vaPhysicalRecipe(proof):null;
  if(proof.skill&&!recipe)return cancel(proof,'unsupported-skill',at);
  const projectile=recipe||proof.profile.projectile;
  if(projectile&&state.combat.shots.length>=VA_RESOLVE.maxShots)return cancel(proof,'shot-cap',at);
  if(!pay(hero,proof,at))return cancel(proof,'resource',at);
  if(!projectile)return impact(state,hero,proof,target,at,random,null);
  const length=distance(from,to),direction=length?[(to[0]-from[0])/length,(to[1]-from[1])/length]:[1,0];
  proof.status='fired';state.combat.shots.push({castSeq:proof.castSeq,wave:proof.wave,targetUid:target.uid,x:from[0],y:from[1],direction,
    at,lastAt:at,expiresAt:at+(recipe?recipe.lifetime:Math.ceil(projectile.lifetime*1000)),speed:projectile.speed,...(recipe?{recipe}:{})});
}
// Segment/rectangle intersection in isometric coordinates avoids tunnelling
// through a native collision cell when a fast projectile crosses it in one frame.
function cellEntry(from,to,target,half){
  let lo=0,hi=1;
  for(const [a,b,c] of [[from[0],to[0],target.x],[from[1]*2,to[1]*2,target.y*2]]){
    const d=b-a;if(!d){if(Math.abs(a-c)>half)return null;continue;}
    let x=(c-half-a)/d,y=(c+half-a)/d;if(x>y)[x,y]=[y,x];lo=Math.max(lo,x);hi=Math.min(hi,y);if(lo>hi)return null;
  }
  return lo;
}
function stepShot(state,hero,shot,at,terrain,random){
  const proof=state.combat.proofs.find(p=>p.castSeq===shot.castSeq);
  if(!proof||shot.wave!==state.wave||at>shot.expiresAt){if(proof)cancel(proof,'shot-expired',at);return false;}
  const target=state.targets.find(t=>t.uid===shot.targetUid&&t.hp>0);
  if(!shot.recipe&&!target){cancel(proof,'target',at);return false;}
  const from=[shot.x,shot.y],step=shot.speed*Math.min(1000/18,at-shot.lastAt)/1000;
  let to,hit=null;
  if(shot.recipe){
    to=[from[0]+shot.direction[0]*step,from[1]+shot.direction[1]*step];
    let earliest=Infinity;
    for(const t of state.targets){if(t.hp<=0)continue;const entry=cellEntry(from,to,t,(shot.recipe.colR+.5)*32*CATALOG.scale);if(entry!==null&&entry<earliest){earliest=entry;hit=t;}}
    if(hit)to=[from[0]+(to[0]-from[0])*earliest,from[1]+(to[1]-from[1])*earliest];
  }else{
    const goal=[target.x,target.y],length=distance(from,goal),radius=target.boss?24:16;
    const travel=Math.min(step,Math.max(0,length-radius)),fraction=length?travel/length:0;
    to=[from[0]+(goal[0]-from[0])*fraction,from[1]+(goal[1]-from[1])*fraction];if(length<=step+radius)hit=target;
  }
  if(!vaAttackGeometry({zone:proof.zone,from,to,reach:step+.000001},terrain).allowed){cancel(proof,'obstructed',at);return false;}
  shot.x=to[0];shot.y=to[1];shot.lastAt=at;
  if(hit){
    if(!vaAttackGeometry({zone:proof.zone,from:to,to:[hit.x,hit.y],reach:distance(to,[hit.x,hit.y])+.000001},terrain).allowed){cancel(proof,'obstructed',at);return false;}
    impact(state,hero,proof,hit,at,random,shot.recipe);return false;
  }
  if(at>=shot.expiresAt){cancel(proof,'shot-expired',at);return false;}
  return true;
}

export function resolveVaCombat(saved,savedHero,now,{terrain,random=Math.random}={}){
  if(saved.combat?.version!==3||!Number.isSafeInteger(now)||now<0||!Array.isArray(saved.targets)||saved.targets.length>64||saved.combat.proofs.length>64)fail('pve-combat-state');
  const frame=Math.floor((now-saved.startAt)*18/1000),previous=saved.combat.frame||0;
  if(saved.phase!=='running'||now<saved.waveReadyAt||now<saved.lastAt||frame<=previous)return {state:saved,hero:savedHero,baseExp:0};
  let state=structuredClone(saved);const hero=structuredClone(savedHero),combat=state.combat;combat.shots??=[];
  if(combat.shots.length>VA_RESOLVE.maxShots)fail('pve-combat-state');
  const rng=()=>{const value=random();if(!Number.isFinite(value)||value<0||value>=1)fail('pve-random');return value;};
  if(now>=state.deadline){state.phase='expired';state.finishedAt=state.deadline;for(const p of combat.proofs)if(['pending','fired'].includes(p.status))cancel(p,'deadline',state.deadline);combat.shots=[];state.lastAt=now;return {state,hero,baseExp:0};}
  const first=Math.max(previous+1,frame-VA_RESOLVE.maxFrames+1),start=frameTime(state,first-1);
  state.motionAt=Math.max(state.motionAt??state.waveReadyAt,start);
  for(const shot of combat.shots)shot.lastAt=Math.max(shot.lastAt,start);
  for(const t of state.targets)for(const layer of t.combatEffects?.poison||[]){
    if(layer.nextAt<start){const skipped=Math.ceil((start-layer.nextAt)/Math.ceil(10*1000/18));layer.remaining-=skipped;layer.nextAt+=skipped*Math.ceil(10*1000/18);}
  }
  let baseExp=0;
  for(let n=first;n<=frame;n++){
    const at=frameTime(state,n),pos=hero.srv?.vt??hero.viTri;
    state=advanceVaMotion(state,{z:pos?.z,x:pos?.x,y:pos?.y,alive:alive(hero)},at,terrain);
    // advanceVaMotion clones; reacquire combat after each persisted frame.
    const c=state.combat;
    for(const t of state.targets){
      const effects=t.combatEffects;if(!effects)continue;
      for(const layer of effects.poison||[]){
        if(t.hp<=0||layer.remaining<=0||layer.nextAt>at||at>=layer.until)continue;
        damage(state,{castSeq:layer.castSeq},t,{v:layer.damage,poison:true},at);layer.remaining--;layer.nextAt+=Math.ceil(10*1000/18);
      }
      effects.poison=(effects.poison||[]).filter(p=>p.remaining>0&&p.until>at&&t.hp>0);
    }
    c.shots=c.shots.filter(shot=>stepShot(state,hero,shot,at,terrain,rng));
    for(const p of c.proofs)if(p.status==='pending'&&p.fireAt<=at)fire(state,hero,p,at,terrain,rng);
    const earned=completeVaWave(state,at,rng);
    c.frame=n;state.lastAt=Math.max(state.lastAt,at);
    if(earned){baseExp+=earned;c.awardSeq=(c.awardSeq||0)+1;c.shots=[];for(const p of c.proofs)if(['pending','fired'].includes(p.status))cancel(p,'wave',at);break;}
  }
  // Consume the call's clock even after a wave changes; there is no banked
  // backfill when the next wave's preparation period ends.
  state.combat.frame=frame;state.lastAt=now;state.motionVersion=1;
  return {state,hero,baseExp};
}
