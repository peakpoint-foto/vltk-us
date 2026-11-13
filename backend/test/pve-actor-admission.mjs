import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {chayCoThu} from '../src/nguyentu.js';
import {mauQuai} from '../src/mobhp.js';
import {GameMap} from '../../src/game/map.js';
import {nativeAssets,nativeNamespace} from './pve-fixtures.mjs';
import {qcEvent} from '../src/phong/qc-storage.js';
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));
DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'pve-fixture','fixture','fixture'),(2,'pve-peer','fixture','fixture')");
const env={DB,PVE_ACTOR_PREVIEW:'1',ASSETS:nativeAssets};
const meta=JSON.parse(readFileSync(new URL('./pve-map-fixtures.json',import.meta.url),'utf8'));
const nativeMap=z=>{const zone=meta.zones.find(x=>x.id===z),m=meta.maps[zone.map];return new GameMap(zone.map,m,meta.jmo[m.jmo],null);};
const center=nativeMap(19).center(nativeMap(19).cells[1000]);
const base=()=>({name:'PVEActor',lvl:30,exp:12,gold:321,bag:[{u:1,k:'ms:71',n:1,x:0,y:0}],skills:{},equip:{},attr:{},viTri:{z:19,x:center[0],y:center[1]}});
const seed=(hero=base())=>{DB.raw.exec('DELETE FROM characters');DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').run(JSON.stringify(hero));return cid();};
const read=(uid=1)=>JSON.parse(DB.raw.prepare('SELECT data FROM characters WHERE user_id=?').get(uid).data);
const cid=(uid=1)=>DB.raw.prepare('SELECT id FROM characters WHERE user_id=?').get(uid).id;
const save=(hero,uid=1)=>DB.raw.prepare('UPDATE characters SET data=? WHERE user_id=?').run(JSON.stringify(hero),uid);
const call=async(body={},testEnv=env,uid=1)=>{
  const {openPveWorld}=await import('../src/api/pve-world.js');
  return chayCoThu({env:testEnv,nd:{id:uid,ten:uid===1?'pve-fixture':'pve-peer'},request:new Request('https://fixture',{method:'POST',body:JSON.stringify({o:0,cid:cid(uid),zone:19,...body})})},openPveWorld);
};
let passed=0,failed=0;
const test=async(name,fn)=>{try{seed();env.PVE_WORLDS=nativeNamespace(env);await fn();passed++;console.log('PASS '+name);}catch(e){failed++;console.log('FAIL '+name+': '+e.stack);}};
const catalog=()=>JSON.parse(readFileSync(new URL('../src/pve-catalog.json',import.meta.url),'utf8'));
await test('navigation matches pre-change client grids and forbids diagonal wall corners',async()=>{
  const {compilePveNavigation}=await import('../src/pve-navigation.js');
  for(const[z,sha]of [[2,'abda74b50759fe09e8f8f1aff81d757dd7032098a5ba279b78ba77ea637e17d5'],[19,'b320bd21e07add6fa3c9b3a250d487d1887d491c4a21dfee6f0b08c17e3b6d12'],[319,'b3d73d74232dfefbc33cd271774729ae17c44ebe4b99b0daf098809c4cbbefca']]){
    const zone=meta.zones.find(x=>x.id===z),m=meta.maps[zone.map],nav=compilePveNavigation({...meta.jmo[m.jmo],w:m.w,h:m.h,giu:m.giu});assert.equal(createHash('sha256').update(nav.grid).digest('hex'),sha);assert.equal(nav.cells.length,nativeMap(z).cells.length);
  }
  assert.equal(compilePveNavigation({w:2,h:2,gw:2,gh:2,cw:1,ch:1,obs:'Bg=='}).cells.length,1);
});
await test('navigation rejects invalid geometry and never spawns in safe cells',async()=>{
  const {compilePveNavigation}=await import('../src/pve-navigation.js'),valid={w:2,h:2,gw:2,gh:2,cw:1,ch:1,obs:'AA=='};
  for(const bad of [null,{}, {...valid,obs:''},{...valid,gw:2_000_001},{...valid,cw:0},{...valid,ch:NaN},{...valid,obs:'!!!!'}, {w:9,h:1,gw:9,gh:1,cw:1,ch:1,obs:'AA=='}])assert.throws(()=>compilePveNavigation(bad));
  const nav=compilePveNavigation({...valid,an:'Dw=='});assert.equal(nav.cells.length,4);assert.equal(nav.spawnCells.length,0);
});
await test('API admits all828 native placements without changing owned assets',async()=>{
  const before=read(),r=await call();assert.equal(r.status,200);const {pve}=await r.json();assert.equal(pve.cid,cid());assert.equal(pve.world.actors.length,828);
  const src=JSON.parse(readFileSync(new URL('../../assets/data/pve-native/19.json',import.meta.url))),records=new Map(src.spawns.map(a=>[a.key,a]));
  for(const a of pve.world.actors){const original=records.get(a.spawn);assert.equal(a.x,original.native_x);assert.equal(a.y,original.native_y);assert.equal(a.level,25);assert.equal(a.series,original.series);assert.equal(a.hp,mauQuai(a.tpl,a.series,a.level));}
  assert.deepEqual({...read(),srv:undefined},{...before,srv:undefined});assert.equal(read().srv.pve.actors,undefined);assert.equal(read().srv.pve.world.actors,undefined);
});
await test('reconnect returns shared committed damage without character HP authority',async()=>{
  const first=(await(await call()).json()).pve,host=env.PVE_WORLDS.worlds.get('field-19').host;
  await qcEvent(host,()=>{const q=host.qc.get(19);q.mobs.get(first.world.actors[0].id).hp-=1;q.rev++;});const before=read(),one=(await(await call()).json()).pve,two=(await(await call()).json()).pve;
  assert.deepEqual(one,two);assert.equal(one.world.actors[0].hp,first.world.actors[0].hp-1);assert.deepEqual(read(),before);
});
await test('competing same-CID admissions converge to one membership and one world',async()=>{
  const responses=await Promise.all([call(),call()]);assert.ok(responses.every(r=>r.status===200));const [a,b]=await Promise.all(responses.map(r=>r.json()));assert.deepEqual(a,b);assert.equal(read().srv.pve.actors,undefined);
});
await test('two authenticated CIDs share actors and world epoch with separate membership',async()=>{
  DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(2,0,?)').run(JSON.stringify({...base(),name:'Peer'}));
  const a=(await(await call()).json()).pve,b=(await(await call({},env,2)).json()).pve;assert.notEqual(a.cid,b.cid);assert.notEqual(a.epoch,b.epoch);assert.deepEqual(a.world,b.world);assert.equal(read(2).srv.pve.world.epoch,a.world.epoch);
});
await test('leave and reenter rotates membership only and retains shared actor identity',async()=>{
  const first=(await(await call()).json()).pve;let hero=read();hero.viTri.z=319;save(hero);hero=read();hero.viTri.z=19;save(hero);const last=(await(await call()).json()).pve;assert.notEqual(last.epoch,first.epoch);assert.equal(last.visit,2);assert.deepEqual(last.world,first.world);
});
await test('forged facts, CID, map, slot and disabled or missing binding cannot mutate membership',async()=>{
  for(const[body,status]of [[{actors:[]},400],[{k:[[19,11,1,0,0,1,1]]},400],[{cid:cid()+1},409],[{zone:319},409],[{o:0.5},400],[{o:4294967296},400],[{cid:0},400]]){const before=read();assert.equal((await call(body)).status,status,JSON.stringify(body));assert.deepEqual(read(),before);}
  for(const[custom,status]of [[{...env,PVE_ACTOR_PREVIEW:undefined},404],[{...env,PVE_WORLDS:undefined},503]]){const before=read();assert.equal((await call({},custom)).status,status);assert.deepEqual(read(),before);}
});
await test('legacy private preview fails closed without contacting shared world or deleting state',async()=>{
  const hero=read();hero.srv={pve:{v:1,cid:cid(),actors:[{hp:12}]}};save(hero);DB.raw.prepare('INSERT INTO pve_visits VALUES(?,0)').run(cid());const before=read();assert.equal((await call()).status,409);assert.deepEqual(read(),before);assert.equal(env.PVE_WORLDS.worlds.size,0);
});
await test('malformed membership or changed world cannot silently create fresh actors',async()=>{
  for(const corrupt of [h=>h.srv.pve.actors=[],h=>h.srv.pve.world.epoch=crypto.randomUUID(),h=>h.srv.pve.world.hpSource='0'.repeat(64)]){
    seed();assert.equal((await call()).status,200);const hero=read();corrupt(hero);save(hero);const before=read();assert.equal((await call()).status,409);assert.deepEqual(read(),before);
  }
});
await test('raw zone aliases cannot reset admission',async()=>{
  const first=(await(await call()).json()).pve;for(const alias of ['19',[19]]){let hero=read();hero.viTri.z=alias;save(hero);const before=read();assert.equal((await call()).status,409);assert.deepEqual(read(),before);hero=read();hero.viTri.z=19;save(hero);}assert.deepEqual((await(await call()).json()).pve,first);
});
await test('accepted character saves canonicalize aliases and retain real reentry history',async()=>{
  const {hopNhat}=await import('../src/api/nv.js'),first=(await(await call()).json()).pve;
  for(const z of ['319','19',19]){const before=read();save(hopNhat({},'fixture',{...before,viTri:{...before.viTri,z,x:String(center[0]),y:String(center[1]),facing:'preserved'}},before));}
  const last=(await(await call()).json()).pve;assert.notEqual(last.epoch,first.epoch);assert.equal(last.visit,2);assert.deepEqual(last.world,first.world);assert.equal(typeof read().viTri.z,'number');assert.equal(read().viTri.facing,'preserved');
});
await test('missing or regressed visit history fails closed',async()=>{
  assert.equal((await call()).status,200);DB.raw.prepare('DELETE FROM pve_visits WHERE character_id=?').run(cid());let before=read();assert.equal((await call()).status,409);assert.deepEqual(read(),before);
  seed();assert.equal((await call()).status,200);const hero=read();hero.srv.pve.visit=1;save(hero);before=read();assert.equal((await call()).status,409);assert.deepEqual(read(),before);
});
await test('failed D1 batch leaves no membership or economy mutation',async()=>{
  const before=read(),batch=DB.batch;DB.batch=async()=>{throw Error('fixture admission write failed');};try{await assert.rejects(call(),/fixture admission write failed/);assert.deepEqual(read(),before);assert.equal(DB.raw.prepare('SELECT count(*) n FROM pve_visits').get().n,0);}finally{DB.batch=batch;}
});
await test('CID pinned across initial read rejects replacement character',async()=>{
  const prepare=DB.prepare;let replaced=false,replacement;DB.prepare=query=>{const st=prepare(query);if(query!=='SELECT id, data, ver FROM characters WHERE user_id = ? AND slot = ?')return st;return {...st,bind:(...args)=>{const bound=st.bind(...args);return {...bound,first:async()=>{const row=await bound.first();if(!replaced){replaced=true;replacement={...base(),gold:777};seed(replacement);}return row;}};}};};
  try{assert.equal((await call()).status,409);assert.ok(replaced);assert.deepEqual(read(),replacement);}finally{DB.prepare=prepare;}
});
await test('unchanged membership still rejects replacement during awaited world call',async()=>{
  assert.equal((await call()).status,200);const replacement={...base(),name:'Replacement',gold:888};env.PVE_WORLDS.onResponse=()=>{env.PVE_WORLDS.onResponse=null;seed(replacement);};assert.equal((await call()).status,409);assert.deepEqual(read(),replacement);
});
await test('concurrent asset update during unchanged admission retries without overwriting assets',async()=>{
  const first=(await(await call()).json()).pve;env.PVE_WORLDS.onResponse=()=>{env.PVE_WORLDS.onResponse=null;const hero=read();hero.gold=987;save(hero);};assert.deepEqual((await(await call()).json()).pve,first);assert.equal(read().gold,987);
});
await test('catalog excludes missing geometry and non-field contexts',()=>{
  const data=catalog();assert.ok(data.zones['19']);for(const z of [53,78,337,338,339,853])assert.ok(!data.zones[z]);assert.match(data.hash,/^[0-9a-f]{64}$/);assert.ok(data.skipped.length>0);
});
await test('declared, runtime and idempotent migration schemas have identical visit contracts',async()=>{
  const {PVE_VISITS_TABLE,PVE_VISITS_TRIGGER}=await import('../src/pve-schema.js');const legacy=new DatabaseSync(':memory:'),runtime=new DatabaseSync(':memory:'),migration=readFileSync(new URL('../staging-migrations/0012_pve_actor_visits.sql',import.meta.url),'utf8');
  try{for(const database of [legacy,runtime])database.exec('CREATE TABLE characters (id INTEGER PRIMARY KEY, data TEXT NOT NULL)');legacy.exec(migration);legacy.exec(migration);runtime.exec(PVE_VISITS_TABLE);runtime.exec(PVE_VISITS_TRIGGER);
    for(const name of ['pve_visits','pve_character_visit']){const sql=database=>database.prepare('SELECT sql FROM sqlite_master WHERE name=?').get(name).sql.replace(/\s+/g,' ').trim();assert.equal(sql(legacy),sql(DB.raw));assert.equal(sql(runtime),sql(DB.raw));}
    legacy.prepare('INSERT INTO characters (id,data) VALUES(1,?)').run(JSON.stringify({viTri:{z:19}}));legacy.exec('INSERT INTO pve_visits VALUES(1,0)');legacy.prepare('UPDATE characters SET data=? WHERE id=1').run(JSON.stringify({srv:{vt:{z:319}}}));assert.equal(legacy.prepare('SELECT revision FROM pve_visits').get().revision,1);
  }finally{legacy.close();runtime.close();}
});
DB.raw.close();console.log(`${passed} PvE admission checks passed; ${failed} failed`);process.exitCode=failed?1:0;
