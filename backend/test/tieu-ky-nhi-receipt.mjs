import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeDB} from './d1shim.mjs';
import {queueRoomRewards,sealRoomRewardSnapshot} from '../src/room-reward-budget.js';
import {flushRoomRewards,claimRoomRewards,roomRewardSchema} from '../src/room-rewards.js';
import DATA from '../src/tieu-ky-nhi.json';
import {qcEvent,loadQc} from '../src/phong/qc-storage.js';

const db=makeDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));
await db.prepare('INSERT INTO users(id,ten,muoi,bam) VALUES(1,?,?,?)').bind('quest','test','test').run();
const base={lvl:30,exp:123,gold:456,bag:[],taskPc:{1003:30,1002:20}};
await db.prepare('INSERT INTO characters(id,user_id,slot,data) VALUES(11,1,0,?)').bind(JSON.stringify(base)).run();
const env={REALM_COMPAT:'1',DB:{raw:db}};
const owner={uid:1,o:0,characterId:11};
const award={account:'quest',owner,kind:'tieuKyNhi',zone:90,kn:0};
const read=async()=>JSON.parse((await db.prepare('SELECT data FROM characters WHERE id = 11').first()).data);
const save=hero=>db.prepare('UPDATE characters SET data = ? WHERE id = 11').bind(JSON.stringify(hero)).run();
const room=()=>({env:{DB:db}});

// No EXP is required to carry a server-authoritative quest death result.
const ph=room();
assert.equal(queueRoomRewards(ph,'qcCho',[award]),true,'quest death with zero EXP must be accepted');
assert.equal(ph.qcCho.get('quest').kn,0);
const receipt=ph.qcCho.get('quest')._grants[0];
assert.equal(receipt.characterId,11);
sealRoomRewardSnapshot(ph,'qcCho');
const snapshot=structuredClone(ph.qcCho);
await flushRoomRewards(ph);
assert.equal(ph.qcCho.get('quest')._grants.length,0);
let result=await claimRoomRewards(env,1,0);
assert.deepEqual(await read(),{...base,taskPc:{1003:40,1002:20}});
assert.deepEqual(result.output.tieuKyNhi,{kn:0,tin:[DATA.message],events:[{kind:'tieuKyNhi',tin:[DATA.message],kn:0}]});
assert.equal(await claimRoomRewards(env,1,0),null,'same receipt cannot be claimed twice');

// Durable replay after a successful D1 write must retain the original receipt ID.
ph.qcCho=snapshot;
await flushRoomRewards(ph);
assert.equal(await claimRoomRewards(env,1,0),null);
assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM room_rewards').first()).n,1);

// Native team eligibility is checked independently on each recipient at claim.
for(const stage of [0,20,40,50]){
 await save({...base,taskPc:{1003:stage}});
 const next=room();
 assert.equal(queueRoomRewards(next,'qcCho',[award]),true);
 await flushRoomRewards(next);
 result=await claimRoomRewards(env,1,0);
 assert.deepEqual(await read(),{...base,taskPc:{1003:stage}});
 assert.deepEqual({...result.output},{});
}

// Unknown zero-EXP kinds, chosen stage/reward metadata and weak owners are invalid.
for(const change of [
 {kind:'qcKq'},{kind:'snThuong'},{kind:'mcvKq'},{kind:'unknown'},
 {zone:179},{kn:1},{kn:-1},{metadata:{after:99}},
 {owner:{uid:1,o:0}},{owner:{uid:1,o:3,characterId:11}},
 {owner:{uid:0,o:0,characterId:11}},
]){
 const invalid=room();
 assert.equal(queueRoomRewards(invalid,'qcCho',[{...award,...change}]),false,JSON.stringify(change));
 assert.equal(invalid.qcCho,undefined,'invalid award must leave queue unchanged');
}

// A zero-EXP quest event cannot turn a persisted ordinary grant into a quest.
await roomRewardSchema(db);
await db.prepare('INSERT INTO room_rewards(id,user_id,slot,character_id,zone,exp,payload) VALUES(?,?,?,?,?,?,?)')
 .bind('tampered',1,0,11,179,0,JSON.stringify({kind:'tieuKyNhi',tin:[]})).run();
