import {tinhChiso} from './chiso.js';
import {knownDead} from './revive-state.js';
import {movementEpoch} from './movement-epoch.js';
import {validDrinkStream} from './drink-stream.js';

export function healthState(hero,stats=tinhChiso(hero)){
  const m=hero.srv?.mau,value=(n,max)=>n!=null&&Number.isFinite(Number(n))?Math.max(0,Math.min(max,Number(n))):max;
  const marker=hero.srv?.tkHealth;
  return {hp:knownDead(hero)?0:value(m?.hp,stats.hpMax),hpMax:stats.hpMax,mp:value(m?.mp,stats.mpMax),mpMax:stats.mpMax,
    ...(marker?.epoch===movementEpoch(hero)&&validDrinkStream(marker.stamp)?{stamp:marker.stamp}:{})};
}
export function tkHealthReportAllowed(hero,body){
  if(hero.viTri?.z!==380||!Object.hasOwn(hero.srv||{},'tkHealth'))return true;
  const marker=hero.srv.tkHealth;
  return marker?.epoch===movementEpoch(hero)&&validDrinkStream(marker.stamp)&&body.healthStamp===marker.stamp;
}
