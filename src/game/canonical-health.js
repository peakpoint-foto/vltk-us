export function validHealth(m){
  return !!m&&[m.hp,m.hpMax,m.mp,m.mpMax].every(Number.isFinite)&&m.hpMax>0&&m.mpMax>=0&&m.hp>=0&&m.hp<=m.hpMax&&m.mp>=0&&m.mp<=m.mpMax;
}
// Restore server state without re-emitting onDeath or its pending penalty.
// A positive correction also releases a predicted death's animation/dialog latch.
export function applyWorldHealth(world,m){
  if(!world?.player||!validHealth(m))return false;
  if(Object.hasOwn(m,'stamp'))world.tkHealthStamp=m.stamp;
  const p=world.player,wasDead=p.hp<=0;
  p.hp=m.hp;p.mp=m.mp;p.hpMax=m.hpMax;p.mpMax=m.mpMax;
  if(m.hp<=0||wasDead){
    p.target=null;p.path=null;p.goal=null;p.castAt=null;p.loot=null;p.talkTo=null;
    p.potHp=p.potMp=null;
    if(m.hp>0){p.deadT=0;p.reviving=false;p.act='stand';p.t=0;}
    else {if(!wasDead)p.deadT=0;p.act='die';}
  }
  return true;
}
