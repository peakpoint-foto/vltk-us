import {knownDead} from './revive-state.js';
import {movementEpoch} from './movement-epoch.js';
import {savedMovementPosition} from './movement-anchor.js';
import {healthState} from './health-state.js';

// Authorization from the row read for socket identity/zone, separate from the
// presentation-only committed-presence projection.
export function projectTkActor(sock,row,hero,stats){
  const point=savedMovementPosition(hero),epoch=movementEpoch(hero),previous=sock.tkActor;
  if(!Number.isSafeInteger(row?.id)||row.id<=0||row.id!==sock.characterId
    ||!Number.isSafeInteger(row.ver)||row.ver<0||!Number.isSafeInteger(sock.uid)||sock.uid<=0
    ||!Number.isInteger(sock.o)||sock.o<0||sock.o>2||hero.name!==sock.ten
    ||point?.z!==380||epoch===null)return false;
  if(previous&&(previous.cid>row.id||previous.cid===row.id&&previous.ver>row.ver))return false;
  const actor={uid:sock.uid,o:sock.o,cid:row.id,ver:row.ver,epoch,z:380,x:point.x,y:point.y,dead:knownDead(hero)};
  if(previous?.cid===row.id&&previous.ver===row.ver&&JSON.stringify(previous)!==JSON.stringify(actor))return false;
  sock.tkActor=actor;
  sock.tkHealth=healthState(hero,stats);sock.tkDeath=hero.srv?.chet??null;
  if(sock.phongTK)sock.phongTK.vt.set(sock.ten,{x:actor.x,y:actor.y});
  syncTkHealthCache(sock);
  return true;
}
export function syncTkHealthCache(sock){
  const cached=sock.phongTK?.nguoi.get(sock.ten),actor=sock.tkActor;
  if(!cached||!actor)return;
  cached.health=sock.tkHealth;
  // Legacy bot damage still has a separate RAM scale until its own damage
  // source is migrated. Do not replace that scale with character stats here.
  if(actor.dead&&sock.tkHealth?.stamp){
    cached.pvpDeath=sock.tkDeath?.id||sock.tkHealth.stamp;cached.deathEpoch=actor.epoch;
    cached.chet=1;cached.chetLuc=sock.tkDeath?.luc||0;
  }else if(cached.pvpDeath&&!actor.dead&&actor.epoch>cached.deathEpoch){
    delete cached.pvpDeath;delete cached.deathEpoch;cached.chet=0;cached.chetLuc=0;cached.hp=cached.hpMax;
  }
}
export function tkActorAlive(sock){
  const a=sock?.tkActor;
  return !!a&&a.dead===false&&!sock.closed&&sock.zone===380&&sock.roomZone===380
    &&a.uid===sock.uid&&a.o===sock.o&&a.cid===sock.characterId&&a.z===380
    &&Number.isSafeInteger(a.cid)&&a.cid>0&&Number.isSafeInteger(a.ver)&&a.ver>=0
    &&Number.isSafeInteger(a.epoch)&&a.epoch>=0;
}
export function tkPacketAllowed(sock,message){
  return tkActorAlive(sock)&&message?.frame?.cid===sock.tkActor.cid&&message.frame.epoch===sock.tkActor.epoch;
}
// An absent ref cannot turn a legacy src skill into an ordinary attack.
export function tkSkillRef(message){
  const ref=message?.ref;
  return typeof ref==='string'&&/^(?:[1-9][0-9]{0,6})?$/.test(ref)
    &&(!Object.hasOwn(message,'src')||message.src===ref)?ref:null;
}
