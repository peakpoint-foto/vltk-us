import {applyWorldHealth} from './canonical-health.js';
// Mana belongs to the character, with a revision independent of map/World.
const seen=new WeakMap();
const worldKeys=new WeakMap();
function worldKey(world){let key=worldKeys.get(world);if(!key){key={};worldKeys.set(world,key);}return key;}
const finite=(n,min=0)=>typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=Number.MAX_SAFE_INTEGER;
function applyMana(hero,world,cid,s,preservePotion=false){
 if(!s||s.v!==1||s.cid!==cid||!Number.isSafeInteger(cid)||cid<1||!Number.isSafeInteger(s.rev)||s.rev<1||!finite(s.mp)||!finite(s.mpMax,1)||s.mp>s.mpMax)return false;
 const e=s.potion;
 if(e!==undefined&&e!==null&&(!finite(e.value,Number.MIN_VALUE)||!Number.isSafeInteger(e.left)||e.left<1||e.left>10000||!finite(e.delayMs)||e.delayMs>500))return false;
 const key=worldKey(world),old=seen.get(hero),saved=hero.srv?.privateMana,floor=Math.max(old?.cid===cid?old.rev:0,saved?.cid===cid&&Number.isSafeInteger(saved.rev)?saved.rev:0);
 if(s.rev<floor||old?.cid===cid&&s.rev===old.rev&&(old.world===key||old.mp!==s.mp||old.mpMax!==s.mpMax))return false;
 world.player.mp=s.mp;world.player.mpMax=s.mpMax;
 if(!preservePotion&&e!==undefined&&!(old?.cid===cid&&old.rev===s.rev))world.player.potMp=e?{v:e.value,n:e.left,t:.5-e.delayMs/1000}:null;
 seen.set(hero,{...s,world:key});return true;
}
export function applyManaSnapshot(hero,world,cid,snapshot,preservePotion=false){
 if(!hero||!world?.player||world.hero!==hero)return false;
 return applyMana(hero,world,cid,snapshot,preservePotion);
}
// Apply a paid reply atomically under the same managed resource revision. A
// newer pulse already containing the payment must not be debited a second time.
export function applyCastResources(hero,world,cid,r,preservePotion=false){
 if(!r||r.v!==1||r.cid!==cid||!Number.isSafeInteger(r.at)||r.at<1||!r.hp||!finite(r.hp.hpMax,1)||!finite(r.hp.hp)||r.hp.hp>r.hp.hpMax)return false;
 if(!applyManaSnapshot(hero,world,cid,r.mana,preservePotion))return false;
 Object.assign(world.player,{hp:r.hp.hp,hpMax:r.hp.hpMax});return true;
}
// Entry must not briefly invent a full bar while waiting for the first pulse.
// Carry prediction only from the World owning our latest accepted revision.
export function initializeMana(hero,world,cid,previous){
 if(!hero||!world?.player||world.hero!==hero||!Number.isSafeInteger(cid)||cid<1)return false;
 const saved=hero.srv?.privateMana,old=seen.get(hero);
 const snapshot=old?.cid===cid&&old.rev>=(saved?.rev||0)?old:
  saved?.v===1?{v:1,cid:saved.cid,rev:saved.rev,mp:hero.srv?.mau?.mp,mpMax:saved.max}:null;
 const p=previous?.hero===hero&&old?.cid===cid&&old.world===worldKeys.get(previous)&&old.rev===snapshot?.rev?previous.player:null;
 const ratio=p&&finite(p.mp)&&finite(p.mpMax,1)&&p.mp<=p.mpMax?p.mp/p.mpMax:null;
 if(!applyMana(hero,world,cid,snapshot,true))return false;
 if(ratio!==null)world.player.mp=ratio*world.player.mpMax;
 return true;
}
export function applyHealthReply(hero,world,cid,reply){
 if(!hero||!world?.player||world.hero!==hero)return false;
 const p=world.player,m=reply?.hp;
 const managed=Number.isSafeInteger(cid)&&cid>0&&(hero.srv?.privateMana?.cid===cid||seen.get(hero)?.cid===cid);
 let applied=false;
 if(m&&finite(m.hpMax,1)&&finite(m.hp)&&m.hp<=m.hpMax){
  p.hpMax=m.hpMax;p.hp=m.hp;applied=true;
  if(!reply.mana&&!managed&&finite(m.mpMax,1)&&finite(m.mp)&&m.mp<=m.mpMax){p.mpMax=m.mpMax;p.mp=m.mp;}
 }
 return applied;
}

// Canonical health reply: managed mana keeps the client's mp and only takes hp from the server.
export function applyCanonicalHealthReply(hero,world,cid,health){
 if(!hero||!world?.player||world.hero!==hero)return false;
 const managed=Number.isSafeInteger(cid)&&cid>0&&(hero.srv?.privateMana?.cid===cid||seen.get(hero)?.cid===cid);
 const p=world.player;
 return applyWorldHealth(world,managed&&health?{...health,mp:p.mp,mpMax:p.mpMax}:health);
}
