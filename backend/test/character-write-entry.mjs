// Test-only entry for the production character-write helper. Never deploy.
import {queueCharacterWrite} from '../src/character-write-batch.js';
import {XungDot} from '../src/nguyentu.js';
let releaseDeferred=false;
const wrappers=new WeakMap(),events={cancelled:0,queued:0,bodyCancels:0,signalAborts:0};
function deferredDb(db){
  let wrapper=wrappers.get(db);if(wrapper)return wrapper;
  wrapper={prepare:sql=>db.prepare(sql),async batch(statements){while(!releaseDeferred)await new Promise(resolve=>setTimeout(resolve,10));return db.batch(statements);}};
  wrappers.set(db,wrapper);return wrapper;
}
export default {async fetch(request,env,context){
  const path=new URL(request.url).pathname;
  if(path==='/events')return Response.json(events);
  if(path==='/release'){releaseDeferred=true;return Response.json({ok:true});}
  const body=await request.json(),uid=body.uid;
  const row=await env.DB.prepare('SELECT id,data,ver FROM characters WHERE user_id=? AND slot=0').bind(uid).first();
  if(!row)return Response.json({uid,error:'missing'},{status:404});
  if(body.expectedVersion!==undefined)row.ver=body.expectedVersion;
  try{
    const pending=queueCharacterWrite(body.defer?deferredDb(env.DB):env.DB,uid,0,JSON.stringify({name:'NativeCharacter'+uid,value:body.value}),row,context);
    if(body.defer){
      events.queued++;void pending.catch(()=>{});
      let pulse,cancelled=false;
      const cancelOwner=()=>{if(!cancelled){cancelled=true;events.cancelled++;}clearTimeout(pulse);};
      const stream=new ReadableStream({start(controller){const tick=()=>{if(cancelled)return;controller.enqueue(new TextEncoder().encode('queued\n'));pulse=setTimeout(tick,100);};tick();},cancel(){events.bodyCancels++;cancelOwner();}});
      request.signal.addEventListener('abort',()=>{events.signalAborts++;cancelOwner();},{once:true});
      return new Response(stream,{status:202,headers:{'X-Fixture-Uid':String(uid),'Content-Type':'text/plain','Cache-Control':'no-transform'}});
    }
    await pending;
    return Response.json({uid,ok:true});
  }catch(error){return Response.json({uid,error:error instanceof XungDot?'conflict':error?.message==='character-write-batch-timeout'?'timeout':'storage'},{status:error instanceof XungDot?409:503});}
}};
