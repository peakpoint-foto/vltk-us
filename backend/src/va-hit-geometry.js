import CATALOG from './va-combat-catalog.json';
import {movementTerrain} from './movement-terrain.js';
import {serverRoute} from './server-geometry.js';

const record=value=>value&&typeof value==='object'&&!Array.isArray(value);
const fail=()=>{throw Error('va-weapon: invalid equipped catalog entry');};
const attack=definition=>({kind:definition.kind,reach:definition.reach,projectile:definition.projectile?{...definition.projectile}:null});

// Only a trusted persisted hero may be passed here. Appearance/ranged fields,
// item-declared range, options and bag contents cannot select the attack profile.
export function basicVaAttack(hero){
  if(!record(hero)||(hero.equip!==undefined&&!record(hero.equip)))return fail();
  const item=hero.equip?.Weapon;
  if(item===undefined||item===null)return attack(CATALOG.bare);
  if(!record(item)||typeof item.k!=='string'||!Object.hasOwn(CATALOG.weapons,item.k)
    ||(item.ben!==undefined&&(!Number.isFinite(item.ben))))return fail();
  return attack(item.ben!==undefined&&item.ben<=0?CATALOG.bare:CATALOG.weapons[item.k]);
}

// from/to, reach and optional terrain must come from server admission, not the
// request. Reach is a center-distance budget; the caller supplies a trusted
// target body radius if that attack's native admission permits body overlap.
export function vaAttackGeometry(intent,terrain){
  const point=p=>Array.isArray(p)&&p.length===2&&p.every(n=>Number.isFinite(n)&&n>=0);
  if(![464,480].includes(intent?.zone)||!point(intent?.from)||!point(intent?.to)||!Number.isFinite(intent?.reach)||intent.reach<0)
    return {allowed:false,reason:'input',distance:null};
  const {zone,from,to,reach}=intent,distance=Math.hypot(to[0]-from[0],2*(to[1]-from[1]));
  const proof=serverRoute(terrain===undefined?movementTerrain(zone):terrain,from,to,reach,{directOnly:true,maxCells:512});
  return {allowed:proof.status==='reachable'&&proof.reason==='direct',reason:proof.reason,distance};
}
