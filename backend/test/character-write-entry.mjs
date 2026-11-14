// Test-only entry for the production character-write helper. Never deploy.
import {queueCharacterWrite} from '../src/character-write-batch.js';
import {XungDot} from '../src/nguyentu.js';
export default {async fetch(request,env,context){
  const body=await request.json(),uid=body.uid;
  const row=await env.DB.prepare('SELECT id,data,ver FROM characters WHERE user_id=? AND slot=0').bind(uid).first();
  if(!row)return Response.json({uid,error:'missing'},{status:404});
  if(body.expectedVersion!==undefined)row.ver=body.expectedVersion;
  try{
    await queueCharacterWrite(env.DB,uid,0,JSON.stringify({name:'NativeCharacter'+uid,value:body.value}),row,context);
    return Response.json({uid,ok:true});
  }catch(error){return Response.json({uid,error:error instanceof XungDot?'conflict':error?.message==='character-write-batch-timeout'?'timeout':'storage'},{status:error instanceof XungDot?409:503});}
}};
