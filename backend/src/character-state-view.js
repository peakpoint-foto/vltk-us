import {drinkSnapshot} from './drink-stream.js';
import {tinhChiso} from './chiso.js';
import {knownDead,deathToken} from './revive-state.js';
import {activityView} from './activity-exit.js';
import {orphanRecoveryView} from './activity-orphan.js';
import {savedMovementPosition} from './movement-anchor.js';

export async function characterStateView(hero,row){
  const stats=tinhChiso(hero),m=hero.srv?.mau,value=(n,max)=>n!=null&&Number.isFinite(Number(n))?Math.max(0,Math.min(max,Number(n))):max;
  const health={hp:knownDead(hero)?0:value(m?.hp,stats.hpMax),hpMax:stats.hpMax,mp:value(m?.mp,stats.mpMax),mpMax:stats.mpMax};
  return {nv:hero,drinks:drinkSnapshot(hero,row.id),character:{cid:row.id,ver:row.ver,epoch:hero.srv?.travelEpoch??0},health,death:{dead:knownDead(hero),id:await deathToken(hero,row.id)},activity:await activityView(hero,row.id,savedMovementPosition(hero)),recover:await orphanRecoveryView(hero,row.id)};
}
