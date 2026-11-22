import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const require=createRequire(join(resolve(process.env.AUDIT_TOOL_MODULES),'_audit.cjs'));
const {Miniflare}=require('miniflare'),{build}=require('esbuild');
const {convertV4MiniflareOptions}=await import('./miniflare-runtime.mjs');
const root=fileURLToPath(new URL('../../',import.meta.url));
const bundle=await build({entryPoints:[join(root,'backend/test/character-write-cancel-entry.mjs')],bundle:true,write:false,format:'esm',platform:'browser'});
async function scenario(mode){
let releaseReady,releaseBatch,readyCount=0,seenBatch;
const readyGate=new Promise(resolve=>releaseReady=resolve),batchGate=new Promise(resolve=>releaseBatch=resolve);
const batchSeen=new Promise(resolve=>seenBatch=resolve);
let groupedIds;
const options={cf:false,port:0,workers:[{name:'cancel-write',modules:true,script:bundle.outputFiles[0].text,
  compatibilityDate:'2026-01-01',d1Databases:{DB:'cancel-local'},serviceBindings:{GATE:async request=>{
    const path=new URL(request.url).pathname;
    if(path.startsWith('/ready/')){
      readyCount++;if(readyCount===2)releaseReady();await readyGate;
    }else{
      groupedIds=await request.json();seenBatch();await batchGate;
    }
    return new Response('released');
  }} }]};
const mf=new Miniflare(convertV4MiniflareOptions?convertV4MiniflareOptions(options):options);
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
try{
  const db=await mf.getD1Database('DB');
  await db.prepare('CREATE TABLE characters(id INTEGER PRIMARY KEY,user_id INTEGER,slot INTEGER,ver INTEGER,data TEXT,sua_luc TEXT)').run();
  for(const id of [1,2])await db.prepare('INSERT INTO characters VALUES(?,?,0,0,?,NULL)').bind(id,id,JSON.stringify({name:'CancelHero'+id})).run();
  const url=await mf.ready;
  const controllers=new Map([1,2].map(id=>[id,new AbortController()]));
  const requests=new Map([1,2].map(id=>[id,fetch(new URL('/?id='+id,url),{signal:controllers.get(id).signal}).catch(error=>error)]));
  let timeout;
  try{await Promise.race([batchSeen,new Promise((resolve,reject)=>{timeout=setTimeout(()=>reject(Error('batch gate timeout')),10000);})]);}
  finally{clearTimeout(timeout);}
  assert.equal(groupedIds.length,2,'test requires both requests in the same batch');
  const cancelled=mode==='all'?groupedIds:mode==='first'?[groupedIds[0]]:mode==='second'?[groupedIds[1]]:[];
  for(const id of cancelled)controllers.get(id).abort();
  await wait(100);
  if(mode==='stale')await db.prepare('UPDATE characters SET ver=1,data=? WHERE user_id=?').bind(JSON.stringify({external:true}),groupedIds[0]).run();
  if(mode==='sql-error')await db.prepare("CREATE TRIGGER fail_one BEFORE UPDATE ON characters WHEN OLD.user_id=1 BEGIN SELECT RAISE(ABORT,'fixture failure'); END").run();
  releaseBatch();
  for(const id of groupedIds){
    const response=await requests.get(id);
    if(cancelled.includes(id))assert.ok(response instanceof Error);
    else{
      assert.ok(response instanceof Response);
      const expected=mode==='sql-error'||(mode==='stale'&&id===groupedIds[0])?500:200;
      assert.equal(response.status,expected,await response.clone().text());
    }
  }
  const deadline=performance.now()+10000;
  while(true){
    const rows=(await db.prepare('SELECT user_id,data,ver FROM characters ORDER BY id').all()).results;
    const complete=rows.every(row=>{
      if(mode==='sql-error')return JSON.parse(row.data).saved===undefined&&row.ver===0;
      if(mode==='stale'&&row.user_id===groupedIds[0])return JSON.parse(row.data).external===true&&row.ver===1;
      return JSON.parse(row.data).saved===42&&row.ver===1;
    });
    if(complete)break;
    assert.ok(performance.now()<deadline,'accepted writes did not commit after cancellation');
    await wait(50);
  }
  console.log('PASS native grouped write lifecycle',JSON.stringify({mode,groupedIds,cancelled}));
}finally{releaseReady();releaseBatch();await mf.dispose();}
}
for(const mode of ['first','second','all','stale','sql-error'])await scenario(mode);
