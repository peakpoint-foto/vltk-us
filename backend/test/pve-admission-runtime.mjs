// Admission preview only; production Worker/auth/D1, real restart, no live service or combat claim.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve,join,dirname,basename} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {DatabaseSync} from 'node:sqlite';
import {compilePveNavigation} from '../src/pve-navigation.js';
import CATALOG from '../src/pve-catalog.json';
import {mauQuai} from '../src/mobhp.js';
const modules=process.env.AUDIT_TOOL_MODULES||'C:/Users/Admin/AppData/Local/npm-cache/_npx/d77349f55c2be1c0/node_modules';
const require=createRequire(join(resolve(modules),'_pve_admission_audit.cjs'));
const {Miniflare,convertV4MiniflareOptions}=require('miniflare'),{build}=require('esbuild');
const root=fileURLToPath(new URL('../../',import.meta.url));
const bundle=await build({entryPoints:[join(root,'backend/src/index.js')],bundle:true,write:false,format:'esm',platform:'browser',target:'es2022'});
const temp=await mkdtemp(join(tmpdir(),'vltk-pve-admission-'));let enabled=true;
const start=()=>new Miniflare(convertV4MiniflareOptions({resourcePersistencePath:temp,workers:[{name:'pve-admission-audit',modules:true,script:bundle.outputFiles[0].text,compatibilityDate:'2026-01-01',d1Databases:{DB:'isolated-pve-admission-only'},durableObjects:{PHONG:{className:'Phong',useSQLite:true}},bindings:{SESSION_KEY:'isolated-pve-admission-fixture',...(enabled?{PVE_ACTOR_PREVIEW:'1'}:{})},serviceBindings:{ASSETS:()=>new Response('',{status:404})}}]}));
let mf=start(),cookie='',passed=0;
const pass=name=>{passed++;console.log('PASS '+name);};
const call=async(path,body,status=200,method='POST')=>{const r=await mf.dispatchFetch('https://pve-admission-audit.test'+path,{method,headers:{'Content-Type':'application/json',Cookie:cookie},body:JSON.stringify(body)});assert.equal(r.status,status,await r.clone().text());return {cookie:r.headers.get('set-cookie'),j:await r.json()};};
try{
  let db=await mf.getD1Database('DB');const schema=new DatabaseSync(':memory:');
  try{for(const path of ['backend/schema.sql','portal/migrations/0001_portal.sql'])schema.exec(readFileSync(join(root,path),'utf8'));for(const row of schema.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 0 WHEN 'index' THEN 1 ELSE 2 END").all())await db.prepare(row.sql).run();}finally{schema.close();}
  await call('/api/pve-world',{o:0,cid:1,zone:19},401);pass('preview route requires production session authentication');
  cookie=(await call('/api/dang-ky',{ten:'pvefixture',mk:'local-pve-fixture-123'})).cookie.split(';')[0];
  const nav=compilePveNavigation(CATALOG.zones['19'].navigation),[x,y]=nav.center(nav.cells[1000]);
  const base={name:'PVERuntime',lvl:30,exp:42,gold:1234,bag:[{u:1,k:'ms:71',n:2,x:0,y:0}],skills:{},equip:{},attr:{},viTri:{z:19,x,y}};
  await db.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').bind(JSON.stringify(base)).run();
  const read=async()=>JSON.parse((await db.prepare('SELECT data FROM characters WHERE user_id=1 AND slot=0').first()).data);
  const cid=(await db.prepare('SELECT id FROM characters WHERE user_id=1 AND slot=0').first()).id,body={o:0,cid,zone:19};
  await db.prepare("CREATE TRIGGER fail_pve BEFORE UPDATE OF data ON characters BEGIN SELECT RAISE(ABORT,'fixture actor admission aborted'); END").run();
  try{const failed=await call('/api/pve-world',body,500);assert.equal(failed.j.pve,undefined);assert.deepEqual(await read(),base);}finally{await db.prepare('DROP TRIGGER fail_pve').run();}
  pass('aborted D1 admission publishes no actor snapshot and preserves all assets');
  await db.prepare("CREATE TRIGGER fail_visit_insert BEFORE INSERT ON pve_visits BEGIN SELECT RAISE(ABORT,'fixture visit registration aborted'); END").run();
  try{await call('/api/pve-world',body,500);assert.deepEqual(await read(),base);assert.equal((await db.prepare('SELECT count(*) n FROM pve_visits').first()).n,0);}finally{await db.prepare('DROP TRIGGER fail_visit_insert').run();}
  pass('failed visit registration rolls back preceding character actor snapshot');
  const admissions=await Promise.all([call('/api/pve-world',body),call('/api/pve-world',body)]),first=admissions[0].j.pve;assert.deepEqual(first,admissions[1].j.pve);assert.equal(first.actors.length,16);assert.equal(new Set(first.actors.map(a=>a.id)).size,16);
  for(const a of first.actors){assert.ok(nav.spawnable(a.x,a.y));assert.equal(a.hpMax,mauQuai(a.tpl,a.series,a.level));assert.equal(a.hp,a.hpMax);}
  let hero=await read();assert.deepEqual({...hero,srv:undefined},{...base,srv:undefined});pass('competing HTTP admissions converge to one canonical native-HP roster without rewards');
  hero.srv.pve.actors[0].hp-=1;await db.prepare('UPDATE characters SET data=? WHERE user_id=1 AND slot=0').bind(JSON.stringify(hero)).run();const progressed=await read();
  await mf.dispose();mf=start();db=await mf.getD1Database('DB');const resumed=(await call('/api/pve-world',body)).j.pve;assert.equal(resumed.epoch,first.epoch);assert.equal(resumed.actors[0].hp,progressed.srv.pve.actors[0].hp);assert.deepEqual(await read(),progressed);pass('same disk survives real workerd restart without HP healing or actor reissue');
  const forged=structuredClone(progressed);forged.srv.pve.epoch=crypto.randomUUID();forged.srv.pve.actors[0].hp=0;forged.srv.pve.visit=123;
  await call('/api/nv/0',{hero:forged},200,'PUT');assert.deepEqual((await read()).srv.pve,progressed.srv.pve);const erased=await read();delete erased.srv;await call('/api/nv/0',{hero:erased},200,'PUT');assert.deepEqual((await read()).srv.pve,progressed.srv.pve);pass('authenticated character save cannot forge or erase protected actor state');
  for(const packet of [{...body,actors:[]},{...body,k:[[19,11,1,0,0,x,y]]}])await call('/api/pve-world',packet,400);assert.deepEqual((await read()).srv.pve,progressed.srv.pve);pass('client actor/death declarations cannot enter the admission contract');
  const beforeDisabled=await read();enabled=false;await mf.dispose();mf=start();db=await mf.getD1Database('DB');await call('/api/pve-world',body,404);assert.deepEqual(await read(),beforeDisabled);pass('preview is unavailable without explicit binding and cannot mutate persisted state');
  enabled=true;await mf.dispose();mf=start();db=await mf.getD1Database('DB');assert.deepEqual((await call('/api/pve-world',body)).j.pve,resumed);pass('reenabling preview resumes the same committed world rather than resetting it');
  await call('/api/nhip',{o:0,s:{z:319,x:100,y:100}});await call('/api/nhip',{o:0,s:{z:19,x,y}});assert.equal((await db.prepare('SELECT revision FROM pve_visits WHERE character_id=?').bind(cid).first()).revision,2);
  const beforeRotation=await read();await db.prepare("CREATE TRIGGER fail_visit_update BEFORE UPDATE ON pve_visits BEGIN SELECT RAISE(ABORT,'fixture visit rotation aborted'); END").run();
  try{await call('/api/pve-world',body,500);assert.deepEqual(await read(),beforeRotation);}finally{await db.prepare('DROP TRIGGER fail_visit_update').run();}
  const rotated=(await call('/api/pve-world',body)).j.pve;assert.notEqual(rotated.epoch,resumed.epoch);assert.equal(rotated.visit,2);pass('legacy pulse map changes rotate world on reentry; failed visit CAS preserves the old snapshot');
  const savedTypes=[];
  for(const z of ['319','19',19]){const candidate=await read();candidate.viTri={...candidate.viTri,z,x:String(x),y:String(y),facing:'preserved'};await call('/api/nv/0',{hero:candidate},200,'PUT');const stored=await read();savedTypes.push([typeof stored.viTri.z,typeof stored.viTri.x,typeof stored.viTri.y]);assert.equal(stored.viTri.facing,'preserved');}
  const aliasReentry=(await call('/api/pve-world',body)).j.pve;assert.notEqual(aliasReentry.epoch,rotated.epoch);assert.equal(aliasReentry.visit,4);assert.ok(savedTypes.every(types=>types.every(type=>type==='number')));pass('accepted HTTP PUT numeric aliases record actual map reentry and keep extra position fields');
  await db.prepare('DELETE FROM characters WHERE user_id=1').run();assert.equal((await db.prepare('SELECT count(*) n FROM pve_visits WHERE character_id=?').bind(cid).first()).n,0);const replacement={...base,name:'Replacement',gold:777};await db.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').bind(JSON.stringify(replacement)).run();await call('/api/pve-world',body,409);assert.deepEqual(await read(),replacement);pass('stale CID request cannot create actors on replacement character; old visit row cascades');
  console.log(`${passed} PvE admission workerd/D1 checks passed; no combat/reward authority claim`);
}finally{
  await mf.dispose();const absolute=resolve(temp);
  if(dirname(absolute)!==resolve(tmpdir())||!basename(absolute).startsWith('vltk-pve-admission-'))throw new Error('Unsafe PvE fixture cleanup');
  await rm(absolute,{recursive:true,force:true});
}
