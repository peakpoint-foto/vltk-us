import {GH} from './gioihan.js';
import {tinhChiso} from './chiso.js';
import {serverTransfer} from './server-transfer.js';
import {movementEpoch} from './movement-epoch.js';
import {clearNpcLuck} from './npc-luck.js';
import {validDrinkStream} from './drink-stream.js';

export function knownDead(hero){
  const hp=hero?.srv?.mau?.hp;
  return !!hero?.srv?.chet||(hp!=null&&Number.isFinite(Number(hp))&&Number(hp)<=0);
}
export async function deathToken(hero,cid){
  const epoch=movementEpoch(hero);
  if(!Number.isSafeInteger(cid)||cid<=0||epoch===null||!knownDead(hero))return null;
  const marker=hero.srv?.chet;
  if(validDrinkStream(marker?.id))return marker.id;
  const bytes=new TextEncoder().encode(JSON.stringify([cid,marker??null,epoch]));
  const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
  return 'legacy:'+Array.from(digest,byte=>byte.toString(16).padStart(2,'0')).join('');
}
// Caller authorizes the destination and commits this cloned hero with its
// replay receipt. No request coordinates, requested HP, or client alive flag.
export function applyReviveState(hero,point,now=Date.now(),authoritativeStats=null){
  if(!knownDead(hero))throw Error('revive-not-dead');
  if(!Number.isSafeInteger(now)||now<0)throw Error('revive-clock');
  const stats=authoritativeStats??tinhChiso(hero),rule=GH.hoiSinh;
  if(!Number.isSafeInteger(stats.hpMax)||stats.hpMax<1||!Number.isSafeInteger(stats.mpMax)||stats.mpMax<0
    ||!Number.isFinite(rule?.hp)||rule.hp<=0||rule.hp>1||!Number.isFinite(rule.mp)||rule.mp<0||rule.mp>1)throw Error('revive-stats');
  const hp=Math.max(1,Math.round(stats.hpMax*rule.hp)),mp=Math.round(stats.mpMax*rule.mp);
  const di=serverTransfer(hero,point.z,point.x,point.y,now);
  hero.srv.mau={hp,mp,t:now};delete hero.srv.chet;clearNpcLuck(hero);
  return {di:{...di,hoiSinh:true},health:{hp,hpMax:stats.hpMax,mp,mpMax:stats.mpMax}};
}
