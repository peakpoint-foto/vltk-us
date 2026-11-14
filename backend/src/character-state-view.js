import {drinkSnapshot} from './drink-stream.js';
import {healthState} from './health-state.js';
import {knownDead,deathToken} from './revive-state.js';
import {activityView} from './activity-exit.js';
import {orphanRecoveryView} from './activity-orphan.js';
import {savedMovementPosition} from './movement-anchor.js';

export async function characterStateView(hero,row){
  const health=healthState(hero);
  return {nv:hero,drinks:drinkSnapshot(hero,row.id),character:{cid:row.id,ver:row.ver,epoch:hero.srv?.travelEpoch??0},health,death:{dead:knownDead(hero),id:await deathToken(hero,row.id)},activity:await activityView(hero,row.id,savedMovementPosition(hero)),recover:await orphanRecoveryView(hero,row.id)};
}
