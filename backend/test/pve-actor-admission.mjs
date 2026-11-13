import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {chayCoThu} from '../src/nguyentu.js';
import {mauQuai} from '../src/mobhp.js';
import {GameMap} from '../../src/game/map.js';

const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));
DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'pve-fixture','fixture','fixture')");
const env={DB,PVE_ACTOR_PREVIEW:'1'};
// Frozen pre-change geometry makes regression checks independent of the untracked media store.
const meta=JSON.parse(readFileSync(new URL('./pve-map-fixtures.json',import.meta.url),'utf8'));
const nativeMap=z=>{const zone=meta.zones.find(x=>x.id===z),m=meta.maps[zone.map];return new GameMap(zone.map,m,meta.jmo[m.jmo],null);};
const center=nativeMap(19).center(nativeMap(19).cells[1000]);
const base=()=>({name:'PVEActor',lvl:30,exp:12,gold:321,bag:[{u:1,k:'ms:71',n:1,x:0,y:0}],skills:{},equip:{},attr:{},viTri:{z:19,x:center[0],y:center[1]}});
const seed=(hero=base())=>{DB.raw.exec('DELETE FROM characters');DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').run(JSON.stringify(hero));return DB.raw.prepare('SELECT id FROM characters WHERE user_id=1').get().id;};
const read=()=>JSON.parse(DB.raw.prepare('SELECT data FROM characters WHERE user_id=1').get().data);
const cid=()=>DB.raw.prepare('SELECT id FROM characters WHERE user_id=1').get().id;
const save=hero=>DB.raw.prepare('UPDATE characters SET data=? WHERE user_id=1').run(JSON.stringify(hero));
const call=async(body={},testEnv=env)=>{
  const {openPveWorld}=await import('../src/api/pve-world.js');
  return chayCoThu({env:testEnv,nd:{id:1,ten:'pve-fixture'},request:new Request('https://fixture',{method:'POST',body:JSON.stringify({o:0,cid:cid(),zone:19,...body})})},openPveWorld);
};
let passed=0,failed=0;
const test=async(name,fn)=>{try{seed();await fn();passed++;console.log('PASS '+name);}catch(e){failed++;console.log('FAIL '+name+': '+e.message);}};
const catalog=()=>JSON.parse(readFileSync(new URL('../src/pve-catalog.json',import.meta.url),'utf8'));

await test('navigation matches pre-change client grids and forbids diagonal wall corners',async()=>{
  const {compilePveNavigation}=await import('../src/pve-navigation.js');
  for(const[z,sha]of [[2,'abda74b50759fe09e8f8f1aff81d757dd7032098a5ba279b78ba77ea637e17d5'],[19,'b320bd21e07add6fa3c9b3a250d487d1887d491c4a21dfee6f0b08c17e3b6d12'],[319,'b3d73d74232dfefbc33cd271774729ae17c44ebe4b99b0daf098809c4cbbefca']]){
    const zone=meta.zones.find(x=>x.id===z),m=meta.maps[zone.map],j=meta.jmo[m.jmo],nav=compilePveNavigation({...j,w:m.w,h:m.h,giu:m.giu});
    assert.equal(createHash('sha256').update(nav.grid).digest('hex'),sha);assert.equal(nav.cells.length,nativeMap(z).cells.length);
  }
  // Only diagonally adjacent cells are free: the second cell must not join the first component.
  const nav=compilePveNavigation({w:2,h:2,gw:2,gh:2,cw:1,ch:1,obs:'Bg=='});assert.equal(nav.cells.length,1);
});
await test('navigation rejects missing, truncated, excessive and nonfinite geometry',async()=>{
  const {compilePveNavigation}=await import('../src/pve-navigation.js');
  const valid={w:2,h:2,gw:2,gh:2,cw:1,ch:1,obs:'AA=='};
  for(const bad of [null,{}, {...valid,obs:''},{...valid,gw:2_000_001},{...valid,cw:0},{...valid,ch:NaN},{...valid,obs:'!!!!'}, {w:9,h:1,gw:9,gh:1,cw:1,ch:1,obs:'AA=='}, {w:9,h:1,gw:9,gh:1,cw:1,ch:1,obs:'AAA=',an:'AA=='}])assert.throws(()=>compilePveNavigation(bad));
});
await test('safe cells never become actor spawn candidates',async()=>{
  const {compilePveNavigation}=await import('../src/pve-navigation.js');
  const nav=compilePveNavigation({w:2,h:2,gw:2,gh:2,cw:1,ch:1,obs:'AA==',an:'Dw=='});assert.equal(nav.cells.length,4);assert.equal(nav.spawnCells.length,0);
});
await test('server roster derives actor facts and positions without changing owned assets',async()=>{
  const before=read(),r=await call();assert.equal(r.status,200);const{pve}=await r.json();assert.equal(pve.cid,cid());assert.equal(pve.zone,19);assert.equal(pve.actors.length,16);assert.equal(new Set(pve.actors.map(a=>a.id)).size,16);
  const map=nativeMap(19),profile=catalog().zones['19'];
  for(const a of pve.actors){assert.ok(profile.templates.includes(a.tpl));assert.ok(a.level>=profile.level[0]&&a.level<=profile.level[1]);assert.ok(Number.isInteger(a.series)&&a.series>=0&&a.series<5);assert.equal(a.hpMax,mauQuai(a.tpl,a.series,a.level));assert.equal(a.hp,a.hpMax);assert.ok(map.walkable(a.x,a.y));assert.ok(a.id.startsWith(pve.epoch+':'));}
  const after=read();assert.deepEqual({...after,srv:undefined},{...before,srv:undefined});assert.ok(after.srv.pve);
});
await test('reconnect never heals, replaces or duplicates committed actors',async()=>{
  assert.equal((await call()).status,200);const hero=read();hero.srv.pve.actors[0].hp-=1;save(hero);const before=read();const one=await(await call()).json(),two=await(await call()).json();assert.deepEqual(one.pve,two.pve);assert.equal(one.pve.actors[0].hp,hero.srv.pve.actors[0].hp);assert.deepEqual(read(),before);
});
await test('concurrent admissions converge to one committed generation',async()=>{
  const result=await Promise.all([call(),call()]);assert.ok(result.every(r=>r.status===200));const[a,b]=await Promise.all(result.map(r=>r.json()));assert.deepEqual(a.pve,b.pve);assert.equal(read().srv.pve.actors.length,16);
});
await test('map reentry creates distinct epoch and never reuses actor identity',async()=>{
  const first=await(await call()).json();let hero=read();hero.viTri={z:319,x:100,y:100};save(hero);const other=await(await call({zone:319})).json();assert.notEqual(other.pve.epoch,first.pve.epoch);hero=read();hero.viTri={z:19,x:center[0],y:center[1]};save(hero);const last=await(await call()).json();assert.notEqual(last.pve.epoch,first.pve.epoch);assert.ok(last.pve.actors.every(a=>!first.pve.actors.some(b=>b.id===a.id)));
});
await test('admission rejects forged actor facts, CID, map, slot and disabled preview without mutations',async()=>{
  for(const[body,status]of [[{actors:[{tpl:11,hp:0}]},400],[{k:[[19,11,1,0,0,1,1]]},400],[{cid:cid()+1},409],[{zone:319},409],[{o:0.5},400],[{o:4294967296},400],[{cid:0},400]]){const before=read();assert.equal((await call(body)).status,status,JSON.stringify(body));assert.deepEqual(read(),before);}
  const before=read();assert.equal((await call({}, {...env,PVE_ACTOR_PREVIEW:undefined})).status,404);assert.deepEqual(read(),before);
});
await test('malformed existing state fails closed rather than silently respawning a new roster',async()=>{
  assert.equal((await call()).status,200);const hero=read();hero.srv.pve.actors[0].hp=NaN;save(hero);const before=read();assert.equal((await call()).status,409);assert.deepEqual(read(),before);
});
await test('corrupt old roster cannot be hidden by map or catalog rotation',async()=>{
  for(const change of ['zone','catalog']){
    seed();assert.equal((await call()).status,200);const hero=read();hero.srv.pve.actors[0].hp=null;
    if(change==='zone')hero.viTri={z:319,x:100,y:100};else hero.srv.pve.catalog='0'.repeat(64);
    save(hero);const before=read();assert.equal((await call({zone:change==='zone'?319:19})).status,409);assert.deepEqual(read(),before);
  }
});
await test('leave and reenter without intermediate admission still rotates generation',async()=>{
  const first=await(await call()).json();let hero=read();hero.viTri={z:319,x:100,y:100};save(hero);hero=read();hero.viTri={z:19,x:center[0],y:center[1]};save(hero);
  const last=await(await call()).json();assert.notEqual(last.pve.epoch,first.pve.epoch);assert.ok(last.pve.visit>first.pve.visit);
});
await test('zone representation aliases cannot reset an admitted world',async()=>{
  const first=await(await call()).json();
  for(const alias of ['19',[19]]){let hero=read();hero.viTri.z=alias;save(hero);const before=read();assert.equal((await call()).status,409);assert.deepEqual(read(),before);hero=read();hero.viTri.z=19;save(hero);}
  assert.deepEqual((await(await call()).json()).pve,first.pve);
});
await test('accepted character saves canonicalize numeric aliases and preserve real reentry history',async()=>{
  const {hopNhat}=await import('../src/api/nv.js'),first=await(await call()).json();
  for(const z of ['319','19',19]){const before=read(),candidate={...before,viTri:{...before.viTri,z,x:String(center[0]),y:String(center[1]),facing:'preserved'}};save(hopNhat({},'fixture',candidate,before));}
  const last=await(await call()).json();assert.notEqual(last.pve.epoch,first.pve.epoch);assert.equal(last.pve.visit,2);const after=read();assert.equal(typeof after.viTri.z,'number');assert.equal(typeof after.viTri.x,'number');assert.equal(typeof after.viTri.y,'number');assert.equal(after.viTri.facing,'preserved');
});
await test('missing or regressed durable visit counter fails closed',async()=>{
  assert.equal((await call()).status,200);DB.raw.prepare('DELETE FROM pve_visits WHERE character_id=?').run(cid());let before=read();assert.equal((await call()).status,409);assert.deepEqual(read(),before);
  seed();assert.equal((await call()).status,200);const hero=read();hero.srv.pve.visit=1;save(hero);before=read();assert.equal((await call()).status,409);assert.deepEqual(read(),before);
});
await test('failed admission batch leaves no actors or economy mutation',async()=>{
  const before=read(),batch=DB.batch;DB.batch=async()=>{throw new Error('fixture admission write failed');};try{await assert.rejects(call(),/fixture admission write failed/);assert.deepEqual(read(),before);}finally{DB.batch=batch;}
});
await test('CID pinned through retry cannot admit actors for replacement character',async()=>{
  const prepare=DB.prepare;let replaced=false,replacement;
  DB.prepare=query=>{const st=prepare(query);if(query!=='SELECT id, data, ver FROM characters WHERE user_id = ? AND slot = ?')return st;return {...st,bind:(...args)=>{const bound=st.bind(...args);return {...bound,first:async()=>{const row=await bound.first();if(!replaced){replaced=true;replacement={...base(),name:'Replacement',gold:777};seed(replacement);}return row;}};}};};
  try{const result=await call();assert.equal(result.status,409);assert.ok(replaced);assert.deepEqual(read(),replacement);}finally{DB.prepare=prepare;}
});
await test('catalog excludes missing geometry and non-field contexts',()=>{
  const data=catalog();assert.ok(data.zones['19']);assert.ok(!data.zones['53']);for(const z of [78,337,338,339,853])assert.ok(!data.zones[z]);assert.match(data.hash,/^[0-9a-f]{64}$/);assert.ok(data.skipped.length>0);
});
await test('declared, runtime and idempotent migration schemas define identical visit contracts',async()=>{
  const {PVE_VISITS_TABLE,PVE_VISITS_TRIGGER}=await import('../src/pve-schema.js');
  const legacy=new DatabaseSync(':memory:'),runtime=new DatabaseSync(':memory:'),migration=readFileSync(new URL('../staging-migrations/0012_pve_actor_visits.sql',import.meta.url),'utf8');
  try{
    for(const database of [legacy,runtime])database.exec('CREATE TABLE characters (id INTEGER PRIMARY KEY, data TEXT NOT NULL)');
    legacy.exec(migration);legacy.exec(migration);runtime.exec(PVE_VISITS_TABLE);runtime.exec(PVE_VISITS_TRIGGER);
    for(const name of ['pve_visits','pve_character_visit']){
      const sql=database=>database.prepare('SELECT sql FROM sqlite_master WHERE name=?').get(name).sql.replace(/\s+/g,' ').trim();
      assert.equal(sql(legacy),sql(DB.raw));assert.equal(sql(runtime),sql(DB.raw));
    }
    legacy.prepare('INSERT INTO characters (id,data) VALUES(1,?)').run(JSON.stringify({viTri:{z:19}}));legacy.exec('INSERT INTO pve_visits VALUES(1,0)');
    legacy.prepare('UPDATE characters SET data=? WHERE id=1').run(JSON.stringify({srv:{vt:{z:319}}}));assert.equal(legacy.prepare('SELECT revision FROM pve_visits').get().revision,1);
  }finally{legacy.close();runtime.close();}
});
await test('all compiled field rosters fit native HP and separated walkable cells at RNG boundaries',async()=>{
  const {admitPveWorld}=await import('../src/pve-world.js'),{compilePveNavigation}=await import('../src/pve-navigation.js'),random=Math.random;
  try{for(const roll of [0,0.999999]){Math.random=()=>roll;for(const[z,profile]of Object.entries(catalog().zones)){
    const nav=compilePveNavigation(profile.navigation),[x,y]=nav.center(nav.spawnCells[0]),hero={...base(),viTri:{z:Number(z),x,y}};
    const result=admitPveWorld(hero,1,Number(z));assert.equal(result.pve.actors.length,16,z);
    for(const a of result.pve.actors){assert.ok(nav.spawnable(a.x,a.y),z);assert.equal(a.hp,mauQuai(a.tpl,a.series,a.level));assert.equal(a.kind,0);for(const b of result.pve.actors)if(a!==b)assert.ok(Math.hypot(a.x-b.x,(a.y-b.y)*2)>=90,z);}
  }}}finally{Math.random=random;}
});

DB.raw.close();console.log(`${passed} PvE admission checks passed; ${failed} failed`);process.exitCode=failed?1:0;
