// Production auth/HTTP/D1 with real workerd replacement on persisted local disk.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {join,resolve,dirname,basename} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {taoHeroMoi} from '../src/hero-moi.js';
import {movementLanding} from '../src/movement-terrain.js';
const root=fileURLToPath(new URL('../../',import.meta.url)),require=createRequire(join(resolve(process.env.AUDIT_TOOL_MODULES),'_ferry_replay.cjs'));
const {Miniflare}=require('miniflare'),{build}=require('esbuild'),D=JSON.parse(readFileSync(join(root,'backend/src/phong-lang-do.json'),'utf8'));
const {convertV4MiniflareOptions}=await import('./miniflare-runtime.mjs');
const bundle=await build({entryPoints:[join(root,'backend/src/index.js')],bundle:true,write:false,format:'esm',platform:'browser',target:'es2022'}),temporary=await mkdtemp(join(tmpdir(),'vltk-ferry-replay-'));
const options={cf:false,port:0,resourcePersistencePath:temporary,workers:[{name:'ferry-replay-native',modules:true,script:bundle.outputFiles[0].text,compatibilityDate:'2026-01-01',d1Databases:{DB:'ferry-replay-local'},durableObjects:{PHONG:{className:'Phong',useSQLite:true}},bindings:{REALM_COMPAT:'1',SESSION_KEY:'local-ferry-replay-fixture'},serviceBindings:{ASSETS:()=>new Response('',{status:404})}}]};
const start=()=>new Miniflare(convertV4MiniflareOptions(options));let mf=start(),db,cookie='';
const call=async(path,body,expected=200)=>{const r=await mf.dispatchFetch('https://ferry-replay.test'+path,{method:'POST',headers:{'Content-Type':'application/json',Cookie:cookie},body:JSON.stringify(body)});assert.equal(r.status,expected,await r.clone().text());return {cookie:r.headers.get('Set-Cookie'),j:await r.json()};};
const read=async()=>{const row=await db.prepare('SELECT id,data,ver FROM characters WHERE user_id=1 AND slot=0').first();return {...row,hero:JSON.parse(row.data)};};
const next=async(viec,stream,extra={})=>{
  const meta=(await call('/api/pld',{o:0,viec:'mo'})).j,row=await read(),h=row.hero;
  return {o:0,kind:'ferry',viec,...extra,trip:meta.trip,intent:{cid:row.id,stream,seq:(h.srv.travel?.streams?.[stream]?.seq??0)+1,from:h.viTri.z,epoch:h.srv.travelEpoch??0}};
};
try{
  db=await mf.getD1Database('DB');const schema=new DatabaseSync(':memory:');
  try{for(const path of ['backend/schema.sql','portal/migrations/0001_portal.sql'])schema.exec(readFileSync(join(root,path),'utf8'));for(const row of schema.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 0 WHEN 'index' THEN 1 ELSE 2 END").all())await db.prepare(row.sql).run();}finally{schema.close();}
  cookie=(await call('/api/dang-ky',{ten:'ferryrestart',mk:'local-ferry-restart'})).cookie.split(';')[0];
  const hero=taoHeroMoi(0,{name:'FerryRestart',sex:'m',series:0}).hero,p=movementLanding(D.nam,...D.ben.nam[0]);Object.assign(hero,{lvl:170,gold:10000,bag:[],viTri:p});hero.srv.vt={...p,t:Date.now(),credit:0};
  await db.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').bind(JSON.stringify(hero)).run();
  const opened=(await call('/api/drink-stream',{o:0})).j.drinks,boarding=await next('di',opened.stream,{ben:0});
  await call('/api/travel',boarding);const committed=await read();assert.equal(committed.hero.gold,8000);
  await mf.dispose();mf=start();db=await mf.getD1Database('DB');
  assert.equal((await call('/api/pld',boarding)).j.travel.replay,true);assert.deepEqual(await read(),committed);
  console.log('PASS native persisted ferry receipt survives real Worker restart and cross-endpoint replay');
  const tripA=committed.hero.pld.id,cancelA=await next('huy',opened.stream);await call('/api/travel',cancelA);
  const second=(await call('/api/drink-stream',{o:0})).j.drinks,boardingB=await next('di',second.stream,{ben:0});await call('/api/travel',boardingB);const b=await read();assert.notEqual(b.hero.pld.id,tripA);
  const old=(await call('/api/pld',cancelA)).j;assert.equal(old.di.z,b.hero.viTri.z);assert.deepEqual(await read(),b);
  const freshOld={...await next('huy',second.stream),trip:tripA};await call('/api/travel',freshOld,409);assert.deepEqual(await read(),b);
  console.log('PASS native old cancellation ACK reconciles current trip; fresh old-trip command cannot cancel B');
  const cancelB=await next('huy',second.stream),replies=await Promise.all([call('/api/pld',cancelB),call('/api/travel',cancelB)]),after=await read();
  assert.ok(replies.some(r=>r.j.travel.replay));assert.equal(after.hero.viTri.z,D.nam);assert.equal(after.hero.gold,6000);assert.equal(after.hero.srv.travelEpoch,b.hero.srv.travelEpoch+1);
  console.log('PASS native concurrent duplicate through direct and delegated endpoints has one transfer effect');
  const retry=await next('di',second.stream,{ben:0}),before=await read();await db.prepare("CREATE TRIGGER fail_ferry BEFORE UPDATE OF data ON characters BEGIN SELECT RAISE(ABORT,'ferry persisted rollback'); END").run();
  await call('/api/travel',retry,500);assert.deepEqual(await read(),before);await db.prepare('DROP TRIGGER fail_ferry').run();await call('/api/travel',retry);const c=await read();await call('/api/pld',retry);assert.deepEqual(await read(),c);assert.equal(c.hero.gold,4000);
  for(let i=0;i<9;i++)await call('/api/drink-stream',{o:0});const retired=await read();await call('/api/pld',retry,409);assert.deepEqual(await read(),retired);
  console.log('PASS native rollback/retry preserves one fare and retired stream cannot regain authority');
  await db.prepare('DELETE FROM characters WHERE user_id=1 AND slot=0').run();await db.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').bind(JSON.stringify(hero)).run();await call('/api/drink-stream',{o:0});const replacement=await read();
  await call('/api/travel',retry,409);assert.deepEqual(await read(),replacement);
  cookie=(await call('/api/dang-ky',{ten:'ferryother',mk:'local-ferry-other'})).cookie.split(';')[0];await db.prepare('INSERT INTO characters(user_id,slot,data) VALUES(2,0,?)').bind(JSON.stringify(hero)).run();await call('/api/drink-stream',{o:0});
  const other=await db.prepare('SELECT data,ver FROM characters WHERE user_id=2 AND slot=0').first();await call('/api/pld',retry,409);assert.deepEqual(await db.prepare('SELECT data,ver FROM characters WHERE user_id=2 AND slot=0').first(),other);assert.deepEqual(await read(),replacement);
  console.log('PASS native replacement CID and another authenticated account cannot spend or cancel the previous owner trip');
  console.log('BUNDLE '+createHash('sha256').update(bundle.outputFiles[0].contents).digest('hex'));
}finally{
  await mf.dispose();const absolute=resolve(temporary);
  if(dirname(absolute)!==resolve(tmpdir())||!basename(absolute).startsWith('vltk-ferry-replay-'))throw Error('unsafe ferry fixture cleanup');
  await rm(absolute,{recursive:true,force:true});
}
