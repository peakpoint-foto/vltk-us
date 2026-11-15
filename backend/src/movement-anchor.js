import ENTRY from './movement-entry.json';
import {GH} from './gioihan.js';
import {hopLeZone,ZONE_RIENG} from './zone.js';
import {movementTerrain,movementLanding} from './movement-terrain.js';
import {validQcSpawn} from './quai-chung-spawn.js';
import {advanceMovementEpoch} from './movement-epoch.js';
import {activityZone} from './activity-exit.js';
const privateAnchor=z=>ZONE_RIENG.has(z)||activityZone(z);
const point=p=>p&&typeof p==='object'&&!Array.isArray(p)&&Number.isSafeInteger(p.z)&&p.z>0&&p.z<100000&&hopLeZone(p.z)&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.y>=0;
// A finite saved D1 point is an anchor even if legacy terrain needs repair.
// It grants no authority to change zone; that separate gate remains open.
export function savedMovementPosition(hero){
  if(point(hero?.viTri))return hero.viTri;
  const clock=hero?.srv?.vt;if(!point(clock))return null;
  if(hero?.viTri?.z!=null&&Number(hero.viTri.z)!==clock.z)return null;
  return clock;
}
export function previousMovementAnchor(hero,now=Date.now()){
  const saved=savedMovementPosition(hero);if(!saved)return null;
  const previous=hero.srv?.vt;
  if(previous?.z===saved.z&&previous.x===saved.x&&previous.y===saved.y&&Number.isSafeInteger(previous.t)&&previous.t>=0)
    return {...previous,credit:Number.isFinite(previous.credit)?Math.max(0,Math.min(GH.diChuyen.dungSai,previous.credit)):GH.diChuyen.dungSai};
  return {z:saved.z,x:saved.x,y:saved.y,t:now,credit:GH.diChuyen.dungSai};
}
export function initializeMovementAnchor(hero,now=Date.now()){
  if(!hero||typeof hero!=='object'||Array.isArray(hero)||!Number.isSafeInteger(now)||now<0)throw Error('movement-anchor-input');
  const saved=savedMovementPosition(hero);
  const declaredZone=Number(hero.viTri?.z??hero.srv?.vt?.z??0);
  if(privateAnchor(declaredZone)&&saved?.z!==declaredZone)return {ok:false,reason:'private-anchor'};
  let position=saved&&(!privateAnchor(saved.z)||validQcSpawn(movementTerrain(saved.z),saved.x,saved.y))&&movementLanding(saved.z,saved.x,saved.y);
  const zone=saved?.z??declaredZone;
  if(!position){if(privateAnchor(zone))return {ok:false,reason:'private-anchor'};position={...ENTRY.initial};}
  if(!validQcSpawn(movementTerrain(position.z),position.x,position.y))throw Error('movement-entry-terrain');
  const previous=hero.srv?.vt,unchanged=point(hero.viTri)&&hero.viTri.z===position.z&&hero.viTri.x===position.x&&hero.viTri.y===position.y
    &&previous?.z===position.z&&previous.x===position.x&&previous.y===position.y&&Number.isSafeInteger(previous.t)&&previous.t>=0
    &&Number.isFinite(previous.credit)&&previous.credit>=0&&previous.credit<=GH.diChuyen.dungSai;
  if(unchanged)return {ok:true,changed:false,position};
  advanceMovementEpoch(hero);
  if(!hero.srv||typeof hero.srv!=='object'||Array.isArray(hero.srv))hero.srv={};
  hero.viTri={...(hero.viTri&&typeof hero.viTri==='object'&&!Array.isArray(hero.viTri)?hero.viTri:{}),...position};
  hero.srv.vt={...position,t:now,credit:0};
  return {ok:true,changed:true,position};
}
