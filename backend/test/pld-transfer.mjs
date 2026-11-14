import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {pld} from '../src/api/pld.js';
import {chayCoThu} from '../src/nguyentu.js';
import {damBaoBang} from '../src/schema.js';
import {movementLanding} from '../src/movement-terrain.js';
import {GH} from '../src/gioihan.js';
const D=(await import('../src/phong-lang-do.json',{with:{type:'json'}})).default;
const db=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url))),env={DB:db};
await damBaoBang(env);db.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'ferry','fixture','fixture')");
const point=(zone,at)=>{const p=movementLanding(zone,...at);assert.ok(p,'fixture landing '+zone);return p;};
const hero=(zone,at)=>({name:'FerryActor',lvl:170,gold:10000,bag:[],viTri:point(zone,at),srv:{vt:{...point(zone,at),t:Date.now(),credit:400}}});
const save=h=>db.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?) ON CONFLICT(user_id,slot) DO UPDATE SET data=excluded.data').run(JSON.stringify(h));
const read=()=>JSON.parse(db.raw.prepare('SELECT data FROM characters WHERE user_id=1 AND slot=0').get().data);
const call=async body=>{const response=await chayCoThu({env,nd:{id:1,ten:'ferry'},request:new Request('https://ferry.test',{method:'POST',body:JSON.stringify({o:0,...body})})},pld);return{status:response.status,j:await response.json()};};
const aligned=result=>{const saved=read();assert.equal(result.status,200);assert.equal(saved.viTri.z,result.j.di.z);assert.deepEqual([saved.viTri.x,saved.viTri.y],result.j.di.at);assert.deepEqual([saved.srv.vt.z,saved.srv.vt.x,saved.srv.vt.y],[result.j.di.z,...result.j.di.at]);return saved;};
let failures=0;
const check=async(name,run)=>{try{await run();console.log('PASS '+name);}catch(error){failures++;console.error('FAIL '+name+': '+error.message);}};
try{
  await check('three boarding choices atomically debit once and persist the server boat landing',async()=>{for(let ben=0;ben<3;ben++){save(hero(D.nam,D.ben.nam[ben]));const saved=aligned(await call({viec:'di',ben}));assert.equal(saved.gold,10000-GH.pld.gia);assert.equal(saved.pld.ben,ben);assert.equal(saved.viTri.z,337+ben);}});
  await check('arrival persists north-bank landing with trip removal',async()=>{const h=hero(337,D.thuyen[0]);h.pld={bd:Date.now()-(GH.pld.capBo+1)*60000,ben:0,dl:0};save(h);const saved=aligned(await call({viec:'cap'}));assert.equal(saved.viTri.z,D.bac);assert.equal(saved.pld,undefined);assert.equal(saved.gold,10000);});
  await check('cancellation and death persist south-bank landing with trip removal',async()=>{for(const viec of ['huy','chet']){const h=hero(338,D.thuyen[0]);h.pld={bd:Date.now(),ben:1,dl:0};save(h);const saved=aligned(await call({viec}));assert.equal(saved.viTri.z,D.nam);assert.equal(saved.pld,undefined);}});
  await check('north-bank return persists landing and fare in the same character write',async()=>{save(hero(D.bac,D.ben.bac[2]));const saved=aligned(await call({viec:'ve',ben:2}));assert.equal(saved.viTri.z,D.nam);assert.equal(saved.gold,10000-GH.pld.gia);});
  await check('same coordinates in another zone cannot board or return',async()=>{for(const viec of ['di','ve']){const at=viec==='di'?D.ben.nam[0]:D.ben.bac[0],h=hero(D.nam,D.ben.nam[0]);h.viTri={z:319,x:at[0],y:at[1]};h.srv.vt={...h.viTri,t:Date.now(),credit:400};save(h);assert.equal((await call({viec,ben:0})).status,409);assert.deepEqual(read(),h);}});
  await check('invalid pier input and wrong-boat arrival cannot mutate state',async()=>{save(hero(D.nam,D.ben.nam[0]));for(const ben of [-1,3,0.5,'bad']){const before=read();assert.equal((await call({viec:'di',ben})).status,400);assert.deepEqual(read(),before);}const h=hero(338,D.thuyen[0]);h.pld={bd:Date.now()-30*60000,ben:0};save(h);assert.equal((await call({viec:'cap'})).status,409);assert.deepEqual(read(),h);});
  await check('failed boarding write leaves fare, trip and both positions unchanged',async()=>{save(hero(D.nam,D.ben.nam[0]));const before=read();db.raw.exec("CREATE TRIGGER ferry_abort BEFORE UPDATE ON characters BEGIN SELECT RAISE(ABORT,'ferry aborted'); END");try{await assert.rejects(call({viec:'di',ben:0}));assert.deepEqual(read(),before);}finally{db.raw.exec('DROP TRIGGER ferry_abort');}});
}finally{db.raw.close();}
if(failures)process.exitCode=1;
