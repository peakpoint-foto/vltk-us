import VA from './vuot-ai.json';
import {activityKind} from './activity-exit.js';
import {movementEpoch} from './movement-epoch.js';
import {savedMovementPosition} from './movement-anchor.js';

const noRun=state=>state==null||typeof state==='object'&&!Array.isArray(state)&&(state.dang===undefined||state.dang===null);
export async function orphanRecoveryView(hero,cid){
  const position=savedMovementPosition(hero),activity=activityKind(position?.z),epoch=movementEpoch(hero);
  // Never reinterpret a malformed or another active record as an empty run.
  if(!activity||!Number.isSafeInteger(cid)||cid<=0||epoch===null||!noRun(hero.va)||!noRun(hero.vd))return null;
  const bytes=new TextEncoder().encode(JSON.stringify(['activity-orphan',cid,activity,position.z,epoch]));
  const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
  return {activity,run:'orphan:'+Array.from(digest,byte=>byte.toString(16).padStart(2,'0')).join('')};
}
export const orphanDestination=activity=>activity==='va'?{z:VA.ve.z,x:VA.ve.at[0],y:VA.ve.at[1]}:{z:37,x:5000,y:5000};
