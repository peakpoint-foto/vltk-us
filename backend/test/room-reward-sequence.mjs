import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';
import {makeStrictDB} from './strict-db.mjs';
import {qcEvent,loadQc} from '../src/phong/qc-storage.js';
import {queueRoomReward,roomRewardSchema,flushRoomRewards} from '../src/room-rewards.js';
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));await roomRewardSchema(DB);
DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'sequence','fixture','fixture'); INSERT INTO characters(id,user_id,slot,data) VALUES(1,1,0,'{}')");
const owner={uid:1,o:0,characterId:1,tk:'sequence',ten:'Hero'};
const id='a'.repeat(64),producer='combat:'+id;
function storage(){return {rows:new Map(),fail:false,lose:false,async list(){return structuredClone(this.rows);},async transaction(fn){const rows=structuredClone(this.rows);await fn({put:async(k,v)=>rows.set(k,structuredClone(v)),delete:async k=>rows.delete(k),setAlarm:async()=>{},deleteAlarm:async()=>{}});if(this.fail)throw Error('store fail');this.rows=rows;if(this.lose){this.lose=false;throw Error('lost ack');}}};}
const room=(store=storage(),source=id)=>({state:{id:{toString:()=>source},storage:store},env:{DB},socks:new Set()});
const add=(ph,map='qcCho',kind='qcKq',amount=10)=>{assert.ok(queueRoomReward(ph,map,'sequence',owner,kind,319,amount));};
const grant=(ph,map='qcCho')=>ph[map].get('sequence')._grants[0];
let failures=0;
async function test(name,fn){DB.raw.exec('DROP TRIGGER IF EXISTS fail_position; DELETE FROM room_reward_positions; DELETE FROM room_rewards; DELETE FROM room_reward_quarantine; DELETE FROM room_reward_checkpoints');try{await fn();console.log('PASS',name);}catch(error){failures++;console.error('FAIL',name,error.message);}}
try{
 await test('one durable counter assigns all three reward sources and resumes after reload',async()=>{
  const ph=room();await qcEvent(ph,()=>{add(ph);add(ph,'snCho','snThuong');add(ph,'mcvCho','mcvKq');});
  assert.deepEqual(ph.qcReceiptState,{producer,sequence:3});assert.deepEqual(['qcCho','snCho','mcvCho'].map(map=>[grant(ph,map).producer,grant(ph,map).sequence]),[[producer,1],[producer,2],[producer,3]]);
  assert.equal(ph.state.storage.rows.get('qc:receiptState:source').value.sequence,3);
  const next=room(ph.state.storage);await loadQc(next);await qcEvent(next,()=>add(next));assert.equal(next.qcReceiptState.sequence,4);assert.equal(next.qcCho.get('sequence')._grants[1].sequence,4);
 });
 await test('failed commit restores counter and grants while ambiguous acknowledgement reloads paid sequence',async()=>{
  const ph=room();await qcEvent(ph,()=>{});ph.state.storage.fail=true;await assert.rejects(()=>qcEvent(ph,()=>add(ph)),/store fail/);assert.equal(ph.qcReceiptState.sequence,0);assert.equal(ph.qcCho?.size||0,0);
  ph.state.storage.fail=false;ph.state.storage.lose=true;await assert.rejects(()=>qcEvent(ph,()=>add(ph)),/lost ack/);await qcEvent(ph,()=>add(ph));assert.equal(ph.qcReceiptState.sequence,2);assert.deepEqual(ph.qcCho.get('sequence')._grants.map(g=>g.sequence),[1,2]);
 });
 await test('source identity and duplicate or out-of-range positions fail closed',async()=>{
  const ph=room();await qcEvent(ph,()=>add(ph));const wrong=room(ph.state.storage,'b'.repeat(64));await assert.rejects(()=>qcEvent(wrong,()=>{}),/receipt-source/);
  await assert.rejects(()=>qcEvent(ph,()=>{add(ph,'snCho','snThuong');Object.assign(grant(ph,'snCho'),{producer,sequence:1});}),/receipt-sequence/);
  await assert.rejects(()=>qcEvent(ph,()=>{grant(ph).sequence=2;}),/receipt-sequence/);
  assert.equal(grant(ph).sequence,1);assert.equal(ph.snCho?.size||0,0);
 });
 await test('receipt and producer position publish in one atomic D1 batch',async()=>{
  const ph=room();await qcEvent(ph,()=>add(ph));DB.raw.exec("CREATE TRIGGER fail_position BEFORE INSERT ON room_reward_positions BEGIN SELECT RAISE(ABORT,'position fail'); END");
  await assert.rejects(()=>qcEvent(ph,()=>{},{publish:true}),/position fail/);assert.equal(DB.raw.prepare('SELECT COUNT(*) n FROM room_rewards').get().n,0);assert.equal(ph.qcCho.get('sequence')._grants.length,1);
  DB.raw.exec('DROP TRIGGER fail_position');await qcEvent(ph,()=>{},{publish:true});assert.equal(DB.raw.prepare('SELECT COUNT(*) n FROM room_rewards').get().n,1);
  const position=DB.raw.prepare('SELECT producer,sequence,published_at FROM room_reward_positions').get();assert.equal(position.producer,producer);assert.equal(position.sequence,1);assert.ok(position.published_at>0);
 });
 await test('a different receipt cannot reuse an existing producer sequence',async()=>{
  const ph=room();await qcEvent(ph,()=>add(ph));await flushRoomRewards(ph);const other=room();await qcEvent(other,()=>add(other));await assert.rejects(()=>qcEvent(other,()=>{},{publish:true}),/UNIQUE/);
  assert.equal(DB.raw.prepare('SELECT COUNT(*) n FROM room_rewards').get().n,1);assert.equal(other.qcCho.get('sequence')._grants.length,1);
 });
 await test('lost D1 batch acknowledgement preserves one receipt, position and publication time',async()=>{
  const ph=room();await qcEvent(ph,()=>add(ph));const batch=DB.batch;let lost=false;
  DB.batch=async commands=>{const result=await batch(commands);if(!lost&&commands.some(c=>c._sql?.includes('INSERT INTO room_reward_positions'))){lost=true;throw Error('lost D1 batch ack');}return result;};
  try{await assert.rejects(()=>qcEvent(ph,()=>{},{publish:true}),/lost D1 batch ack/);}finally{DB.batch=batch;}
  assert.ok(lost);assert.equal(grant(ph).sequence,1);const time=DB.raw.prepare('SELECT published_at FROM room_reward_positions').get().published_at;
  const next=room(ph.state.storage);await qcEvent(next,()=>{},{publish:true});assert.equal(next.qcCho.get('sequence')._grants.length,0);
  assert.equal(DB.raw.prepare('SELECT COUNT(*) n FROM room_rewards').get().n,1);assert.deepEqual(DB.raw.prepare('SELECT sequence,published_at FROM room_reward_positions').all().map(r=>({...r})),[{sequence:1,published_at:time}]);
 });
 await test('replayed receipt requires matching producer position and keeps the original timestamp',async()=>{
  const ph=room();await qcEvent(ph,()=>add(ph));const saved=structuredClone(ph.qcCho);await qcEvent(ph,()=>{},{publish:true});const time=DB.raw.prepare('SELECT published_at FROM room_reward_positions').get().published_at;
  ph.qcCho=structuredClone(saved);await qcEvent(ph,()=>{},{publish:true});assert.equal(DB.raw.prepare('SELECT COUNT(*) n FROM room_rewards').get().n,1);assert.equal(DB.raw.prepare('SELECT published_at FROM room_reward_positions').get().published_at,time);
  ph.qcCho=structuredClone(saved);grant(ph).producer='combat:'+'b'.repeat(64);await assert.rejects(()=>flushRoomRewards(ph),/receipt-position/);assert.equal(ph.qcCho.get('sequence')._grants.length,1);
 });
 await test('legacy receipts stay unpositioned and migration is additive and repeatable',async()=>{
  const ph={env:{DB}};add(ph);await flushRoomRewards(ph);assert.equal(DB.raw.prepare('SELECT COUNT(*) n FROM room_reward_positions').get().n,0);
  const sql=readFileSync(fileURLToPath(new URL('../../portal/migrations/0010_room_reward_positions.sql',import.meta.url)),'utf8');DB.raw.exec('DROP TABLE room_reward_positions');DB.raw.exec(sql);DB.raw.exec(sql);assert.equal(DB.raw.prepare('SELECT COUNT(*) n FROM room_rewards').get().n,1);
  const columns=DB.raw.prepare('PRAGMA table_info(room_reward_positions)').all().map(row=>row.name);assert.deepEqual(columns,['receipt_id','producer','sequence','published_at']);
  assert.throws(()=>DB.raw.prepare('INSERT INTO room_reward_positions(receipt_id,producer,sequence,published_at) VALUES(NULL,?,1,0)').run(producer),/NOT NULL/);
 });
 await test('malformed controls, partial positions and counter regression cannot reset the source',async()=>{
  await assert.rejects(()=>qcEvent(room(storage(),'bad-id'),()=>{}),/receipt-source/);
  const ph=room();await qcEvent(ph,()=>add(ph),{publish:true});await assert.rejects(()=>qcEvent(ph,()=>{ph.qcReceiptState.sequence=0;}),/receipt-(sequence|checkpoint)/);
  for(const value of [null,[],{producer,sequence:-1},{producer,sequence:1.5}]){
   const store=storage();store.rows.set('qc:receiptState:source',{v:1,type:'receiptState',value});await assert.rejects(()=>loadQc(room(store)),/receipt-sequence/);
  }
  await assert.rejects(()=>qcEvent(ph,()=>{add(ph);grant(ph).sequence=2;}),/receipt-position/);
  const legacy={state:{storage:storage()},env:{DB}};await qcEvent(legacy,()=>add(legacy));assert.equal(legacy.qcReceiptState,undefined);assert.equal(grant(legacy).sequence,undefined);
 });
 await test('exhausted sequence cannot silently reset or accept a new grant',async()=>{
  const ph=room();await qcEvent(ph,()=>{});await qcEvent(ph,()=>{ph.qcReceiptState.sequence=Number.MAX_SAFE_INTEGER;});await assert.rejects(()=>qcEvent(ph,()=>add(ph)),/receipt-sequence/);assert.equal(ph.qcCho?.size||0,0);
 });
}finally{DB.raw.close();}
if(failures)process.exitCode=1;