await assert.rejects(claimRoomRewards(env,1,0),/invalid.*quest/);
assert.equal((await db.prepare('SELECT claimed FROM room_rewards WHERE id = ?').bind('tampered').first()).claimed,0);
await db.prepare('DELETE FROM room_rewards WHERE id = ?').bind('tampered').run();

// Atomic CAS conflict rolls back task transition and receipt claim together.
await save(base);
const conflict=room();queueRoomRewards(conflict,'qcCho',[award]);await flushRoomRewards(conflict);
const row=await db.prepare('SELECT id,data,ver FROM characters WHERE id = 11').first();
await save({...base,gold:789});
await assert.rejects(claimRoomRewards(env,1,0,{row,hero:JSON.parse(row.data),persist:true}));
assert.equal((await read()).taskPc[1003],30);
assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM room_rewards WHERE claimed = 0').first()).n,1);
await claimRoomRewards(env,1,0);
assert.deepEqual(await read(),{...base,gold:789,taskPc:{1003:40,1002:20}});

// Character replacement quarantines a pending receipt instead of crediting the slot.
const replaced=room();queueRoomRewards(replaced,'qcCho',[award]);
await db.prepare('DELETE FROM characters WHERE id = 11').run();
await db.prepare('INSERT INTO characters(id,user_id,slot,data) VALUES(12,1,0,?)').bind(JSON.stringify(base)).run();
await flushRoomRewards(replaced);
assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM room_reward_quarantine').first()).n,1);
assert.equal(await claimRoomRewards(env,1,0),null);

// Ordinary EXP receipts preserve their existing behavior.
const ordinary=room();
assert.equal(queueRoomRewards(ordinary,'qcCho',[{...award,owner:{...owner,characterId:12},kind:'qcKq',kn:10}]),true);
await flushRoomRewards(ordinary);
result=await claimRoomRewards(env,1,0);
assert.equal(result.hero.exp,base.exp+10);
assert.equal(result.hero.taskPc[1003],30);

// A zero-EXP receipt must survive durable storage even though its total EXP is 0.
const store={rows:new Map(),alarm:null,fail:false,
 async list(){return structuredClone(this.rows);},
 async transaction(fn){
  const next=structuredClone(this.rows);let alarm=this.alarm;
  await fn({put:async(k,v)=>next.set(k,structuredClone(v)),delete:async k=>next.delete(k),setAlarm:async t=>{alarm=t;},deleteAlarm:async()=>{alarm=null;}});
  if(this.fail)throw Error('storage-failed');
  this.rows=next;this.alarm=alarm;
 }
};
const durable=()=>({...room(),state:{storage:store},socks:new Set()});
const actor=durable(),pinned={...award,owner:{...owner,characterId:12}};
await loadQc(actor);
store.fail=true;
await assert.rejects(qcEvent(actor,()=>queueRoomRewards(actor,'qcCho',[pinned])),/storage-failed/);
assert.equal(actor.qcCho.size,0);
assert.equal(store.rows.size,0);
store.fail=false;
await qcEvent(actor,()=>queueRoomRewards(actor,'qcCho',[pinned]));
assert.ok(store.alarm>Date.now(),'pending zero-EXP receipt schedules retry');
const cold=durable();await loadQc(cold);
assert.equal(cold.qcCho.get('quest')._grants.length,1);
assert.equal(cold.qcCho.get('quest')._grants[0]._sealed,true);
await qcEvent(cold,()=>{},{publish:true});
assert.equal(store.alarm,null);
await claimRoomRewards(env,1,0);
const afterCold=JSON.parse((await db.prepare('SELECT data FROM characters WHERE id = 12').first()).data);
assert.equal(afterCold.taskPc[1003],40);
assert.equal(afterCold.exp,base.exp+10);
console.log('OK Tiểu Kỳ Nhi zero-EXP receipt/source stage/replay/CAS/quarantine/ordinary EXP');
