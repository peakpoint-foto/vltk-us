import MONSTERS from '../../assets/data/monsters.json';
import VA from '../../assets/data/vuot-ai.json';
import {movementTerrain} from './movement-terrain.js';
import {serverRoute} from './server-geometry.js';
import {validQcSpawn} from './quai-chung-spawn.js';

const distance=(a,b)=>Math.hypot(b[0]-a[0],2*(b[1]-a[1]));
const walkable=(profile,x,y)=>Number.isFinite(x)&&Number.isFinite(y)&&validQcSpawn(profile,Math.floor(x),Math.floor(y));
export const VA_MOTION=Object.freeze({maxStepMs:500,scale:.75,engineHz:18,stopPadding:14});

// Pure server simulation. Actor position/alive and optional terrain must come
// from trusted server state, never from attack packets. No rewards or hits here.
export function advanceVaMotion(saved,actor,now,profile){
  const band=VA.cap.find(b=>b.cap===saved?.cap);
  if(!band||!Array.isArray(saved.targets)||saved.targets.length>64||!Number.isSafeInteger(now)||now<0)throw Error('pve-motion-state');
  if(!actor||actor.z!==band.bai||![actor.x,actor.y].every(Number.isFinite)||actor.x<0||actor.y<0||typeof actor.alive!=='boolean')throw Error('pve-motion-position');
  profile=profile??movementTerrain(band.bai);
  if(profile.bounds&&(actor.x>=profile.bounds.width||actor.y>=profile.bounds.height))throw Error('pve-motion-position');
  const state=structuredClone(saved),previous=state.motionAt??state.waveReadyAt;
  if(state.phase!=='running'||now<state.waveReadyAt||now>=state.deadline||now<=previous)return state;
  const elapsed=Math.min(VA_MOTION.maxStepMs,now-Math.max(previous,state.waveReadyAt));
  state.motionAt=now;
  if(!actor.alive||!walkable(profile,actor.x,actor.y))return state;
  const goal=[actor.x,actor.y],bounds=profile.bounds;
  for(const target of state.targets){
    const native=MONSTERS.mons[String(target.tpl)];
    if(target.hp<=0||!native||!walkable(profile,target.x,target.y)||state.combat?.version===3&&target.combatEffects?.stunUntil>now)continue;
    const from=[target.x,target.y],range=distance(from,goal);
    const vision=(native.vis||400)*VA_MOTION.scale;
    if(!target.aggro&&target.hp>=target.maxHp&&range>vision)continue;
    target.aggro=true;
    const stop=(MONSTERS.reach[String(target.tpl)]||75)*VA_MOTION.scale+VA_MOTION.stopPadding;
    const route=serverRoute(profile,from,goal,Math.hypot(bounds.width,2*bounds.height),{maxNodes:512,maxCells:8192,maxPushes:2048});
    if(route.status!=='reachable')continue;
    const slow=state.combat?.version===3&&target.combatEffects?.slowUntil>now ? .5 : 1;
    let remaining=(native.run||7)*VA_MOTION.engineHz*VA_MOTION.scale*elapsed/1000*slow;
    let point=from;
    for(let i=1;i<route.points.length;i++){
      const next=route.points[i];
      const length=distance(point,next);if(length===0)continue;
      // Only the final, unobstructed segment can end at attack range. Subtracting
      // range from total path length would strand a mob behind a wall corner.
      const available=i===route.points.length-1?Math.max(0,length-stop):length;
      const fraction=Math.min(available,remaining)/length;
      point=[point[0]+(next[0]-point[0])*fraction,point[1]+(next[1]-point[1])*fraction];
      remaining-=length*fraction;if(remaining<=0||fraction<1)break;
    }
    if(walkable(profile,...point)){target.x=point[0];target.y=point[1];}
  }
  return state;
}
