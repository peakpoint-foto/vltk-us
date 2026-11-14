import QC from './quai-chung-config.json';
import EXTRA from './movement-terrain-extra.json';
import {validQcSpawn} from './quai-chung-spawn.js';

export function movementTerrain(zone){
  if(!Number.isSafeInteger(zone)||!Object.hasOwn(EXTRA.catalog,zone))return null;
  return QC.zones[zone]??EXTRA.zones[zone]??null;
}
// Server-owned destinations only. Match the client's nearestCell radius12
// correction; never relocate a far/unsupported point or use request coordinates.
export function movementLanding(zone,x,y){
  const profile=movementTerrain(zone);
  if(!profile||!Number.isFinite(x)||!Number.isFinite(y)||x<0||y<0)return null;
  x=Math.round(x);y=Math.round(y);
  if(validQcSpawn(profile,x,y))return {z:zone,x,y};
  const g=profile.walkable,cx=Math.floor(x/g.cw),cy=Math.floor(y/g.ch);
  let point=null,best=Infinity;
  for(let dy=-24;dy<=24;dy++)for(let dx=-12;dx<=12;dx++){
    const px=(cx+dx+.5)*g.cw,py=(cy+dy+.5)*g.ch,d=Math.hypot(dx*g.cw,dy*g.ch*2);
    if(d<best&&validQcSpawn(profile,px,py)){point={z:zone,x:px,y:py};best=d;}
  }
  return point;
}
