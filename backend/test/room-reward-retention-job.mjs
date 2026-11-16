import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';
import {makeStrictDB} from './strict-db.mjs';
import {roomRewardSchema} from '../src/room-rewards.js';
import {runRoomRewardRetention,ROOM_REWARD_RETENTION_JOB} from '../src/room-reward-retention-job.js';
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));await roomRewardSchema(DB);
DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'job','fixture','fixture'); INSERT INTO characters(id,user_id,slot,data) VALUES(1,1,0,'{\"lvl\":75,\"exp\":0}')");
const env={REALM_COMPAT:'1',DB,ROOM_REWARD_RETENTION_ENABLED:'1'},producer='combat:'+'a'.repeat(64),prepare=DB.prepare,wall=Date.now;
let now=Date.UTC(2026,10,14,12),failed=0;Date.now=()=>now;
const state=()=>DB.raw.prepare('SELECT * FROM room_reward_retention_job').get();
const count=()=>DB.raw.prepare('SELECT COUNT(*) n FROM room_rewards').get().n;
function seed(n,retained=0){DB.raw.exec('BEGIN');try{for(let i=1;i<=n;i++){const id='r'+String(i).padStart(5,'0');DB.raw.prepare('INSERT INTO room_rewards(id,user_id,slot,character_id,zone,exp,payload,claimed) VALUES(?,1,0,1,319,10,?,?)').run(id,'{"kind":"qcKq"}',i<=retained?0:1);DB.raw.prepare('INSERT INTO room_reward_positions(receipt_id,producer,sequence,published_at) VALUES(?,?,?,?)').run(id,producer,i,now-8*86400000);}DB.raw.prepare('INSERT INTO room_reward_checkpoints(producer,sequence,updated_at) VALUES(?,?,?)').run(producer,n,now);DB.raw.exec('COMMIT');}catch(e){DB.raw.exec('ROLLBACK');throw e;}}
async function test(name,fn){now=Date.UTC(2026,10,14,12);DB.prepare=prepare;DB.raw.exec('DELETE FROM room_reward_positions; DELETE FROM room_rewards; DELETE FROM room_reward_checkpoints');if(DB.raw.prepare("SELECT 1 FROM sqlite_master WHERE name='room_reward_retention_job'").get())DB.raw.exec('DELETE FROM room_reward_retention_job');try{await fn();console.log('PASS',name);}catch(e){failed++;console.error('FAIL',name,e.message);}finally{DB.prepare=prepare;}}
function deferred(){let resolve;const promise=new Promise(done=>{resolve=done;});return {promise,resolve};}
function pauseFirstPage(){const entered=deferred(),release=deferred();let paused=false;DB.prepare=sql=>{const stmt=prepare(sql);if(!sql.startsWith('WITH page'))return stmt;return {bind:(...args)=>({all:async()=>{const result=await stmt.bind(...args).all();if(!paused){paused=true;entered.resolve();await release.promise;}return result;}})};};return {entered:entered.promise,release:release.resolve};}
try{
 await test('disabled job performs no SQL and requires explicit string enablement',async()=>{
  for(const enabled of [undefined,'0',0,1,'true']){const result=await runRoomRewardRetention({ROOM_REWARD_RETENTION_ENABLED:enabled,get DB(){throw Error('must not read DB');}});assert.equal(result.status,'disabled');assert.equal(result.pages,0);}
 });
 await test('a cold schema outage cannot leave a rejected initialization cached forever',async()=>{
  seed(1);let offline=true;const db={prepare:sql=>sql.startsWith('CREATE TABLE IF NOT EXISTS room_reward_retention_job')&&offline?{run:async()=>{throw Error('schema offline');}}:prepare(sql),batch:commands=>DB.batch(commands)};
  await assert.rejects(()=>runRoomRewardRetention({...env,DB:db}),/schema offline/);assert.equal(count(),1);offline=false;assert.equal((await runRoomRewardRetention({...env,DB:db})).deleted,1);
 });
 await test('five-page work budget persists its cursor and a later invocation finishes the cycle',async()=>{
  seed(600);const first=await runRoomRewardRetention(env);assert.equal(first.pages,5);assert.equal(first.scanned,500);assert.equal(first.deleted,500);assert.equal(first.cycleCompleted,false);assert.equal(count(),100);assert.equal(state().cursor_id,'r00500');assert.equal(state().lease_token,null);
  const second=await runRoomRewardRetention(env);assert.equal(second.scanned,100);assert.equal(second.deleted,100);assert.equal(second.cycleCompleted,true);assert.equal(count(),0);assert.equal(state().cursor_id,null);assert.equal(state().total_deleted,600);assert.equal(state().runs,2);assert.equal(state().cycles,1);
 });
 await test('a cold full-budget run stays inside D1 query and parameter budgets',async()=>{
  seed(500);let calls=0,maxBinds=0,maxSqlBytes=0;
  const wrap=stmt=>({...stmt,bind:(...args)=>{maxBinds=Math.max(maxBinds,args.length);return wrap(stmt.bind(...args));},first:(...args)=>{calls++;return stmt.first(...args);},all:(...args)=>{calls++;return stmt.all(...args);},run:(...args)=>{calls++;return stmt.run(...args);}});
  const db={prepare:sql=>{maxSqlBytes=Math.max(maxSqlBytes,new TextEncoder().encode(sql).length);return wrap(prepare(sql));},batch:commands=>{calls++;return DB.batch(commands);}};
  const result=await runRoomRewardRetention({...env,DB:db});assert.equal(result.scanned,500);assert.equal(result.deleted,500);assert.ok(calls<=50);assert.ok(maxBinds<=100);assert.ok(maxSqlBytes<=100000);console.log('METRIC',JSON.stringify({coldCalls:calls,maxBinds,maxSqlBytes,scanned:result.scanned,deleted:result.deleted}));
 });
 await test('retained prefixes do not reset persisted progress or starve later eligible rows',async()=>{
  seed(750,650);assert.equal((await runRoomRewardRetention(env)).deleted,0);assert.equal(state().cursor_id,'r00500');const next=await runRoomRewardRetention(env);assert.equal(next.deleted,100);assert.equal(next.cycleCompleted,true);assert.equal(count(),650);
  DB.raw.exec("UPDATE room_rewards SET claimed=1 WHERE id='r00001'");assert.equal((await runRoomRewardRetention(env)).deleted,1);
 });
 await test('overlapping invocations share one D1 lease',async()=>{
  seed(1);const hold=pauseFirstPage(),first=runRoomRewardRetention(env);await hold.entered;
  try{assert.equal((await runRoomRewardRetention(env)).status,'busy');assert.equal(state().runs,1);}finally{hold.release();}
  assert.equal((await first).deleted,1);assert.equal(state().lease_token,null);
 });
 await test('an expired old runner cannot overwrite the new owner cursor or metrics',async()=>{
  seed(1);const hold=pauseFirstPage(),first=runRoomRewardRetention(env);await hold.entered;now+=ROOM_REWARD_RETENTION_JOB.leaseMs+1;
  let second;try{second=await runRoomRewardRetention(env);assert.equal(second.deleted,1);}finally{hold.release();}
  assert.equal((await first).status,'lease-lost');assert.equal(state().runs,2);assert.equal(state().last_deleted,1);assert.equal(state().total_deleted,1);assert.equal(state().lease_token,null);
 });
 await test('lease renews across a run longer than its initial lease',async()=>{
  seed(600);DB.prepare=sql=>{const stmt=prepare(sql);if(!sql.startsWith('WITH page'))return stmt;return {bind:(...args)=>({all:async()=>{const rows=await stmt.bind(...args).all();now+=ROOM_REWARD_RETENTION_JOB.leaseMs/2;return rows;}})};};
  const started=now,result=await runRoomRewardRetention(env);assert.ok(now-started>ROOM_REWARD_RETENTION_JOB.leaseMs);assert.equal(result.pages,5);assert.equal(result.deleted,500);assert.equal(result.status,'completed');
 });
 await test('failure between deletion and cursor commit leaves replay-safe progress',async()=>{
  seed(1);DB.prepare=sql=>sql.startsWith('UPDATE room_reward_retention_job SET cursor_at')?{bind:()=>({first:async()=>{throw Error('cursor fail');}})}:prepare(sql);
  await assert.rejects(()=>runRoomRewardRetention(env),/cursor fail/);assert.equal(count(),0);assert.equal(state().cursor_id,null);assert.equal(state().total_deleted,0);assert.equal(state().failures,1);assert.equal(state().last_error,'retention-run-failed');assert.equal(state().lease_token,null);
  DB.prepare=prepare;assert.equal((await runRoomRewardRetention(env)).cycleCompleted,true);assert.equal(state().last_error,null);
 });
 await test('lost cursor acknowledgement preserves committed position and counters',async()=>{
  seed(150);let lost=false;DB.prepare=sql=>{const stmt=prepare(sql);if(!sql.startsWith('UPDATE room_reward_retention_job SET cursor_at'))return stmt;return {bind:(...args)=>({first:async()=>{const row=await stmt.bind(...args).first();if(!lost){lost=true;throw Error('lost cursor ack');}return row;}})};};
  await assert.rejects(()=>runRoomRewardRetention(env),/lost cursor ack/);assert.equal(state().cursor_id,'r00100');assert.equal(state().total_deleted,100);assert.equal(count(),50);assert.equal(state().lease_token,null);DB.prepare=prepare;
  assert.equal((await runRoomRewardRetention(env)).deleted,50);assert.equal(state().total_deleted,150);
 });
 await test('lost delete acknowledgement does not claim exact deleted totals or lose the next page',async()=>{
  seed(150);let lost=false;DB.prepare=sql=>{const stmt=prepare(sql);if(!sql.startsWith('DELETE FROM room_rewards'))return stmt;return {bind:(...args)=>({all:async()=>{const result=await stmt.bind(...args).all();if(!lost){lost=true;throw Error('lost delete ack');}return result;}})};};
  await assert.rejects(()=>runRoomRewardRetention(env),/lost delete ack/);assert.equal(state().cursor_id,null);assert.equal(state().total_deleted,0);assert.equal(count(),50);DB.prepare=prepare;
  assert.equal((await runRoomRewardRetention(env)).deleted,50);assert.equal(count(),0);assert.equal(state().total_deleted,50);assert.equal(state().failures,1);
 });
 await test('lost acquire acknowledgement releases only its own token',async()=>{
  seed(1);let lost=false;DB.prepare=sql=>{const stmt=prepare(sql);if(!sql.startsWith('INSERT INTO room_reward_retention_job'))return stmt;return {bind:(...args)=>({first:async()=>{const row=await stmt.bind(...args).first();if(!lost){lost=true;throw Error('lost acquire ack');}return row;}})};};
  await assert.rejects(()=>runRoomRewardRetention(env),/lost acquire ack/);assert.equal(state().lease_token,null);assert.equal(count(),1);DB.prepare=prepare;assert.equal((await runRoomRewardRetention(env)).deleted,1);
 });
 await test('failed finalization surfaces both errors and lease expiry permits recovery',async()=>{
  seed(1);DB.prepare=sql=>sql.startsWith('UPDATE room_reward_retention_job SET lease_token=NULL')?{bind:()=>({run:async()=>{throw Error('finalize fail');}})}:prepare(sql);
  await assert.rejects(()=>runRoomRewardRetention(env),error=>error instanceof AggregateError&&error.errors.length===2);assert.ok(state().lease_token);DB.prepare=prepare;assert.equal((await runRoomRewardRetention(env)).status,'busy');now+=ROOM_REWARD_RETENTION_JOB.leaseMs+1;assert.equal((await runRoomRewardRetention(env)).status,'completed');
 });
 await test('empty cycles and repeated migration preserve durable telemetry and enforce cursor pairs',async()=>{
  const result=await runRoomRewardRetention(env);assert.equal(result.scanned,0);assert.equal(result.cycleCompleted,true);const saved={...state()},sql=readFileSync(fileURLToPath(new URL('../../portal/migrations/0013_room_reward_retention_job.sql',import.meta.url)),'utf8');DB.raw.exec(sql);DB.raw.exec(sql);assert.deepEqual({...state()},saved);
  assert.throws(()=>DB.raw.prepare('UPDATE room_reward_retention_job SET cursor_at=1,cursor_id=NULL').run(),/CHECK/);
 });
}finally{Date.now=wall;DB.prepare=prepare;DB.raw.close();}
if(failed)process.exitCode=1;
