import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {qcEvent,qcAlarm,loadQc,sendQc,QC_RETRY_LIMITS} from '../src/phong/qc-storage.js';
import {queueRoomReward,roomRewardSchema} from '../src/room-rewards.js';
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));
DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'alarmqc','fixture','fixture'); INSERT INTO characters(user_id,slot,data) VALUES(1,0,'{\"lvl\":75,\"exp\":0}')");await roomRewardSchema(DB);
const owner={uid:1,o:0,characterId:1,lvl:75,tk:'alarmqc',ten:'Hero',zone:319};
function storage(){return {rows:new Map(),alarm:null,alarmWrites:0,fail:false,lose:false,failAlarm:false,async list(){return structuredClone(this.rows);},async transaction(fn){const rows=structuredClone(this.rows),self=this;let alarm=this.alarm;await fn({async put(k,v){rows.set(k,structuredClone(v));},async delete(k){rows.delete(k);},async setAlarm(at){if(self.failAlarm)throw Error('alarm store fail');self.alarmWrites++;alarm=at;},async deleteAlarm(){self.alarmWrites++;alarm=null;}});if(this.fail)throw Error('store fail');this.rows=rows;this.alarm=alarm;if(this.lose){this.lose=false;throw Error('lost ack');}}};}
function room(store){const sent=[],sock={...owner,ws:{send:m=>sent.push(m)}};return {state:{storage:store},env:{DB},sent,sock,socks:new Set([sock])};}
function kill(ph){ph.qc=new Map([[319,{seq:1,t:100,mobs:new Map()}]]);assert.ok(queueRoomReward(ph,'qcCho','alarmqc',owner,'qcKq',319,10,['earned']));sendQc(ph,ph.sock,'dead');}
let now=1000000,failed=0;const wall=Date.now,logger=console.error;Date.now=()=>now;
async function test(name,fn){DB.raw.exec('DROP TRIGGER IF EXISTS fail_alarm_publish; DELETE FROM room_rewards');now=1000000;try{await fn();console.log('PASS',name);}catch(e){failed++;logger('FAIL',name,e.message);}}
try{
 await test('retry alarm and pending receipt commit atomically before death output',async()=>{
  const store=storage(),ph=room(store);ph.sock.ws.send=()=>assert.equal(store.alarm,now+QC_RETRY_LIMITS.baseMs);await qcEvent(ph,()=>kill(ph));assert.ok(store.rows.has('qc:retry:state'));
  const bad=storage(),other=room(bad);bad.fail=true;await assert.rejects(()=>qcEvent(other,()=>kill(other)),/store fail/);assert.equal(bad.alarm,null);assert.equal(bad.rows.size,0);assert.deepEqual(other.sent,[]);
 });
 await test('traffic cannot postpone a pending retry or write its alarm on every hit',async()=>{
  const store=storage(),ph=room(store);await qcEvent(ph,()=>kill(ph));const at=store.alarm,writes=store.alarmWrites;now+=1000;await qcEvent(ph,()=>{});assert.equal(store.alarm,at);assert.equal(store.alarmWrites,writes);
 });
 await test('idle failures retain the receipt and persist capped exponential backoff across reloads',async()=>{
  const store=storage();let ph=room(store);await qcEvent(ph,()=>kill(ph));const id=ph.qcCho.get('alarmqc')._grants[0].id;
  DB.raw.exec("CREATE TRIGGER fail_alarm_publish BEFORE INSERT ON room_rewards BEGIN SELECT RAISE(ABORT,'publish fail'); END");console.error=()=>{};
  try{for(let i=1;i<=20;i++){now=store.alarm;await qcAlarm(ph);assert.equal(store.alarm-now,Math.min(QC_RETRY_LIMITS.maxMs,QC_RETRY_LIMITS.baseMs*2**Math.min(i,QC_RETRY_LIMITS.maxAttempt)));ph=room(store);await loadQc(ph);assert.equal(ph.qcCho.get('alarmqc')._grants[0].id,id);assert.ok(ph.qcRetry.attempt<=QC_RETRY_LIMITS.maxAttempt);}}
  finally{console.error=logger;}assert.equal(DB.raw.prepare('SELECT COUNT(*) n FROM room_rewards').get().n,0);
 });
 await test('successful alarm publication cancels retry and duplicate delivery does no D1 work',async()=>{
  const store=storage(),ph=room(store);await qcEvent(ph,()=>kill(ph));now=store.alarm;await qcAlarm(ph);assert.equal(store.alarm,null);assert.ok(!store.rows.has('qc:retry:state'));assert.equal(DB.raw.prepare('SELECT SUM(exp) n FROM room_rewards').get().n,10);
  const prepare=DB.prepare;let queries=0;DB.prepare=sql=>{queries++;return prepare(sql);};try{await qcAlarm(ph);}finally{DB.prepare=prepare;}assert.equal(queries,0);
 });
 await test('alarm-storage failure cannot accept a kill without scheduled recovery',async()=>{
  const store=storage(),ph=room(store);store.failAlarm=true;await assert.rejects(()=>qcEvent(ph,()=>kill(ph)),/alarm store fail/);assert.equal(store.rows.size,0);assert.equal(store.alarm,null);assert.deepEqual(ph.sent,[]);
 });
 await test('a lost initial commit acknowledgement leaves recovery scheduled with the same receipt',async()=>{
  const store=storage(),ph=room(store);store.lose=true;await assert.rejects(()=>qcEvent(ph,()=>kill(ph)),/lost ack/);assert.ok(store.alarm);now=store.alarm;await qcAlarm(ph);assert.equal(DB.raw.prepare('SELECT SUM(exp) n FROM room_rewards').get().n,10);assert.equal(store.alarm,null);
 });
 await test('loading an older pending snapshot installs a durable retry schedule',async()=>{
  const store=storage(),ph=room(store);await qcEvent(ph,()=>kill(ph));store.rows.delete('qc:retry:state');store.alarm=null;
  const next=room(store);await loadQc(next);assert.equal(store.alarm,now+QC_RETRY_LIMITS.baseMs);assert.ok(next.qcRetry);
 });
 await test('early duplicate alarm preserves the future deadline without publishing',async()=>{
  const store=storage(),ph=room(store);await qcEvent(ph,()=>kill(ph));const at=store.alarm;store.alarm=null;await qcAlarm(ph);assert.equal(store.alarm,at);assert.equal(DB.raw.prepare('SELECT COUNT(*) n FROM room_rewards').get().n,0);
 });
}finally{Date.now=wall;console.error=logger;DB.raw.close();}
if(failed)process.exitCode=1;
