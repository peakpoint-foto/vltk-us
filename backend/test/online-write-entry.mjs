// Test-only native component entry. Never deploy this entry.
import {ghiOnline} from '../src/solieu.js';
import {instrumentDb,takeProfile} from './profile-db.mjs';
export default {async fetch(request,env,context){
  if(new URL(request.url).pathname==='/profile')return Response.json(takeProfile('online-native'));
  const {uid,zone}=await request.json();
  await ghiOnline({DB:instrumentDb(env.DB,'online-native')},{uid,ten:'OnlineNative'+uid,zone,slot:0},context);
  return Response.json({ok:true,uid});
}};
