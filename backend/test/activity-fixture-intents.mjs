// Test callers obtain opaque run/death identity from the production read model.
// Seed registration before taking rollback baselines; retries keep one packet.
import {issueDrinkStream,drinkState} from '../src/drink-stream.js';
import {activityView} from '../src/activity-exit.js';
import {savedMovementPosition} from '../src/movement-anchor.js';
import {deathToken} from '../src/revive-state.js';
const previous=new WeakMap();
export async function registerActivityFixture(DB,uid,slot=0){
  const row=await DB.prepare('SELECT id,data FROM characters WHERE user_id=? AND slot=?').bind(uid,slot).first();
  if(!row)throw Error('missing fixture character');
  const hero=JSON.parse(row.data);issueDrinkStream(hero,row.id);
  await DB.prepare('UPDATE characters SET data=?,ver=ver+1 WHERE user_id=? AND slot=?').bind(JSON.stringify(hero),uid,slot).run();
  return JSON.parse(JSON.stringify(hero));
}
export async function activityFixtureIntent(DB,uid,body,activity){
  if(body.intent||!['vao','ra','roi','chet'].includes(body.viec))return body;
  const slot=body.o??0,row=await DB.prepare('SELECT id,data FROM characters WHERE user_id=? AND slot=?').bind(uid,slot).first();
  if(!row)return body;
  const hero=JSON.parse(row.data),position=savedMovementPosition(hero),view=await activityView(hero,row.id,position),key=uid+':'+slot+':'+activity;
  if(body.viec==='vao'){
    const state=drinkState(hero,row.id),stream=state&&Object.keys(state.streams)[0];
    if(!stream||!position)throw Error('fixture entry needs registered stream and source');
    return {...body,kind:'activity-enter',activity,intent:{cid:row.id,stream,seq:(hero.srv.travel?.streams?.[stream]?.seq??0)+1,from:position.z,epoch:hero.srv?.travelEpoch??0}};
  }
  if(!previous.has(DB))previous.set(DB,new Map());const cache=previous.get(DB);
  if(!view||view.kind!==activity)return {...(cache.get(key)||{}),...body};
  const state=drinkState(hero,row.id),stream=state&&Object.keys(state.streams)[0];
  if(!stream)throw Error('fixture activity stream not registered');
  const packet={...body,kind:body.viec==='chet'?'revive':'activity-exit',activity,run:view.run,...(body.viec==='chet'?{death:await deathToken(hero,row.id)}:{}),intent:{cid:row.id,stream,seq:(hero.srv.travel?.streams?.[stream]?.seq??0)+1,from:position.z,epoch:hero.srv?.travelEpoch??0}};
  cache.set(key,packet);return packet;
}
