import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {join,resolve} from 'node:path';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
if(!process.env.AUDIT_TOOL_MODULES)throw Error('Set AUDIT_TOOL_MODULES');
const require=createRequire(join(resolve(process.env.AUDIT_TOOL_MODULES),'_character.cjs'));
const {Miniflare}=require('miniflare'),{build}=require('esbuild'),root=fileURLToPath(new URL('../../',import.meta.url));
const {convertV4MiniflareOptions}=await import('./miniflare-runtime.mjs');
const bundle=await build({entryPoints:[join(root,'backend/test/character-write-entry.mjs')],bundle:true,write:false,format:'esm',platform:'browser',target:'es2022'});
const mf=new Miniflare(convertV4MiniflareOptions({cf:false,port:0,workers:[{name:'character-native',modules:true,script:bundle.outputFiles[0].text,compatibilityDate:'2026-01-01',compatibilityFlags:['enable_request_signal'],d1Databases:{DB:'character-native-local'}}]}));
const call=async(uid,value,expectedVersion)=>{const res=await mf.dispatchFetch('https://character-native.test/write',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({uid,value,expectedVersion})});return {status:res.status,data:await res.json()};};
try{
  const db=await mf.getD1Database('DB'),schema=new DatabaseSync(':memory:');
  try{schema.exec(readFileSync(join(root,'backend/schema.sql'),'utf8'));for(const row of schema.prepare("SELECT sql FROM sqlite_master WHERE name IN ('users','characters','characters_ver') AND sql IS NOT NULL ORDER BY CASE type WHEN 'table' THEN 0 ELSE 1 END").all())await db.prepare(row.sql).run();}finally{schema.close();}
  for(let id=1;id<=56;id++){
    await db.prepare('INSERT INTO users(id,ten,muoi,bam) VALUES(?,?,?,?)').bind(id,'char'+id,'fixture','fixture').run();
    await db.prepare('INSERT INTO characters(user_id,slot,data) VALUES(?,0,?)').bind(id,JSON.stringify({name:'NativeCharacter'+id,value:0})).run();
  }
  const first=await Promise.all(Array.from({length:40},(_,i)=>call(i+1,i+1)));
  assert.ok(first.every((r,i)=>r.status===200&&r.data.uid===i+1),'native cold burst must acknowledge every caller: '+JSON.stringify(first.filter(r=>r.status!==200)));
  const rows=await db.prepare('SELECT user_id,data,ver FROM characters WHERE user_id<=40 ORDER BY user_id').all();assert.equal(rows.results.length,40);
  for(const row of rows.results){assert.equal(JSON.parse(row.data).value,row.user_id);assert.equal(row.ver,1);}
  console.log('PASS native 40 cold callers receive their own committed character acknowledgement');
  const mixed=await Promise.all([call(1,999,0),call(2,222,1)]);assert.equal(mixed[0].status,409);assert.equal(mixed[1].status,200);
  assert.equal(JSON.parse((await db.prepare('SELECT data FROM characters WHERE user_id=1').first()).data).value,1);
  assert.equal(JSON.parse((await db.prepare('SELECT data FROM characters WHERE user_id=2').first()).data).value,222);
  console.log('PASS native stale CAS rejects only its job while independent character succeeds');
  await db.prepare("CREATE TRIGGER char_fixture_fail BEFORE UPDATE OF data ON characters WHEN OLD.user_id>=41 BEGIN SELECT RAISE(ABORT,'character fixture unavailable'); END").run();
  const failed=await Promise.all(Array.from({length:16},(_,i)=>call(i+41,100)));assert.ok(failed.every(r=>r.status===503));
  assert.equal((await db.prepare('SELECT COUNT(*) n FROM characters WHERE user_id>=41 AND ver=0').first()).n,16);
  await db.prepare('DROP TRIGGER char_fixture_fail').run();
  const retry=await Promise.all(Array.from({length:16},(_,i)=>call(i+41,100)));assert.ok(retry.every(r=>r.status===200));
  assert.equal((await db.prepare('SELECT COUNT(*) n FROM characters WHERE user_id>=41 AND ver=1').first()).n,16);
  console.log('PASS native failed character batches remain rolled back and retry succeeds');
  // Keep the database gate closed until the response bodies have been cancelled.
  // All completion coordination is plain state in the test entry, not a shared
  // cross-request promise that could mask the helper's ownership behavior.
  const endpoint=new URL('/write',await mf.ready);
  const cancelled=await Promise.all(Array.from({length:40},async(_,i)=>{
    const uid=i+1,controller=new AbortController(),guard=setTimeout(()=>controller.abort(),10000);
    try{
      const res=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json','Accept-Encoding':'identity'},body:JSON.stringify({uid,value:444,defer:true}),signal:controller.signal});
      assert.equal(res.status,202);assert.equal(res.headers.get('X-Fixture-Uid'),String(uid));
      const reader=res.body.getReader();assert.equal((await reader.read()).done,false);controller.abort();await reader.closed.catch(error=>assert.equal(error.name,'AbortError'));
    }finally{clearTimeout(guard);}
  }));assert.equal(cancelled.length,40);
  const deadline=Date.now()+10000;
  let events;
  do{events=await (await fetch(new URL('/events',endpoint))).json();if(events.cancelled===40)break;assert.ok(Date.now()<deadline,'response cancellations did not reach the native worker: '+JSON.stringify(events));await new Promise(resolve=>setTimeout(resolve,10));}while(true);
  assert.equal(events.queued,40);assert.equal((await db.prepare("SELECT COUNT(*) n FROM characters WHERE json_extract(data,'$.value')=444").first()).n,0);
  await (await fetch(new URL('/release',endpoint))).arrayBuffer();
  while((await db.prepare("SELECT COUNT(*) n FROM characters WHERE json_extract(data,'$.value')=444").first()).n!==40){assert.ok(Date.now()<deadline,'cancelled owners lost their retained writes');await new Promise(resolve=>setTimeout(resolve,10));}
  console.log('PASS native 40 cancelled response bodies retain queued character writes until D1 commits',JSON.stringify(events));
  console.log('COMPONENT_BUNDLE',createHash('sha256').update(bundle.outputFiles[0].contents).digest('hex'));
}finally{await mf.dispose();}
