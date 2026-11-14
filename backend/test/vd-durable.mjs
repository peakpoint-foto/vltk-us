import {vdJoin,vdPacket} from './vd-fixture-packets.mjs';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {Phong} from '../src/phong/index.js';
import {viemDe} from '../src/api/viemde.js';
import {chayCoThu} from '../src/nguyentu.js';
import {controlledVdClock} from './vd-fixture-clock.mjs';
import {registerActivityFixture,activityFixtureIntent} from './activity-fixture-intents.mjs';
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));
DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'durablevd','fixture','fixture')");
const timers=new Map(),realSet=globalThis.setInterval,realClear=globalThis.clearInterval;
const clock=controlledVdClock();
let timerSeq=0;globalThis.setInterval=fn=>{timers.set(++timerSeq,fn);return timerSeq;};globalThis.clearInterval=id=>timers.delete(id);
function storageFixture(){let values=new Map(),fail=false,failHook,failAt=1,writes=0;return {
  get:async key=>structuredClone(values.get(key)),
  list:async({prefix=''}={})=>new Map([...values].filter(([key])=>key.startsWith(prefix)).map(([key,value])=>[key,structuredClone(value)])),
  transaction:async fn=>{const next=new Map(values);await fn({put:async(key,value)=>{if(fail&&--failAt<=0){fail=false;failHook?.();throw Error('fixture durable write aborted');}next.set(key,structuredClone(value));writes++;},delete:async key=>next.delete(key)});values=next;},
  fail(hook,at=1){fail=true;failHook=hook;failAt=at;},get writes(){return writes;},get values(){return values;}
};}
let room,storage,env;
const event=async(owner,fn,scope)=>owner.vdEvent?owner.vdEvent(fn,scope):fn();
async function admit(owner,s){await event(owner,()=>owner.vaoPhongVD(s,vdJoin(s)));clock.ready(s.phong);}
const read=()=>JSON.parse(DB.raw.prepare('SELECT data FROM characters WHERE user_id=1').get().data);
const sock=()=>({uid:1,o:0,characterId:DB.raw.prepare('SELECT id FROM characters WHERE user_id=1').get().id,tk:'durablevd',ten:'Actor',chiso:{dmg:[1000,1000]},skills:{},log:[],ws:{send(message){this.owner.log.push(JSON.parse(message));}}});
function socket(owner){const s=sock();s.ws.owner=s;owner.socks.add(s);return s;}
function fresh(){timers.clear();return new Phong({storage},env);}
async function exit(uid=1,viec='ra'){const body=await activityFixtureIntent(DB,uid,{o:0,viec},'vd');const response=await chayCoThu({env,nd:{id:uid},request:new Request('https://local.invalid',{method:'POST',body:JSON.stringify(body)})},viemDe);return{status:response.status,...await response.json()};}
let passed=0,failed=0;
async function test(name,fn){timers.clear();DB.raw.exec('DELETE FROM characters;DELETE FROM viem_de');DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').run(JSON.stringify({name:'Actor',lvl:100,exp:0,gold:1000,bag:[],vd:{dang:{phong:'vd-853-u1',run:'run-one',bd:Date.now(),han:1800}},viTri:{z:853,x:1,y:1}}));await registerActivityFixture(DB,1);storage=storageFixture();env={DB,PHONG:{idFromName:n=>n,get:()=>({fetch:(url,init)=>room.fetch(new Request(url,init))})}};room=fresh();try{await fn();passed++;console.log('PASS '+name);}catch(e){failed++;console.error('FAIL '+name,e.stack);} }
try{
await test('admission alone survives restart before the first hit or timer tick',async()=>{
  let s=socket(room);await admit(room,s);const id=s.phong.vdId;
  room=fresh();s=socket(room);await admit(room,s);assert.equal(s.phong.vdId,id);assert.equal(s.phong.dot,1);
});
await test('new teammate joining first after restart resumes the saved room timer',async()=>{
  const hero=read();hero.vd.dang.phong='vd-853-d9';DB.raw.prepare('UPDATE characters SET data=? WHERE user_id=1').run(JSON.stringify(hero));
  DB.raw.exec("INSERT OR IGNORE INTO users(id,ten,muoi,bam) VALUES(2,'teammate','fixture','fixture')");
  DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(2,0,?)').run(JSON.stringify({...hero,name:'Teammate',vd:{dang:{...hero.vd.dang,run:'run-two'}}}));
  const a=socket(room);await admit(room,a);const id=a.phong.vdId;
  room=fresh();const b=socket(room);b.uid=2;b.characterId=DB.raw.prepare('SELECT id FROM characters WHERE user_id=2').get().id;b.ten='Teammate';b.tk='teammate';
  await admit(room,b);assert.equal(b.phong.vdId,id);assert.equal(timers.size,1);
});
await test('completed admitted run can settle after a fresh room instance',async()=>{
  const s=socket(room);await admit(room,s);
  await event(room,()=>{s.phong.dot=12;s.phong.hp=new Map(s.phong.q.map(r=>[r[0],0]));room.tickVD(s.phong);});
  room=fresh();const result=await exit();assert.equal(result.status,200);assert.equal(read().gold,31000);assert.equal((await exit()).status,200);assert.equal(read().gold,31000);
});
await test('durable write failure never publishes a successful damage acknowledgement',async()=>{
  const s=socket(room);await admit(room,s);s.log=[];const target=s.phong.q[0],before=s.phong.hp.get(target[0]);storage.fail();
  await assert.rejects(()=>event(room,()=>room.satThuongVD(s,vdPacket(s,{s:1,d:[[target[0],1000]]}))),/durable write aborted/);
  assert.equal(s.log.length,0);assert.equal(s.phong.hp.get(target[0]),before);
});
await test('admitted run reconnects with saved partial damage and wave',async()=>{
  let s=socket(room);await admit(room,s);const target=s.phong.q[0];await event(room,()=>room.satThuongVD(s,vdPacket(s,{s:1,d:[[target[0],1000]]})));const hp=s.phong.hp.get(target[0]);assert.ok(hp<target[5]);
  room=fresh();s=socket(room);await admit(room,s);assert.equal(s.phong.hp.get(target[0]),hp);assert.equal(s.phong.dot,1);
});
await test('read-only result polling writes no additional durable rows',async()=>{
  const s=socket(room);await admit(room,s);await event(room,()=>{s.phong.dot=12;s.phong.hp=new Map(s.phong.q.map(r=>[r[0],0]));room.tickVD(s.phong);});const before=storage.writes;
  const body={uid:1,slot:0,characterId:s.characterId,run:'run-one',phong:'vd-853-u1'};
  for(let i=0;i<3;i++){const response=await room.fetch(new Request('https://phong/vd-ket',{method:'POST',body:JSON.stringify(body)}));assert.equal((await response.json()).xong,1);}
  assert.ok(before>0);assert.equal(storage.writes,before);
});
await test('rollback never resurrects a socket disconnected during commit',async()=>{
  const s=socket(room);await admit(room,s);const target=s.phong.q[0],actor=s.phong;
  storage.fail(()=>{s.closed=true;room.socks.delete(s);room.roiPhongVD(s);});
  await assert.rejects(()=>event(room,()=>room.satThuongVD(s,vdPacket(s,{s:1,d:[[target[0],1000]]}))),/durable write aborted/);
  assert.equal(s.phong,null);assert.equal(actor.tv.size,0);assert.equal(timers.size,0);
});
await test('inactive cached histories are evicted without deleting pending durable rights',async()=>{
  const s=socket(room);await admit(room,s);await event(room,()=>{s.phong.dot=12;s.phong.hp=new Map(s.phong.q.map(r=>[r[0],0]));room.tickVD(s.phong);});
  s.closed=true;room.socks.delete(s);room.roiPhongVD(s);await event(room,()=>{});
  assert.equal(room.vdMembers.size,0);assert.equal(room.vdStored.size,0);
  assert.equal((await exit()).status,200);assert.equal(read().gold,31000);
});
await test('scoped damage never clones or serializes another cached room',async()=>{
  const s=socket(room);await admit(room,s);
  const other={vdId:'unrelated-room',khoa:'unrelated',tv:new Map([['Other',1]])};Object.defineProperty(other,'expensiveHistory',{enumerable:true,get(){throw Error('unrelated history was inspected');}});
  room.phongVD.set('unrelated',other);room.vdMembers.set('2:0',{characterId:999,run:'unrelated',ph:other,at:Date.now()});room.socks.add({uid:2,o:0,ten:'Other',phong:other});
  const target=s.phong.q[0],before=s.phong.hp.get(target[0]);await event(room,()=>room.satThuongVD(s,vdPacket(s,{s:1,d:[[target[0],1000]]})),s.phong);assert.equal(s.phong.hp.get(target[0]),before-1000);
});
await test('durable pending reward is not erased by the former 48-hour RAM retention limit',async()=>{
  const s=socket(room);await admit(room,s);await event(room,()=>{s.phong.dot=12;s.phong.hp=new Map(s.phong.q.map(r=>[r[0],0]));room.tickVD(s.phong);});
  const now=Date.now;Date.now=()=>now()+3*86400000;
  try{room=fresh();assert.equal((await exit()).status,200);assert.equal(read().gold,31000);}finally{Date.now=now;}
});
await test('admission marker failure rolls back every partially written snapshot key',async()=>{
  const s=socket(room);storage.fail(undefined,2);await assert.rejects(()=>event(room,()=>room.vaoPhongVD(s,vdJoin(s))),/durable write aborted/);assert.equal(s.log.length,0);assert.equal(s.phong,null);assert.equal(storage.values.size,0);assert.equal(timers.size,0);
  await admit(room,s);assert.ok(s.phong);assert.equal(s.log.length,1);
});
await test('idle timer broadcasts do not produce durable writes',async()=>{
  const s=socket(room);await admit(room,s);const before=storage.writes;
  for(let i=0;i<5;i++)await event(room,()=>room.tickVD(s.phong),s.phong);
  assert.equal(storage.writes,before);
});
await test('teammate old-run reward survives restart after the next team room was created',async()=>{
  const hero=read();hero.vd.dang.phong='vd-853-d9';DB.raw.prepare('UPDATE characters SET data=? WHERE user_id=1').run(JSON.stringify(hero));
  DB.raw.exec("INSERT OR IGNORE INTO users(id,ten,muoi,bam) VALUES(2,'teammate','fixture','fixture');INSERT INTO doi_thanh_vien(user_id,doi_id,ten) VALUES(1,9,'Actor')");
  DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(2,0,?)').run(JSON.stringify({...hero,name:'Teammate',vd:{dang:{...hero.vd.dang,run:'teammate-old-run'}}}));
  await registerActivityFixture(DB,2);
  const a=socket(room),b=socket(room);b.uid=2;b.characterId=DB.raw.prepare('SELECT id FROM characters WHERE user_id=2').get().id;b.ten='Teammate';b.tk='teammate';
  try{await admit(room,a);await admit(room,b);const old=a.phong;await event(room,()=>{old.dot=12;clock.ready(old);old.hp=new Map(old.q.map(r=>[r[0],0]));room.tickVD(old);});assert.equal((await exit()).status,200);assert.equal((await exit(1,'vao')).status,200);a.vdThu=0;await admit(room,a);assert.notEqual(a.phong.vdId,old.vdId);
    room=fresh();assert.equal((await exit(2)).status,200);assert.equal(JSON.parse(DB.raw.prepare('SELECT data FROM characters WHERE user_id=2').get().data).gold,31000);assert.ok(read().vd.dang);
  }finally{DB.raw.exec('DELETE FROM doi_thanh_vien');}
});
await test('new run cannot reuse an unfinished old room to claim the same partial progress twice',async()=>{
  let s=socket(room);await admit(room,s);const old=s.phong;
  await event(room,()=>{old.giet=6;old.dot=7;room.taoDotVD(old);});assert.equal((await exit()).status,200);assert.equal(read().gold,16000);
  assert.equal((await exit(1,'vao')).status,200);room=fresh();s=socket(room);await admit(room,s);assert.notEqual(s.phong.vdId,old.vdId);assert.equal(s.phong.giet,0);assert.equal((await exit()).status,200);assert.equal(read().gold,16000);
});
await test('starting a fresh partial run keeps the old teammates battle timer and progress',async()=>{
  const hero=read();hero.vd.dang.phong='vd-853-d9';DB.raw.prepare('UPDATE characters SET data=? WHERE user_id=1').run(JSON.stringify(hero));
  DB.raw.exec("INSERT OR IGNORE INTO users(id,ten,muoi,bam) VALUES(2,'teammate','fixture','fixture');INSERT INTO doi_thanh_vien(user_id,doi_id,ten) VALUES(1,9,'Actor')");
  DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(2,0,?)').run(JSON.stringify({...hero,name:'Teammate',vd:{dang:{...hero.vd.dang,run:'teammate-old-run'}}}));
  await registerActivityFixture(DB,2);
  const a=socket(room),b=socket(room);b.uid=2;b.characterId=DB.raw.prepare('SELECT id FROM characters WHERE user_id=2').get().id;b.ten='Teammate';b.tk='teammate';
  try{await admit(room,a);await admit(room,b);const old=a.phong;await event(room,()=>{old.giet=6;old.dot=7;room.taoDotVD(old);});assert.equal((await exit()).status,200);assert.equal((await exit(1,'vao')).status,200);a.vdThu=0;await admit(room,a);assert.equal(b.phong,old);assert.ok(timers.has(old.dangChay));await event(room,()=>{clock.ready(old);old.hp=new Map(old.q.map(r=>[r[0],0]));room.tickVD(old);},old);assert.equal(old.giet,7);assert.equal(a.phong.giet,0);assert.equal((await exit(2)).status,200);assert.equal(JSON.parse(DB.raw.prepare('SELECT data FROM characters WHERE user_id=2').get().data).gold,18500);
  }finally{DB.raw.exec('DELETE FROM doi_thanh_vien');}
});
}finally{clock.restore();globalThis.setInterval=realSet;globalThis.clearInterval=realClear;}
console.log(`${passed} durable Viem De checks passed; ${failed} failed`);process.exitCode=failed?1:0;
