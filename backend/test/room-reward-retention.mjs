import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';
import {makeStrictDB} from './strict-db.mjs';
import {compactRoomRewardPage,ROOM_REWARD_RETENTION} from '../src/room-reward-retention.js';
import {roomRewardSchema,queueRoomReward} from '../src/room-rewards.js';
import {qcEvent} from '../src/phong/qc-storage.js';
import {readSnQuota} from '../src/phong/sn-quota.js';
import {ymdVN} from '../src/gio.js';
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));await roomRewardSchema(DB);
DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'retention','fixture','fixture'); INSERT INTO characters(id,user_id,slot,data) VALUES(1,1,0,'{\"lvl\":75,\"exp\":0}')");
const wall=Date.now,prepare=DB.prepare;let now=Date.UTC(2026,10,14,12),failed=0;Date.now=()=>now;
const DAY=86400000,source='a'.repeat(64),producer='combat:'+source,owner={uid:1,o:0,characterId:1,tk:'retention',ten:'Hero'};
function insert(id,{kind='qcKq',day,claimed=1,time=now-8*DAY,seq=1,checkpoint=seq,position=true,payload,who=producer}={}){
 DB.raw.prepare('INSERT INTO room_rewards(id,user_id,slot,character_id,zone,exp,payload,claimed) VALUES(?,1,0,1,319,10,?,?)').run(id,payload??JSON.stringify({kind,...(day===undefined?{}:{ngay:day})}),claimed);
 if(position)DB.raw.prepare('INSERT INTO room_reward_positions(receipt_id,producer,sequence,published_at) VALUES(?,?,?,?)').run(id,who,seq,time);
 if(checkpoint!==null)DB.raw.prepare('INSERT INTO room_reward_checkpoints(producer,sequence,updated_at) VALUES(?,?,?) ON CONFLICT(producer) DO UPDATE SET sequence=MAX(sequence,excluded.sequence)').run(who,checkpoint,now);
}
const ids=()=>DB.raw.prepare('SELECT id FROM room_rewards ORDER BY id').all().map(r=>r.id);
async function test(name,fn){now=Date.UTC(2026,10,14,12);DB.prepare=prepare;DB.raw.exec('DELETE FROM room_reward_positions; DELETE FROM room_rewards; DELETE FROM room_reward_checkpoints; DELETE FROM room_reward_quarantine');try{await fn();console.log('PASS',name);}catch(e){failed++;console.error('FAIL',name,e.message);}finally{DB.prepare=prepare;}}
try{
 await test('eligible claimed history deletes with positions but keeps checkpoint',async()=>{
  insert('qc');insert('mcv',{kind:'mcvKq',seq:2});insert('sn',{kind:'snThuong',day:ymdVN(now-DAY),seq:3});
  const result=await compactRoomRewardPage(DB);assert.equal(result.scanned,3);assert.equal(result.deleted,3);assert.equal(result.nextCursor,null);assert.deepEqual(ids(),[]);assert.equal(DB.raw.prepare('SELECT COUNT(*) n FROM room_reward_positions').get().n,0);assert.equal(DB.raw.prepare('SELECT sequence FROM room_reward_checkpoints').get().sequence,3);
 });
 await test('pending, young, unacknowledged, legacy and quarantined rewards remain',async()=>{
  insert('pending',{claimed:0});insert('young',{seq:2,time:now-6*DAY});insert('unacked',{seq:3,checkpoint:null});insert('legacy',{position:false});
  DB.raw.exec("INSERT INTO room_reward_quarantine(id,reason,payload) VALUES('q','fixture','{}')");
  const result=await compactRoomRewardPage(DB);assert.equal(result.deleted,0);assert.deepEqual(ids(),['legacy','pending','unacked','young']);assert.equal(DB.raw.prepare('SELECT COUNT(*) n FROM room_reward_quarantine').get().n,1);
 });
 await test('current and future SN days and malformed payloads cannot be deleted',async()=>{
  const variants=[{kind:'snThuong',day:ymdVN()},{kind:'snThuong',day:ymdVN(now+DAY)},{kind:'snThuong'},{payload:'{'},{payload:'[]'},{kind:'unknown'},{kind:'snThuong',day:20260231},{kind:'snThuong',day:'20261101'},{kind:'snThuong',day:20261301}];
  variants.forEach((v,i)=>insert('keep'+i,{...v,seq:i+1}));assert.equal((await compactRoomRewardPage(DB)).deleted,0);assert.equal(ids().length,variants.length);
 });
 await test('UTC+7 midnight releases an old valid day without resetting current-day quota',async()=>{
  now=Date.UTC(2026,10,14,16,59,59);for(let i=1;i<=3;i++)insert('day'+i,{kind:'snThuong',day:ymdVN(),seq:i});
  assert.equal((await readSnQuota({env:{DB}},owner)).dem,3);assert.equal((await compactRoomRewardPage(DB)).deleted,0);
  now+=1000;assert.equal((await readSnQuota({env:{DB}},owner)).dem,0);assert.equal((await compactRoomRewardPage(DB)).deleted,3);
 });
 await test('keyset pages move past retained rows and never scan more than their limit',async()=>{
  for(let i=1;i<=235;i++)insert('r'+String(i).padStart(4,'0'),{seq:i,claimed:i<=200?0:1,time:now-8*DAY});
  let cursor=null,total=0,scanned=0,pages=0;
  do{const page=await compactRoomRewardPage(DB,{cursor,limit:40});assert.ok(page.scanned<=40);total+=page.deleted;scanned+=page.scanned;cursor=page.nextCursor;pages++;assert.ok(pages<10);}while(cursor);
  assert.equal(scanned,235);assert.equal(total,35);assert.equal(ids().length,200);assert.equal(pages,6);
  DB.raw.exec("UPDATE room_rewards SET claimed=1 WHERE id='r0001'");assert.equal((await compactRoomRewardPage(DB)).deleted,1);
 });
 await test('a full eligible page fits the D1 maximum of one hundred bound parameters',async()=>{
  for(let i=1;i<=100;i++)insert('full'+String(i).padStart(3,'0'),{seq:i});let largest=0,deleteSql,deleteArgs;
  DB.prepare=sql=>{const stmt=prepare(sql);return {...stmt,bind:(...args)=>{largest=Math.max(largest,args.length);assert.ok(args.length<=100,'D1 parameter limit');if(sql.startsWith('DELETE FROM room_rewards')){deleteSql=sql;deleteArgs=args;}return stmt.bind(...args);}};};
  const page=await compactRoomRewardPage(DB);assert.equal(page.scanned,100);assert.equal(page.deleted,100);assert.ok(page.nextCursor);assert.ok(largest<=100);assert.equal((await compactRoomRewardPage(DB,{cursor:page.nextCursor})).scanned,0);
  const plan=DB.raw.prepare('EXPLAIN QUERY PLAN '+deleteSql).all(...deleteArgs).map(row=>row.detail);assert.equal(deleteArgs.length,3);assert.ok(!plan.some(line=>line.startsWith('SCAN room_rewards')));console.log('METRIC',JSON.stringify({deleteBinds:deleteArgs.length,plan}));
 });
 await test('delete rechecks claim, checkpoint, publication time and payload after selection',async()=>{
  for(const change of ['UPDATE room_rewards SET claimed=0','DELETE FROM room_reward_checkpoints',`UPDATE room_reward_positions SET published_at=${now}`,`UPDATE room_rewards SET payload='{"kind":"snThuong","ngay":${ymdVN()}}'`]){
   DB.raw.exec('DELETE FROM room_reward_positions; DELETE FROM room_rewards; DELETE FROM room_reward_checkpoints');insert('race');let changed=false;
   DB.prepare=sql=>{if(sql.startsWith('DELETE FROM room_rewards')){changed=true;DB.raw.exec(change);}return prepare(sql);};
   const page=await compactRoomRewardPage(DB);assert.ok(changed);assert.equal(page.deleted,0);assert.deepEqual(ids(),['race']);DB.prepare=prepare;
  }
 });
 await test('large retained history uses a bounded materialized index seek after its cursor',async()=>{
  DB.raw.exec('BEGIN');try{for(let i=1;i<=15000;i++)insert('l'+String(i).padStart(5,'0'),{seq:i,claimed:0});DB.raw.exec('COMMIT');}catch(e){DB.raw.exec('ROLLBACK');throw e;}
  let sql,args;DB.prepare=query=>{const stmt=prepare(query);if(!query.startsWith('WITH page'))return stmt;sql=query;return {...stmt,bind:(...values)=>{args=values;return stmt.bind(...values);}};};
  const page=await compactRoomRewardPage(DB,{cursor:{publishedAt:now-8*DAY,receiptId:'l14900'},limit:25});assert.equal(page.scanned,25);assert.equal(page.deleted,0);assert.equal(page.nextCursor.receiptId,'l14925');
  const plan=DB.raw.prepare('EXPLAIN QUERY PLAN '+sql).all(...args).map(row=>row.detail);assert.ok(plan.some(line=>line.includes('MATERIALIZE page')));assert.ok(plan.some(line=>line.includes('SEARCH room_reward_positions USING INDEX room_reward_positions_retention')));assert.ok(!plan.some(line=>line==='SCAN room_rewards'));
  console.log('METRIC',JSON.stringify({history:15000,scanned:page.scanned,plan}));
 });
 await test('delete failure or lost acknowledgement is idempotent without erasing cursor safety',async()=>{
  insert('fail');DB.raw.exec("CREATE TRIGGER fail_retention BEFORE DELETE ON room_rewards BEGIN SELECT RAISE(ABORT,'delete fail'); END");
  await assert.rejects(()=>compactRoomRewardPage(DB),/delete fail/);assert.deepEqual(ids(),['fail']);assert.equal(DB.raw.prepare('SELECT COUNT(*) n FROM room_reward_positions').get().n,1);DB.raw.exec('DROP TRIGGER fail_retention');
  let lost=false;DB.prepare=sql=>{const stmt=prepare(sql);if(!sql.startsWith('DELETE FROM room_rewards'))return stmt;return {bind:(...args)=>({all:async()=>{const result=await stmt.bind(...args).all();lost=true;throw Error('lost delete ack');}})};};
  await assert.rejects(()=>compactRoomRewardPage(DB),/lost delete ack/);assert.ok(lost);DB.prepare=prepare;assert.equal((await compactRoomRewardPage(DB)).deleted,0);assert.deepEqual(ids(),[]);
 });
 await test('replay after real compaction cannot recreate retired source EXP',async()=>{
  const store={rows:new Map(),async list(){return structuredClone(this.rows);},async transaction(fn){const rows=structuredClone(this.rows);await fn({put:async(k,v)=>rows.set(k,structuredClone(v)),delete:async k=>rows.delete(k),setAlarm:async()=>{},deleteAlarm:async()=>{}});this.rows=rows;}};
  const room=()=>({state:{id:{toString:()=>source},storage:store},env:{DB}}),ph=room();
  await qcEvent(ph,()=>assert.ok(queueRoomReward(ph,'qcCho','retention',owner,'qcKq',319,10)));const old=structuredClone(store.rows);await qcEvent(ph,()=>{},{publish:true});
  DB.raw.exec('UPDATE room_rewards SET claimed=1');now+=8*DAY;assert.equal((await compactRoomRewardPage(DB)).deleted,1);store.rows=old;await qcEvent(room(),()=>{},{publish:true});assert.deepEqual(ids(),[]);
 });
 await test('invalid options fail before SQL and empty history wraps cleanly',async()=>{
  for(const options of [null,[],{limit:0},{limit:101},{limit:1.5},{now:NaN},{now:-1},{now:5e15},{cursor:{}},{cursor:{publishedAt:-1,receiptId:'x'}},{cursor:{publishedAt:1,receiptId:''}}])await assert.rejects(()=>compactRoomRewardPage(DB,options),/retention-/);
  assert.deepEqual(await compactRoomRewardPage(DB),{scanned:0,deleted:0,nextCursor:null});assert.equal(ROOM_REWARD_RETENTION.keepMs,7*DAY);assert.equal(ROOM_REWARD_RETENTION.maxPage,100);
 });
 await test('migration creates the scan index additively and may repeat',async()=>{
  insert('preserved');DB.raw.exec('DROP INDEX IF EXISTS room_reward_positions_retention');const sql=readFileSync(fileURLToPath(new URL('../../portal/migrations/0012_room_reward_retention.sql',import.meta.url)),'utf8');DB.raw.exec(sql);DB.raw.exec(sql);assert.deepEqual(ids(),['preserved']);
 });
}finally{Date.now=wall;DB.prepare=prepare;DB.raw.close();}
if(failed)process.exitCode=1;
