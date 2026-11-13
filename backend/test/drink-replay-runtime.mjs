// Production HTTP/auth/D1 with a real workerd restart on the same local disk.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve,join,dirname,basename} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {DatabaseSync} from 'node:sqlite';
const modules=process.env.AUDIT_TOOL_MODULES||'C:/Users/Admin/AppData/Local/npm-cache/_npx/d77349f55c2be1c0/node_modules';
const require=createRequire(join(resolve(modules),'_drink_replay_audit.cjs'));
const {Miniflare,convertV4MiniflareOptions}=require('miniflare'),{build}=require('esbuild');
const root=fileURLToPath(new URL('../../',import.meta.url));
const bundle=await build({entryPoints:[join(root,'backend/src/index.js')],bundle:true,write:false,format:'esm',platform:'browser',target:'es2022'});
const temp=await mkdtemp(join(tmpdir(),'vltk-drink-replay-'));
const options={resourcePersistencePath:temp,workers:[{name:'drink-replay-audit',modules:true,script:bundle.outputFiles[0].text,compatibilityDate:'2026-01-01',d1Databases:{DB:'drink-replay-only'},durableObjects:{PHONG:{className:'Phong',useSQLite:true}},bindings:{SESSION_KEY:'isolated-drink-replay-secret'},serviceBindings:{ASSETS:()=>new Response('',{status:404})}}]};
const start=()=>new Miniflare(convertV4MiniflareOptions(options));let mf=start(),cookie='';
const call=async(path,body,expected=200)=>{const r=await mf.dispatchFetch('https://drink-runtime.test'+path,{method:'POST',headers:{'Content-Type':'application/json',Cookie:cookie},body:JSON.stringify(body)});assert.equal(r.status,expected,await r.clone().text());return {cookie:r.headers.get('set-cookie'),j:await r.json()};};
try{
  let db=await mf.getD1Database('DB');const schema=new DatabaseSync(':memory:');
  try{for(const path of ['backend/schema.sql','portal/migrations/0001_portal.sql'])schema.exec(readFileSync(join(root,path),'utf8'));
    for(const row of schema.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 0 WHEN 'index' THEN 1 ELSE 2 END").all())await db.prepare(row.sql).run();
  }finally{schema.close();}
  cookie=(await call('/api/dang-ky',{ten:'drinkruntime',mk:'local-password-123'})).cookie.split(';')[0];
  const hero={name:'RuntimeActor',lvl:30,exp:0,gold:1000,bag:[{u:1,k:'potion:1',n:20,dt:1}],equip:{},attr:{},skills:{},srv:{mau:{hp:1,mp:1,t:Date.now()}},viTri:{z:37,x:1,y:1}};
  await db.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').bind(JSON.stringify(hero)).run();
  const read=async()=>JSON.parse((await db.prepare('SELECT data FROM characters WHERE user_id=1 AND slot=0').first()).data);
  const opened=(await call('/api/drink-stream',{o:0})).j.drinks;
  const packet=[1,1,opened.stream,1,opened.cid],body={o:0,s:{z:37,x:1,y:1},uong:[packet]};
  await call('/api/nhip',body);assert.equal((await read()).bag[0].n,19);
  await mf.dispose();mf=start();db=await mf.getD1Database('DB');
  const replay=(await call('/api/nhip',body)).j;assert.equal((await read()).bag[0].n,19);assert.equal(replay.drinks.acks[opened.stream],1);
  console.log('PASS persisted drink cursor survives real workerd restart and exact replay cannot debit twice');
  const second=[1,1,opened.stream,2,opened.cid];
  await call('/api/do',{o:0,act:'xep',kho:'tui',uong:[packet,second]});await call('/api/nhip',{...body,uong:[packet,second]});
  assert.equal((await read()).bag[0].n,18);assert.equal((await read()).bag[0].dt,1);
  console.log('PASS post-restart cross-route replay skips old sequence and accepts one new intended drink');
  for(let i=0;i<9;i++)await call('/api/drink-stream',{o:0});
  assert.equal(Object.keys((await read()).srv.drinks.streams).length,8);assert.equal((await read()).srv.drinks.streams[opened.stream],undefined);
  await call('/api/nhip',{...body,uong:[[1,1,opened.stream,3,opened.cid]]});assert.equal((await read()).bag[0].n,18);
  const fresh=(await call('/api/drink-stream',{o:0,stream:opened.stream})).j.drinks;assert.notEqual(fresh.stream,opened.stream);
  console.log('PASS bounded server streams retire old nonce permanently and never register a client-supplied old nonce');
  const before=await read();await db.prepare("CREATE TRIGGER fail_stream BEFORE UPDATE OF data ON characters BEGIN SELECT RAISE(ABORT,'fixture stream aborted'); END").run();
  await call('/api/drink-stream',{o:0},500);assert.deepEqual(await read(),before);await db.prepare('DROP TRIGGER fail_stream').run();
  console.log('PASS failed stream admission does not publish a nonce or modify inventory/cursors');
  await db.prepare('DELETE FROM characters WHERE user_id=1').run();await db.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').bind(JSON.stringify(hero)).run();
  await call('/api/nhip',body,409);assert.equal((await read()).bag[0].n,20);
  await call('/api/nhip',{...body,uong:[[1,1]]},409);assert.equal((await read()).bag[0].n,20);
  console.log('PASS old character and unidentified legacy drink packets cannot spend replacement inventory');
  console.log('5 real local workerd/D1 drink replay checks passed');
}finally{
  await mf.dispose();const absolute=resolve(temp);
  if(dirname(absolute)!==resolve(tmpdir())||!basename(absolute).startsWith('vltk-drink-replay-'))throw Error('unsafe replay fixture cleanup');
  await rm(absolute,{recursive:true,force:true});
}
