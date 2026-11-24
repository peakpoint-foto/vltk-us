import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {join,resolve} from 'node:path';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
if(!process.env.AUDIT_TOOL_MODULES)throw Error('Set AUDIT_TOOL_MODULES');
const require=createRequire(join(resolve(process.env.AUDIT_TOOL_MODULES),'_ground.cjs'));
const {Miniflare}=require('miniflare'),{build}=require('esbuild'),root=fileURLToPath(new URL('../../',import.meta.url));
const {convertV4MiniflareOptions}=await import('./miniflare-runtime.mjs');
const bundle=await build({entryPoints:[join(root,'backend/test/ground-read-entry.mjs')],bundle:true,write:false,format:'esm',platform:'browser',target:'es2022'});
const mf=new Miniflare(convertV4MiniflareOptions({cf:false,port:0,workers:[{name:'ground-native',modules:true,script:bundle.outputFiles[0].text,compatibilityDate:'2026-01-01',compatibilityFlags:['enable_request_signal'],d1Databases:{DB:'ground-native-local'},durableObjects:{PHONG:{className:'TestPhong',useSQLite:true}}}]}));
const pulse=async(zone=319)=>{const res=await mf.dispatchFetch('https://ground.test/nhip',{method:'POST',body:JSON.stringify({zone})});assert.equal(res.status,200);return(await res.json()).dc.ds;};
try{
  const db=await mf.getD1Database('DB'),schema=new DatabaseSync(':memory:');
  try{schema.exec(readFileSync(join(root,'backend/schema.sql'),'utf8'));for(const row of schema.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 0 WHEN 'index' THEN 1 ELSE 2 END").all())await db.prepare(row.sql).run();}finally{schema.close();}
  const insert=(id,zone,expires)=>db.prepare('INSERT INTO ground_items(id,zone,item,expires) VALUES(?,?,?,?)').bind(id,zone,JSON.stringify({g:id}),expires).run();
  await insert('first',319,Date.now()+60000);await insert('expired',319,Date.now()-100);await insert('other-zone',320,Date.now()+60000);
  const first=await Promise.all(Array.from({length:100},()=>pulse()));
  assert.ok(first.every(items=>items.length===1&&items[0].g==='first'));
  const readCount=(await(await mf.dispatchFetch('https://ground.test/__reads')).json()).reads;
  assert.ok(readCount<100,'native waiting requests must coalesce; reads='+readCount);
  await insert('second',319,Date.now()+60000);assert.deepEqual((await pulse()).map(i=>i.g).sort(),['first','second']);
  await db.prepare("DELETE FROM ground_items WHERE id='first'").run();assert.deepEqual((await pulse()).map(i=>i.g),['second']);
  assert.deepEqual((await pulse(320)).map(i=>i.g),['other-zone']);
  await(await mf.dispatchFetch('https://ground.test/__fail?on=1')).arrayBuffer();
  const failed=await Promise.all(Array.from({length:16},()=>mf.dispatchFetch('https://ground.test/nhip',{method:'POST',body:'{"zone":319}'})));
  assert.ok(failed.every(r=>r.status===500));await Promise.all(failed.map(r=>r.arrayBuffer()));
  assert.ok((await(await mf.dispatchFetch('https://ground.test/__reads')).json()).failedReads>0,'failure must occur in cohort SELECT, not cleanup');
  await(await mf.dispatchFetch('https://ground.test/__fail?on=0')).arrayBuffer();
  await db.prepare('DELETE FROM ground_items').run();
  await insert('recovered',319,Date.now()+60000);assert.deepEqual((await pulse()).map(i=>i.g),['recovered']);
  console.log('PASS native 100 cold ground responses; queries='+readCount+'; committed insert/delete, expiry, zone isolation, failed16/retry');
  const endpoint=new URL('/deferred',await mf.ready);
  await Promise.all(Array.from({length:40},async()=>{
    const controller=new AbortController(),guard=setTimeout(()=>controller.abort(),10000);
    try{
      const res=await fetch(endpoint,{headers:{'Accept-Encoding':'identity'},signal:controller.signal});assert.equal(res.status,202);
      const reader=res.body.getReader();assert.equal((await reader.read()).done,false);controller.abort();await reader.closed.catch(error=>assert.equal(error.name,'AbortError'));
    }finally{clearTimeout(guard);}
  }));
  let events;const deadline=Date.now()+10000;
  do{events=await(await fetch(new URL('/events',endpoint))).json();if(events.cancelled===40)break;assert.ok(Date.now()<deadline,'native cancellation not observed: '+JSON.stringify(events));await new Promise(r=>setTimeout(r,10));}while(true);
  assert.equal(events.queued,40);assert.equal(events.completed,0);assert.equal(events.failed,0);
  await(await fetch(new URL('/release',endpoint))).arrayBuffer();
  do{events=await(await fetch(new URL('/events',endpoint))).json();if(events.completed===40)break;assert.ok(Date.now()<deadline,'cancelled caller lost ground acknowledgement: '+JSON.stringify(events));await new Promise(r=>setTimeout(r,10));}while(true);
  assert.equal(events.failed,0);
  console.log('PASS native 40 response-body cancellations retain ground read/ACK',JSON.stringify(events));
  console.log('GROUND component SHA256 '+createHash('sha256').update(bundle.outputFiles[0].contents).digest('hex'));
}finally{await mf.dispose();}
