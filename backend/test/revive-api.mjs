import {privateResourceProfile} from '../src/private-resource-profile.js';
import {settlePrivateMana,privateManaSnapshot} from '../src/private-mana.js';
import {applyManaSnapshot,initializeMana} from '../../src/game/resource-sync.js';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {travel} from '../src/api/travel.js';
import {chayCoThu} from '../src/nguyentu.js';
import {damBaoBang} from '../src/schema.js';
import {issueDrinkStream} from '../src/drink-stream.js';
import {grantNpcLuck} from '../src/npc-luck.js';
import {tinhChiso} from '../src/chiso.js';
import PLD from '../src/phong-lang-do.json';
import PH from '../src/phong-hoa.json';
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url))),env={REALM_COMPAT:'1',DB};await damBaoBang(env);
DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'reviveapi','fixture','fixture')");
let cid,stream,failures=0;
const row=()=>DB.raw.prepare('SELECT id,data,ver FROM characters WHERE user_id=1 AND slot=0').get();
const read=()=>JSON.parse(row().data);
const write=h=>DB.raw.prepare('UPDATE characters SET data=? WHERE user_id=1 AND slot=0').run(JSON.stringify(h));
function reset(z=53){
  DB.raw.exec('DELETE FROM phong_hoa');
  DB.raw.exec('DELETE FROM characters');const hero={name:'ReviveAPI',lvl:90,exp:1234,gold:5678,bag:[],equip:{},viTri:{z,x:7548,y:3966},srv:{vt:{z,x:7548,y:3966,t:Date.now(),credit:0},mau:{hp:0,mp:0,t:Date.now()},chet:{id:crypto.randomUUID(),luc:Date.now()}}};
  grantNpcLuck(hero);DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').run(JSON.stringify(hero));cid=row().id;stream=issueDrinkStream(hero,cid).stream;write(hero);
}
const packet=()=>({cid,stream,seq:(read().srv.travel?.streams?.[stream]?.seq??0)+1,from:read().viTri.z,epoch:read().srv.travelEpoch??0});
const call=async body=>{const r=await chayCoThu({env,nd:{id:1,ten:'reviveapi'},request:new Request('https://revive.test',{method:'POST',body:JSON.stringify({o:0,...body})})},travel);return {status:r.status,...await r.json()};};
const prepare=async extra=>{const info=await call({kind:'revive-info'});assert.equal(info.status,200);return {kind:'revive',death:info.death.id,z:53,intent:packet(),...extra};};
const check=async(name,test)=>{try{await test();console.log('PASS '+name);}catch(e){failures++;console.error('FAIL '+name+': '+e.message);}finally{DB.raw.exec('DROP TRIGGER IF EXISTS fail_revive');}};
await check('read-only info binds death to character and does not clear states',async()=>{
  reset();const before=row(),info=await call({kind:'revive-info'});assert.equal(info.status,200);assert.equal(info.death.id,read().srv.chet.id);assert.equal(info.death.dead,true);assert.equal(info.character.cid,cid);assert.equal(info.health.hp,0);assert.deepEqual(row(),before);
});
await check('lost response replay revives once with server stats and server landing',async()=>{
  reset();const before=read(),body=await prepare({x:1,y:1,hp:100,mp:100}),result=await call(body);assert.equal(result.status,200);const saved=row(),hero=read(),stats=tinhChiso(hero);
  assert.equal(hero.srv.mau.hp,Math.round(stats.hpMax*.1));assert.equal(hero.srv.mau.mp,Math.round(stats.mpMax*.1));assert.equal(hero.srv.chet,undefined);assert.equal(hero.npcStates?.[441],undefined);assert.equal(hero.exp,before.exp);assert.equal(hero.gold,before.gold);assert.notEqual(hero.viTri.x,1);assert.equal(hero.viTri.z,53);assert.equal(hero.srv.travelEpoch,1);
  assert.equal(result.health.hp,hero.srv.mau.hp);assert.deepEqual(result.di.at,[hero.viTri.x,hero.viTri.y]);assert.equal((await call(body)).travel.replay,true);assert.deepEqual(row(),saved);
});
await check('new intent cannot heal alive hero or use an old death token',async()=>{
  reset();const body=await prepare();await call(body);const saved=row();assert.equal((await call({...body,intent:packet()})).status,409);assert.deepEqual(row(),saved);
  const hero=read();hero.srv.mau.hp=0;hero.srv.chet={id:crypto.randomUUID(),luc:Date.now()};grantNpcLuck(hero);write(hero);const corpse=row();assert.equal((await call({...body,intent:packet()})).status,409);assert.deepEqual(row(),corpse);
});
await check('old successful receipt reconciles current death without healing it',async()=>{
  reset();const body=await prepare();await call(body);const hero=read();hero.srv.mau.hp=0;hero.srv.chet={id:crypto.randomUUID(),luc:Date.now()};grantNpcLuck(hero);write(hero);const corpse=row(),result=await call(body);
  assert.equal(result.status,200);assert.equal(result.travel.replay,true);assert.equal(result.health.hp,0);assert.equal(result.death.id,hero.srv.chet.id);assert.equal(result.di.hoiSinh,undefined);assert.deepEqual(row(),corpse);
});
await check('unregistered stream, stale epoch, conflict and invalid towns fail without writes',async()=>{
  reset();const body=await prepare(),before=row();for(const bad of [{...body,intent:{...body.intent,stream:crypto.randomUUID()}},{...body,intent:{...body.intent,epoch:1}},{...body,z:325},{...body,z:319},{...body,death:crypto.randomUUID()}]){assert.ok((await call(bad)).status>=400);assert.deepEqual(row(),before);}
  await call(body);const saved=row();assert.equal((await call({...body,z:1})).status,409);assert.deepEqual(row(),saved);
});
await check('failed write rolls back health state position epoch and receipt',async()=>{
  reset();const body=await prepare(),before=row();DB.raw.exec("CREATE TRIGGER fail_revive BEFORE UPDATE OF data ON characters BEGIN SELECT RAISE(ABORT,'revive rollback'); END;");await assert.rejects(()=>call(body),/revive rollback/);assert.deepEqual(row(),before);DB.raw.exec('DROP TRIGGER fail_revive');assert.equal((await call(body)).status,200);assert.equal((await call(body)).travel.replay,true);
});
await check('forced duplicate CAS retries to one revive receipt',async()=>{
  reset();const body=await prepare(),batch=DB.batch;let winner,injected=false;DB.batch=async commands=>{if(!injected){injected=true;assert.equal((await call(body)).status,200);winner=row();}return batch(commands);};
  try{const result=await call(body);assert.equal(result.status,200);assert.equal(result.travel.replay,true);assert.deepEqual(row(),winner);assert.equal(read().srv.travelEpoch,1);}finally{DB.batch=batch;}
});
await check('each ferry corpse returns to its server pier and clears trip in same write',async()=>{
  for(let ben=0;ben<3;ben++){reset(337+ben);const hero=read();hero.pld={id:crypto.randomUUID(),ben,bd:Date.now()};write(hero);const body=await prepare({z:undefined}),result=await call(body);assert.equal(result.status,200);const saved=row();assert.equal(read().viTri.z,PLD.nam);assert.equal(read().pld,undefined);assert.equal(read().gold,5678);assert.deepEqual(result.di.at,[read().viTri.x,read().viTri.y]);assert.equal((await call(body)).status,200);assert.deepEqual(row(),saved);}
});
await check('PH same-zone revive requires current paid active membership',async()=>{
  reset(PH.bai);let body=await prepare({z:undefined}),before=row();assert.equal((await call(body)).status,403);assert.deepEqual(row(),before);
  const day=new Date().toISOString().slice(0,10),hero=read();hero.ph={ngay:day,vao:Date.now()};write(hero);DB.raw.prepare('INSERT INTO phong_hoa(user_id,slot,ngay,cap,phi,ket) VALUES(1,0,?,?,?,0)').run(day,PH.cap,PH.phi);
  body=await prepare({z:undefined});const result=await call(body);assert.equal(result.status,200);assert.equal(read().viTri.z,PH.bai);assert.equal(read().srv.travelEpoch,1);assert.equal(read().gold,hero.gold);const saved=row();assert.equal((await call(body)).status,200);assert.deepEqual(row(),saved);
  const corpse=read();corpse.srv.mau.hp=0;corpse.srv.chet={id:crypto.randomUUID(),luc:Date.now()};write(corpse);DB.raw.exec('UPDATE phong_hoa SET ket=1');body=await prepare({z:undefined});before=row();assert.equal((await call(body)).status,403);assert.deepEqual(row(),before);
});
await check('PH membership ending between read and write cannot grant revive',async()=>{
  reset(PH.bai);const day=new Date().toISOString().slice(0,10),hero=read();hero.ph={ngay:day,vao:Date.now()};write(hero);DB.raw.prepare('INSERT INTO phong_hoa(user_id,slot,ngay,cap,phi,ket) VALUES(1,0,?,?,?,0)').run(day,PH.cap,PH.phi);const body=await prepare({z:undefined}),before=row(),batch=DB.batch;let injected=false;
  DB.batch=async commands=>{if(!injected){injected=true;DB.raw.exec('UPDATE phong_hoa SET ket=1');}return batch(commands);};
  try{assert.equal((await call(body)).status,403);assert.equal(injected,true,'test must interrupt a revive transaction');assert.deepEqual(row(),before);}finally{DB.batch=batch;}
});
await check('signed managed revive advances mana revision and replay cannot refill it again',async()=>{
  reset();const h=read();settlePrivateMana(h,cid,Date.now(),{initialize:true});h.srv.mau.mp=1;h.srv.privateMana.t-=10000;h.srv.privateManaPotion={v:1,cid,value:5,left:19,next:h.srv.privateMana.t+500};write(h);
  const oldRev=h.srv.privateMana.rev,oldWorld={hero:h,player:{hp:0,hpMax:100,mp:1,mpMax:h.srv.privateMana.max}};
  applyManaSnapshot(h,oldWorld,cid,privateManaSnapshot(h,cid));
  const body=await prepare(),result=await call(body);assert.equal(result.status,200);
  const committed=read();assert.ok(committed.srv.privateMana.rev>oldRev);assert.equal(committed.srv.privateManaPotion,undefined);assert.equal(committed.srv.mau.mp,Math.round(tinhChiso(committed).mpMax*.1));
  assert.equal(result.nhipBo.mana.rev,committed.srv.privateMana.rev);
  assert.equal(result.nhipBo.mana.mp,committed.srv.mau.mp);
  Object.assign(h,result.nv);const next={hero:h,player:{hp:20,mp:0,mpMax:100}};
  assert.equal(initializeMana(h,next,cid,oldWorld),true);assert.equal(next.player.mp,committed.srv.mau.mp);
  const saved=row();assert.equal((await call(body)).travel.replay,true);assert.deepEqual(row(),saved);
});
for(const skill of [166,274])await check('managed revival uses native passive max for skill '+skill,async()=>{
  reset();const h=read();h.lvl=200;h.start={str:20,dex:20,vit:20,eng:1000};h.attr={};h.skills={[skill]:20};
  settlePrivateMana(h,cid,Date.now(),{initialize:true});h.srv.mau.mp=1;write(h);
  const profile=privateResourceProfile(h);assert.notEqual(profile.mpMax,tinhChiso(h).mpMax);
  const body=await prepare(),result=await call(body);assert.equal(result.status,200);
  assert.equal(read().srv.mau.mp,Math.round(profile.mpMax*.1));
  assert.equal(result.health.mpMax,profile.mpMax);assert.equal(result.health.hpMax,profile.hpMax);
  const before=row();assert.equal((await call(body)).travel.replay,true);assert.deepEqual(row(),before);
});
if(failures)process.exitCode=1;
