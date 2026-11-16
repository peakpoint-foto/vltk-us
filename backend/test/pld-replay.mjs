import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {pld} from '../src/api/pld.js';
import {travel} from '../src/api/travel.js';
import {chayCoThu} from '../src/nguyentu.js';
import {damBaoBang} from '../src/schema.js';
import {movementLanding} from '../src/movement-terrain.js';
import {issueDrinkStream} from '../src/drink-stream.js';
import {GH} from '../src/gioihan.js';
import D from '../src/phong-lang-do.json';
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url))),env={REALM_COMPAT:'1',DB};await damBaoBang(env);
DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'ferryreplay','fixture','fixture')");
let cid,stream,failures=0;
const read=()=>JSON.parse(DB.raw.prepare('SELECT data FROM characters WHERE user_id=1 AND slot=0').get().data);
const write=hero=>DB.raw.prepare('UPDATE characters SET data=? WHERE user_id=1 AND slot=0').run(JSON.stringify(hero));
function reset(z=D.nam,at=D.ben.nam[0],trip){
  DB.raw.exec('DELETE FROM characters');const position=movementLanding(z,...at),hero={name:'FerryReplay',lvl:170,gold:10000,bag:[],viTri:position,srv:{vt:{...position,t:Date.now(),credit:0}}};
  if(trip)hero.pld=trip;DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').run(JSON.stringify(hero));cid=DB.raw.prepare('SELECT id FROM characters').get().id;stream=issueDrinkStream(hero,cid).stream;write(hero);
}
const packet=(extra={})=>({cid,stream,seq:(read().srv.travel?.streams?.[stream]?.seq??0)+1,from:read().viTri.z,epoch:read().srv.travelEpoch??0,...extra});
const call=async body=>{const r=await chayCoThu({env,nd:{id:1,ten:'ferryreplay'},request:new Request('https://ferry.test',{method:'POST',body:JSON.stringify({o:0,...body})})},pld);return {status:r.status,...await r.json()};};
const check=async(name,test)=>{try{await test();console.log('PASS '+name);}catch(error){failures++;console.error('FAIL '+name+': '+error.message);}finally{DB.raw.exec('DROP TRIGGER IF EXISTS fail_ferry');}};
await check('boarding lost response replays one fare and one transfer',async()=>{
  reset();const body={viec:'di',ben:0,trip:null,intent:packet()};assert.equal((await call(body)).status,200);const first=read();assert.equal((await call(body)).status,200);assert.deepEqual(read(),first);assert.equal(first.gold,10000-GH.pld.gia);assert.equal(first.srv.travelEpoch,1);
  assert.equal((await call({...body,ben:1})).status,409);assert.deepEqual(read(),first);
});
await check('old cancellation cannot cancel a new trip, even using a current epoch',async()=>{
  reset();await call({viec:'di',ben:0,trip:null,intent:packet()});const tripA=read().pld.id,cancel={viec:'huy',trip:tripA,intent:packet()};assert.equal((await call(cancel)).status,200);
  assert.equal((await call({viec:'di',ben:0,trip:null,intent:packet()})).status,200);const tripB=read();assert.notEqual(tripB.pld.id,tripA);
  assert.equal((await call(cancel)).status,409);assert.deepEqual(read(),tripB);
  assert.equal((await call({viec:'huy',trip:tripA,intent:packet()})).status,409);assert.deepEqual(read(),tripB);
});
await check('a last receipt on another stream acknowledges without returning to its old shore',async()=>{
  reset();await call({viec:'di',ben:0,trip:null,intent:packet()});const cancel={viec:'huy',trip:read().pld.id,intent:packet()};await call(cancel);
  const hero=read();stream=issueDrinkStream(hero,cid).stream;write(hero);await call({viec:'di',ben:0,trip:null,intent:packet()});const tripB=read(),replay=await call(cancel);
  assert.equal(replay.status,200);assert.equal(replay.di.z,tripB.viTri.z);assert.deepEqual(read(),tripB);
});
await check('mature arrival and north return replay without another transfer or fare',async()=>{
  reset(337,D.thuyen[0],{id:crypto.randomUUID(),bd:Date.now()-(GH.pld.capBo+1)*60000,ben:0});const cap={viec:'cap',trip:read().pld.id,intent:packet()};assert.equal((await call(cap)).status,200);const arrived=read();assert.equal((await call(cap)).status,200);assert.deepEqual(read(),arrived);
  const hero=read(),p=movementLanding(D.bac,...D.ben.bac[0]);hero.viTri=p;hero.srv.vt={...p,t:Date.now(),credit:0};write(hero);
  const back={viec:'ve',ben:0,trip:null,intent:packet()};assert.equal((await call(back)).status,200);const returned=read();assert.equal((await call(back)).status,200);assert.deepEqual(read(),returned);assert.equal(returned.gold,10000-GH.pld.gia);
});
await check('early arrival acknowledges a no-op without refilling movement credit',async()=>{
  reset(337,D.thuyen[0],{id:crypto.randomUUID(),bd:Date.now(),ben:0});const body={viec:'cap',trip:read().pld.id,intent:packet()},before=read(),result=await call(body);
  assert.equal(result.status,200);assert.equal(result.travel.moved,false);assert.deepEqual(read().srv.vt,before.srv.vt);assert.equal(read().srv.travelEpoch,undefined);assert.equal(read().srv.travel.streams[stream].seq,1);const saved=read(),replay=await call(body);assert.equal(replay.status,200);assert.equal(replay.travel.moved,false);assert.equal(replay.travel.effectEpoch,0);assert.deepEqual(read(),saved);
});
await check('no-op boat recovery and stale-ticket cleanup keep their replay effect',async()=>{
  for(const [zone,at,viec]of [[337,D.thuyen[0],'recover'],[53,[7548,3966],'huy']]){
    reset(zone,at,{id:crypto.randomUUID(),bd:Date.now(),ben:0});const body={viec,trip:read().pld.id,intent:packet()},before=read();assert.equal((await call(body)).travel.moved,false);const saved=read(),replay=await call(body);assert.equal(replay.status,200);assert.equal(replay.travel.moved,false);assert.equal(replay.travel.effectEpoch,0);assert.deepEqual(read(),saved);assert.deepEqual(read().srv.vt,before.srv.vt);
  }
});
await check('unsigned transfer rejects but read-only legacy query offers signed recovery',async()=>{
  reset();const before=read();assert.equal((await call({viec:'di',ben:0})).status,409);assert.deepEqual(read(),before);
  reset(D.nam,D.ben.nam[0],{bd:Date.now(),ben:0});const paid=read(),query=await call({viec:'mo'});assert.equal(query.status,200);assert.deepEqual(read(),paid);assert.equal(query.recover.viec,'recover');assert.ok(query.trip);
  const body={viec:'recover',trip:query.trip,intent:packet()};assert.equal((await call(body)).status,200);const recovered=read();assert.equal(recovered.viTri.z,337);assert.equal(recovered.gold,paid.gold);assert.equal(recovered.pld.bd,paid.pld.bd);assert.equal((await call(body)).status,200);assert.deepEqual(read(),recovered);
});
await check('failed character write rolls back fare position epoch and receipt together',async()=>{
  reset();const body={viec:'di',ben:0,trip:null,intent:packet()},before=read();DB.raw.exec("CREATE TRIGGER fail_ferry BEFORE UPDATE OF data ON characters BEGIN SELECT RAISE(ABORT,'ferry replay rollback'); END;");await assert.rejects(()=>call(body),/ferry replay rollback/);assert.deepEqual(read(),before);DB.raw.exec('DROP TRIGGER fail_ferry');assert.equal((await call(body)).status,200);assert.equal((await call(body)).status,200);assert.equal(read().gold,10000-GH.pld.gia);
});
await check('forced same-intent CAS conflict retries into the winner receipt',async()=>{
  reset();const body={viec:'di',ben:0,trip:null,intent:packet()},batch=DB.batch,prepare=DB.prepare;let injected=false,reads=0,winner;
  DB.prepare=query=>{if(query==='SELECT id,data,ver FROM characters WHERE user_id = ? AND slot = ?')reads++;return prepare(query);};
  DB.batch=async commands=>{if(!injected){injected=true;assert.equal((await call(body)).status,200);winner=read();}return batch(commands);};
  try{const result=await call(body);assert.equal(result.status,200);assert.equal(result.travel.replay,true);assert.equal(reads,3,'outer read, injected winner read and losing handler retry');assert.deepEqual(read(),winner);assert.equal(read().gold,10000-GH.pld.gia);assert.equal(read().srv.travelEpoch,1);assert.equal(read().srv.travel.streams[stream].seq,1);}finally{DB.batch=batch;DB.prepare=prepare;}
});
await check('malformed JSON shapes fail before any character effect on both endpoints',async()=>{
  reset();const before=read();
  for(const handler of [pld,travel])for(const value of [null,[],true,'invalid']){
    const response=await chayCoThu({env,nd:{id:1,ten:'ferryreplay'},request:new Request('https://ferry.test',{method:'POST',body:JSON.stringify(value)})},handler);assert.equal(response.status,400);assert.deepEqual(read(),before);
  }
});
await check('orphan or malformed boat recovery cannot heal a marked-dead character or charge a fare',async()=>{
  for(const value of [undefined,{bd:'broken',ben:99},true]){
    reset(338,D.thuyen[0],value);const hero=read();hero.srv.chet=1;hero.srv.mau={hp:0,mp:15,t:Date.now()};write(hero);
    const before=read(),query=await call({viec:'lich'});assert.equal(query.status,200);assert.ok(query.recover);assert.deepEqual(read(),before);
    const body={...query.recover,intent:packet()};assert.equal((await call(body)).status,200);const recovered=read();assert.equal(recovered.viTri.z,D.nam);assert.equal(recovered.gold,before.gold);assert.equal(recovered.srv.mau.hp,0);assert.equal(recovered.srv.chet,1);assert.equal(recovered.pld,undefined);
    assert.equal((await call(body)).status,200);assert.deepEqual(read(),recovered);
  }
});
process.exitCode=failures?1:0;
