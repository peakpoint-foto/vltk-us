import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeDB} from './d1shim.mjs';
import {XungDot} from '../src/nguyentu.js';
import {payPrivateCastPacket} from '../src/private-cast-payment.js';
const owner={uid:1,slot:0,characterId:10,zone:145};
let wall=200000,realNow=Date.now;Date.now=()=>wall;
try{
 async function fixture(){
  const db=makeDB(fileURLToPath(new URL('../schema.sql',import.meta.url))),env={REALM_COMPAT:'1',DB:db,PRIVATE_FARM_V2:'1'};
  await db.prepare('INSERT INTO users(id,ten,muoi,bam) VALUES(1,?,?,?)').bind('cast_fixture','salt','hash').run();
  const hero={lvl:100,start:{eng:1000},skills:{10:1,19:1,20:1,29:1,75:1},srv:{privateFarmV2:1,privateFarmBossV2:1,vt:{z:145,x:100,y:100,c:0,t:wall},mau:{hp:100,mp:1000,t:wall}},viTri:{z:145,x:100,y:100}};
  await db.prepare('INSERT INTO characters(id,user_id,slot,data) VALUES(10,1,0,?)').bind(JSON.stringify(hero)).run();
  const read=async()=>JSON.parse((await db.prepare('SELECT data FROM characters WHERE user_id=? AND slot=?').bind(1,0).first()).data),save=h=>db.prepare('UPDATE characters SET data=? WHERE id=10').bind(JSON.stringify(h)).run();
  return{db,env,hero,read,save};
 }
 const packet=(skills=[10],seq=1,stream=crypto.randomUUID())=>({stream,seq,hash:'a'.repeat(64),skills});
 const f=await fixture(),p=packet([10,29]),paid=await payPrivateCastPacket(f.env,owner,p);
 assert.equal(paid.casts.length,2);assert.equal(new Set(paid.casts.map(c=>c.id)).size,2);assert.equal(paid.casts[0].skill,10);assert.equal(paid.casts[0].cost,2);assert.equal(paid.casts[1].costType,2);
 assert.equal((await f.read()).srv.mau.mp,998);assert.equal((await f.read()).srv.mau.hp,98);
 const before=await f.read();assert.deepEqual(await payPrivateCastPacket(f.env,owner,p),paid);assert.deepEqual(await f.read(),before,'payment replay never changes resources or versioned receipt');
 paid.casts[0].cost=999;assert.equal((await payPrivateCastPacket(f.env,owner,p)).casts[0].cost,2,'receipt result is detached');
 for(const changed of [{...p,hash:'b'.repeat(64)},{...p,skills:[29,10]}])await assert.rejects(payPrivateCastPacket(f.env,owner,changed),/private-cast-payload-mismatch/);
 // Separate casts batched together each pay; targets do not appear in the payment intent.
 const multi=await payPrivateCastPacket(f.env,owner,packet([10,10,10],2,p.stream));assert.equal(multi.casts.length,3);assert.equal((await f.read()).srv.mau.mp,992);
 const cooldown=await fixture(),cp=packet([20]);await payPrivateCastPacket(cooldown.env,owner,cp);const cb=await cooldown.read();
 for(const next of [packet([20],2,cp.stream),packet([20],1)]){await assert.rejects(payPrivateCastPacket(cooldown.env,owner,next),/private-cast-cooldown/);assert.deepEqual(await cooldown.read(),cb);}
 wall+=3000;const ch=await cooldown.read();ch.srv.vt.t=wall;await cooldown.save(ch);await payPrivateCastPacket(cooldown.env,owner,packet([20],2,cp.stream));
 const atomic=await fixture(),ab=await atomic.read();await assert.rejects(payPrivateCastPacket(atomic.env,owner,packet([10,20,20])),/private-cast-cooldown/);assert.deepEqual(await atomic.read(),ab,'later rejection rolls back every earlier projected cast');
 for(const patch of [{hp:2,mp:0},{hp:2,mp:1000},{hp:100,mp:0},{hp:100,mp:NaN}]){
  const q=await fixture(),h=await q.read();h.srv.mau={...h.srv.mau,...patch};await q.save(h);const before=await q.read();
  await assert.rejects(payPrivateCastPacket(q.env,owner,packet(patch.mp===1000?[29]:[10])),/private-cast-resource/);assert.deepEqual(await q.read(),before);
 }
 for(const intent of [{...packet(),targets:[1]},packet([]),packet(Array(17).fill(10)),{...packet(),seq:0},{...packet(),hash:'x'},packet([99999]),packet(['10'])])await assert.rejects(payPrivateCastPacket(f.env,owner,intent));
 const malformed=await fixture(),mh=await malformed.read();mh.srv.privateCastPayments={v:999};await malformed.save(mh);await assert.rejects(payPrivateCastPacket(malformed.env,owner,packet()),/private-cast-ledger-invalid/);
 for(const patch of [h=>h.srv.vt.c=1,h=>h.viTri.z=53,h=>h.srv.chet={luc:wall},h=>h.srv.privateFarmBossV2=999]){
  const q=await fixture(),h=await q.read();patch(h);await q.save(h);const before=await q.read();await assert.rejects(payPrivateCastPacket(q.env,owner,packet()));assert.deepEqual(await q.read(),before);
 }
 // CAS conflict must not overwrite another writer or silently report payment.
 const race=await fixture(),prepare=race.db.prepare.bind(race.db);let mutate=true;
 race.db.prepare=sql=>{const st=prepare(sql);if(!sql.startsWith('UPDATE characters SET data = ?'))return st;return{bind(...args){const b=st.bind(...args);return{async run(){if(mutate){mutate=false;const h=await race.read();h.gold=123;await race.save(h);}return b.run();}};}};};
 const rp=packet();await assert.rejects(payPrivateCastPacket(race.env,owner,rp),XungDot);assert.equal((await race.read()).srv.mau.mp,1000);assert.equal((await race.read()).gold,123);await payPrivateCastPacket(race.env,owner,rp);assert.equal((await race.read()).srv.mau.mp,998);
 // An ambiguous D1 commit retries the original proof, without a second payment.
 const lost=await fixture(),lp=packet(),original=lost.db.prepare.bind(lost.db);let fail=true;
 lost.db.prepare=sql=>{const st=original(sql);if(!sql.startsWith('UPDATE characters SET data = ?'))return st;return{bind(...args){const b=st.bind(...args);return{async run(){const r=await b.run();if(fail){fail=false;throw Error('response-lost');}return r;}};}};};
 await assert.rejects(payPrivateCastPacket(lost.env,owner,lp),/response-lost/);const lb=await lost.read();await payPrivateCastPacket(lost.env,owner,lp);assert.deepEqual(await lost.read(),lb);assert.equal(lb.srv.mau.mp,998);
 const disabled=await fixture();delete disabled.env.PRIVATE_FARM_V2;await assert.rejects(payPrivateCastPacket(disabled.env,owner,packet()));assert.equal((await disabled.read()).srv.mau.mp,1000);
 // The saved ledger survives new module invocations/maps/streams; clocks cannot refill it.
 const cold=await fixture(),coldPacket=packet([20]);await payPrivateCastPacket(cold.env,owner,coldPacket);wall-=500;
 await assert.rejects(payPrivateCastPacket(cold.env,owner,packet([20],2,coldPacket.stream)),/private-cast-cooldown/);wall+=500;
 const moved=await cold.read();moved.viTri.z=140;moved.srv.vt.z=140;await cold.save(moved);
 await assert.rejects(payPrivateCastPacket(cold.env,{...owner,zone:140},packet([20])),/private-cast-cooldown/);
 const evicted=await fixture(),stream=crypto.randomUUID();await payPrivateCastPacket(evicted.env,owner,packet([20],1,stream));for(let seq=2;seq<=20;seq++)await payPrivateCastPacket(evicted.env,owner,packet([10],seq,stream));
 const evictedBefore=await evicted.read();assert.equal(evictedBefore.srv.privateCastPayments.packets.length,16);
 await assert.rejects(payPrivateCastPacket(evicted.env,owner,packet([10],1,stream)),/private-cast-replay-expired/);assert.deepEqual(await evicted.read(),evictedBefore);
 await assert.rejects(payPrivateCastPacket(evicted.env,owner,packet([20],21,stream)),/private-cast-cooldown/);assert.deepEqual(await evicted.read(),evictedBefore,'evicting a payment never removes its unexpired cooldown');
 const free=await fixture(),fh=await free.read();fh.skills[445]=1;delete fh.srv.mau.mp;await free.save(fh);await payPrivateCastPacket(free.env,owner,packet([445]));assert.equal((await free.read()).srv.mau.hp,100);
 const hpBoundary=await fixture(),hh=await hpBoundary.read();hh.srv.mau.hp=3;await hpBoundary.save(hh);await payPrivateCastPacket(hpBoundary.env,owner,packet([29]));assert.equal((await hpBoundary.read()).srv.mau.hp,1);
 const cid=await fixture();await cid.db.prepare('UPDATE characters SET id=11 WHERE id=10').run();await assert.rejects(payPrivateCastPacket(cid.env,owner,packet()),/owner-mismatch/);
 const concurrent=await fixture(),same=packet(),results=await Promise.allSettled([payPrivateCastPacket(concurrent.env,owner,same),payPrivateCastPacket(concurrent.env,owner,same)]);
 for(const result of results)if(result.status==='rejected'){assert.ok(result.reason instanceof XungDot);await payPrivateCastPacket(concurrent.env,owner,same);}
 assert.equal((await concurrent.read()).srv.mau.mp,998);assert.equal((await concurrent.read()).srv.privateCastPayments.packets.length,1);
 console.log('Private prepaid casts: persisted source resource debit and cooldown, once-only packet replay, multiple casts, atomic denial, malformed ledger/intent, saved identity/mode/life, CAS concurrency and lost D1 response checked. DO cast consumption and frontend remain required.');
}finally{Date.now=realNow;}
