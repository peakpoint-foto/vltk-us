import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {qcEvent,qcAlarm,loadQc} from '../src/phong/qc-storage.js';
import {queueRoomReward,roomRewardSchema,flushRoomRewards,claimRoomRewards,publishRoomRewardCheckpoint} from '../src/room-rewards.js';
import {readFileSync} from 'node:fs';
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));await roomRewardSchema(DB);
for(let uid=1;uid<=3;uid++){DB.raw.prepare('INSERT INTO users(id,ten,muoi,bam) VALUES(?,?,?,?)').run(uid,'checkpoint'+uid,'fixture','fixture');DB.raw.prepare('INSERT INTO characters(id,user_id,slot,data) VALUES(?,?,0,?)').run(uid,uid,JSON.stringify({name:'Hero'+uid,lvl:75,exp:0}));}
const source='a'.repeat(64),producer='combat:'+source,owner=uid=>({uid,o:0,characterId:uid,tk:'checkpoint'+uid,ten:'Hero'+uid});
function storage(){return {rows:new Map(),calls:0,failAt:0,lose:false,alarm:null,async list(){return structuredClone(this.rows);},async transaction(fn){this.calls++;const rows=structuredClone(this.rows);let alarm=this.alarm;await fn({put:async(k,v)=>rows.set(k,structuredClone(v)),delete:async k=>rows.delete(k),setAlarm:async at=>{alarm=at;},deleteAlarm:async()=>{alarm=null;}});if(this.calls===this.failAt)throw Error('store fail');this.rows=rows;this.alarm=alarm;if(this.lose){this.lose=false;throw Error('lost block ack');}}};}
const room=(store=storage(),id=source)=>({state:{id:{toString:()=>id},storage:store},env:{DB},socks:new Set()});
function add(ph,uid=1,map='qcCho',kind='qcKq'){assert.ok(queueRoomReward(ph,map,'checkpoint'+uid,owner(uid),kind,319,10));}
const cp=()=>DB.raw.prepare('SELECT sequence,updated_at FROM room_reward_checkpoints WHERE producer=?').get(producer);
const count=table=>DB.raw.prepare('SELECT COUNT(*) n FROM '+table).get().n;
const prepare=DB.prepare,batch=DB.batch,wall=Date.now;let now=1000000,failures=0;Date.now=()=>now;
async function test(name,fn){now=1000000;DB.prepare=prepare;DB.batch=batch;DB.raw.exec('DELETE FROM room_reward_positions; DELETE FROM room_rewards; DELETE FROM room_reward_quarantine');if(DB.raw.prepare("SELECT 1 FROM sqlite_master WHERE name='room_reward_checkpoints'").get())DB.raw.exec('DELETE FROM room_reward_checkpoints');DB.raw.exec("UPDATE characters SET data='{\"lvl\":75,\"exp\":0}'");try{await fn();console.log('PASS',name);}catch(error){failures++;console.error('FAIL',name,error.message);}finally{DB.prepare=prepare;DB.batch=batch;}}
try{
 await test('checkpoint advances only after durable cleanup of all three reward sources',async()=>{
  const ph=room();let writes=0;DB.prepare=sql=>{if(sql.startsWith('INSERT INTO room_reward_checkpoints')){writes++;const stored=ph.state.storage.rows;assert.equal(stored.get('qc:receiptState:source').value.sequence,3);for(const row of stored.values())if(['reward','snReward','mcReward'].includes(row.type))assert.equal(row.value.entry._grants.length,0);}return prepare(sql);};
  await qcEvent(ph,()=>{add(ph);add(ph,1,'snCho','snThuong');add(ph,1,'mcvCho','mcvKq');},{publish:true});
  assert.equal(writes,1);assert.equal(cp().sequence,3);assert.equal(ph.state.storage.rows.get('qc:receiptState:source').value.checkpoint,3);assert.equal(ph.state.storage.alarm,null);
 });
 await test('failed source cleanup cannot retire a published but durably pending receipt',async()=>{
  const ph=room();ph.state.storage.failAt=2;await assert.rejects(()=>qcEvent(ph,()=>add(ph),{publish:true}),/store fail/);assert.equal(count('room_rewards'),1);assert.equal(cp(),undefined);assert.equal(ph.state.storage.rows.get('qc:reward:checkpoint1').value.entry._grants.length,1);
  ph.state.storage.failAt=0;await qcEvent(ph,()=>{},{publish:true});assert.equal(cp().sequence,1);assert.equal(count('room_rewards'),1);
 });
 await test('uncommitted heap cleanup alone cannot publish a source checkpoint',async()=>{
  const ph=room();await qcEvent(ph,()=>add(ph));await flushRoomRewards(ph);assert.equal(ph.qcCho.get('checkpoint1')._grants.length,0);
  assert.equal(await publishRoomRewardCheckpoint(ph),false);assert.equal(cp(),undefined);
  await qcEvent(ph,()=>{});assert.equal(cp().sequence,1);
 });
 await test('source upgrades the checkpoint control version while retaining old sequence state',async()=>{
  const ph=room();await qcEvent(ph,()=>add(ph));assert.equal(ph.state.storage.rows.get('qc:receiptState:source').v,2);
  ph.state.storage.rows.get('qc:receiptState:source').v=1;const next=room(ph.state.storage);await loadQc(next);await qcEvent(next,()=>{});
  assert.equal(next.qcReceiptState.sequence,1);assert.equal(next.state.storage.rows.get('qc:receiptState:source').v,2);
  const bad=storage();bad.rows.set('qc:retry:state',{v:2,type:'retry',value:{attempt:0,at:now+5000}});await assert.rejects(()=>loadQc(room(bad)),/qc-storage-version/);
 });
 await test('account-scoped publication stops at the earliest pending hole',async()=>{
  const ph=room();await qcEvent(ph,()=>{add(ph,1);add(ph,2);add(ph,3);});
  await qcEvent(ph,()=>flushRoomRewards(ph,'checkpoint3'));assert.equal(cp(),undefined);
  now+=100;await qcEvent(ph,()=>flushRoomRewards(ph,'checkpoint1'));assert.equal(cp().sequence,1);assert.equal(cp().updated_at,now);
  now+=100;await qcEvent(ph,()=>flushRoomRewards(ph,'checkpoint2'));assert.equal(cp().sequence,3);assert.equal(cp().updated_at,now);assert.equal(count('room_rewards'),3);
 });
 await test('checkpoint D1 failure retains a durable idle retry even with no grants left',async()=>{
  const ph=room();DB.prepare=sql=>sql.startsWith('INSERT INTO room_reward_checkpoints')?{bind:()=>({first:async()=>{throw Error('checkpoint offline');}})}:prepare(sql);
  await assert.rejects(()=>qcEvent(ph,()=>add(ph),{publish:true}),/checkpoint offline/);assert.equal(ph.state.storage.rows.get('qc:reward:checkpoint1').value.entry._grants.length,0);assert.ok(ph.state.storage.alarm>now);
  const next=room(ph.state.storage);await loadQc(next);now=next.qcRetry.at;DB.prepare=prepare;await qcAlarm(next);assert.equal(cp().sequence,1);assert.equal(next.state.storage.alarm,null);
 });
 await test('checkpoint lost acknowledgement and failed cache commit retry monotonically',async()=>{
  for(const fault of ['lost','cache']){
   DB.raw.exec('DELETE FROM room_reward_positions; DELETE FROM room_rewards; DELETE FROM room_reward_checkpoints');const ph=room();let lost=false;
   if(fault==='lost'){
    DB.prepare=sql=>{const stmt=prepare(sql);if(!sql.startsWith('INSERT INTO room_reward_checkpoints'))return stmt;
     return {bind:(...args)=>({first:async()=>{const row=await stmt.bind(...args).first();if(!lost){lost=true;throw Error('lost checkpoint ack');}return row;}})};
    };
   }else ph.state.storage.failAt=3;
   await assert.rejects(()=>qcEvent(ph,()=>add(ph),{publish:true}),/lost checkpoint ack|store fail/);const first={...cp()};assert.equal(first.sequence,1);assert.equal(ph.state.storage.rows.get('qc:receiptState:source').value.checkpoint,undefined);assert.ok(ph.state.storage.alarm>now);
   DB.prepare=prepare;ph.state.storage.failAt=0;const next=room(ph.state.storage);await loadQc(next);now=next.qcRetry.at;await qcAlarm(next);assert.deepEqual({...cp()},first);assert.equal(next.qcReceiptState.checkpoint,1);assert.equal(next.state.storage.alarm,null);
  }
 });
 await test('retired stale source cannot recreate a claimed receipt after local compaction',async()=>{
  const ph=room();await qcEvent(ph,()=>add(ph));const old=structuredClone(ph.state.storage.rows);await qcEvent(ph,()=>{},{publish:true});await claimRoomRewards({DB:{raw:DB}},1,0);assert.equal(JSON.parse(DB.raw.prepare('SELECT data FROM characters WHERE id=1').get().data).exp,10);
  DB.raw.exec('DELETE FROM room_reward_positions; DELETE FROM room_rewards');ph.state.storage.rows=old;const stale=room(ph.state.storage);await qcEvent(stale,()=>{},{publish:true});
  assert.equal(count('room_rewards'),0);assert.equal(count('room_reward_positions'),0);assert.equal(await claimRoomRewards({DB:{raw:DB}},1,0),null);assert.equal(JSON.parse(DB.raw.prepare('SELECT data FROM characters WHERE id=1').get().data).exp,10);assert.equal(stale.qcCho.get('checkpoint1')._grants.length,0);
 });
 await test('atomic insertion guard closes checkpoint advancement between read and insert',async()=>{
  const ph=room();await qcEvent(ph,()=>add(ph));let raced=false;DB.batch=async commands=>{
   if(commands.some(c=>c._sql?.startsWith('INSERT INTO room_reward_positions'))&&!raced){raced=true;DB.raw.prepare('INSERT INTO room_reward_checkpoints(producer,sequence,updated_at) VALUES(?,1,?)').run(producer,now);}
   return batch(commands);
  };
  await qcEvent(ph,()=>{},{publish:true});assert.ok(raced);assert.equal(count('room_rewards'),0);assert.equal(count('room_reward_positions'),0);assert.equal(cp().sequence,1);
 });
 await test('unretired source and legacy publication remain independent of another producer checkpoint',async()=>{
  const ph=room();await qcEvent(ph,()=>add(ph),{publish:true});const other=room(storage(),'b'.repeat(64));await qcEvent(other,()=>add(other),{publish:true});const legacy={env:{DB}};add(legacy);await flushRoomRewards(legacy);assert.equal(count('room_rewards'),3);assert.equal(count('room_reward_positions'),2);assert.equal(count('room_reward_checkpoints'),2);
 });
 await test('no-op events and duplicate alarms do not rewrite an acknowledged checkpoint',async()=>{
  const ph=room();let writes=0,reads=0;DB.prepare=sql=>{if(sql.startsWith('INSERT INTO room_reward_checkpoints'))writes++;if(sql==='SELECT sequence FROM room_reward_checkpoints WHERE producer=?')reads++;return prepare(sql);};await qcEvent(ph,()=>add(ph),{publish:true});const initialReads=reads;for(let i=0;i<30;i++)await qcEvent(ph,()=>{});await qcAlarm(ph);assert.equal(writes,1);assert.equal(reads,initialReads);
  await assert.rejects(()=>qcEvent(ph,()=>{ph.qcReceiptState.checkpoint=0;}),/checkpoint-regression/);assert.equal(ph.qcReceiptState.checkpoint,1);
 });
 await test('retired quarantine cannot silently become a live reward when its owner appears later',async()=>{
  const ph=room(),future={uid:4,o:0,characterId:4,tk:'future-owner',ten:'Future'};
  await qcEvent(ph,()=>assert.ok(queueRoomReward(ph,'qcCho','future-owner',future,'qcKq',319,10)));const old=structuredClone(ph.state.storage.rows);
  await qcEvent(ph,()=>{},{publish:true});assert.equal(count('room_reward_quarantine'),1);assert.equal(count('room_rewards'),0);assert.equal(cp().sequence,1);
  DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(4,'future-owner','fixture','fixture'); INSERT INTO characters(id,user_id,slot,data) VALUES(4,4,0,'{\"lvl\":75,\"exp\":0}')");
  ph.state.storage.rows=old;await qcEvent(room(ph.state.storage),()=>{},{publish:true});assert.equal(count('room_rewards'),0);assert.equal(count('room_reward_quarantine'),1);
 });
 await test('a D1 checkpoint ahead of the source counter cannot reset source acknowledgement',async()=>{
  const ph=room();await qcEvent(ph,()=>add(ph));DB.raw.prepare('INSERT INTO room_reward_checkpoints(producer,sequence,updated_at) VALUES(?,2,?)').run(producer,now);
  await assert.rejects(()=>qcEvent(ph,()=>{},{publish:true}),/checkpoint-ahead/);assert.equal(cp().sequence,2);assert.equal(ph.qcReceiptState.checkpoint,undefined);assert.equal(count('room_rewards'),0);
  assert.equal(ph.qcCho.get('checkpoint1')._grants.length,1);assert.equal(ph.qcReceiptState.blockedCheckpoint,2);assert.equal(ph.state.storage.alarm,null);
  const empty=storage();empty.alarm=now+5000;
  for(const next of [ph,room(ph.state.storage),room(empty)]){
   let ran=false;await assert.rejects(()=>qcEvent(next,()=>{ran=true;add(next);}),/checkpoint-ahead|source-blocked/);assert.equal(ran,false);assert.ok((next.qcReceiptState?.sequence||0)<=1);assert.equal(next.state.storage.alarm,null);
  }
  assert.equal(await qcAlarm(room(ph.state.storage)),undefined);
 });
 const heldReceipt=(id,sequence)=>{DB.raw.prepare('INSERT INTO room_rewards(id,user_id,slot,character_id,zone,exp,payload) VALUES(?,1,0,1,319,10,?)').run(id,'{"kind":"qcKq","tin":[]}');DB.raw.prepare('INSERT INTO room_reward_positions(receipt_id,producer,sequence,published_at) VALUES(?,?,?,1)').run(id,producer,sequence);};
 await test('a cold restart behind D1 positions is blocked before any action instead of colliding on every later publication',async()=>{
  const ph=room();await qcEvent(ph,()=>add(ph),{publish:true});for(let s=2;s<=5;s++)heldReceipt('old'+s,s);
  const before={rows:count('room_rewards'),positions:count('room_reward_positions'),checkpoint:{...cp()}};
  for(const next of [room(ph.state.storage),room(ph.state.storage)]){
   let ran=false;await assert.rejects(()=>qcEvent(next,()=>{ran=true;add(next,2);},{publish:true}),/checkpoint-ahead|source-blocked/);
   assert.equal(ran,false,'no action runs on the inconsistent source');assert.equal(next.qcReceiptState.sequence,1,'no sequence is allocated');
  }
  assert.equal(ph.state.storage.rows.get('qc:receiptState:source').value.blockedCheckpoint,5);assert.equal(ph.state.storage.alarm,null);
  assert.deepEqual({rows:count('room_rewards'),positions:count('room_reward_positions'),checkpoint:{...cp()}},before,'D1 is untouched: no receipt minted, none removed');
 });
 await test('a cold restart with every D1 position at or below the committed source never conflicts and continues the sequence',async()=>{
  const ph=room();await qcEvent(ph,()=>add(ph),{publish:true});await qcEvent(ph,()=>add(ph,2));
  const next=room(ph.state.storage);await qcEvent(next,()=>{},{publish:true});
  assert.equal(count('room_rewards'),2);assert.equal(cp().sequence,2);assert.equal(next.qcReceiptState.blockedCheckpoint,undefined);
  await qcEvent(next,()=>add(next,3),{publish:true});assert.equal(next.qcReceiptState.sequence,3);assert.equal(count('room_rewards'),3);assert.equal(count('room_reward_positions'),3);
 });
 await test('failed or ambiguous block-marker writes cannot reopen live or reloaded actions',async()=>{
  for(const fault of ['fail','lost']){
   DB.raw.exec('DELETE FROM room_reward_checkpoints');const ph=room();await qcEvent(ph,()=>add(ph));DB.raw.prepare('INSERT INTO room_reward_checkpoints(producer,sequence,updated_at) VALUES(?,2,?)').run(producer,now);
   if(fault==='fail')ph.state.storage.failAt=ph.state.storage.calls+1;else ph.state.storage.lose=true;
   await assert.rejects(()=>qcEvent(ph,()=>{},{publish:true}),/store fail|lost block ack/);ph.state.storage.failAt=0;
   for(const next of [room(ph.state.storage),ph]){let ran=false;await assert.rejects(()=>qcEvent(next,()=>{ran=true;add(next);}),/checkpoint-ahead|source-blocked/);assert.equal(ran,false);assert.equal(next.qcReceiptState.sequence,1);assert.equal(next.qcCho.get('checkpoint1')._grants.length,1);}
   assert.equal(ph.state.storage.rows.get('qc:receiptState:source').value.blockedCheckpoint,2);assert.equal(count('room_rewards'),0);
  }
 });
 await test('malformed D1 checkpoints cannot prune pending grants or mint receipts',async()=>{
  for(const value of ['bad',0.5,Number.MAX_SAFE_INTEGER+1,-1]){
   DB.raw.exec('DELETE FROM room_reward_checkpoints');const ph=room();await qcEvent(ph,()=>add(ph));
   DB.raw.exec('PRAGMA ignore_check_constraints=ON');try{DB.raw.prepare('INSERT INTO room_reward_checkpoints(producer,sequence,updated_at) VALUES(?,?,?)').run(producer,value,now);}finally{DB.raw.exec('PRAGMA ignore_check_constraints=OFF');}
   await assert.rejects(()=>qcEvent(ph,()=>{},{publish:true}),error=>/checkpoint-state/.test(error.message)||(error instanceof RangeError&&/too large/.test(error.message)));assert.equal(ph.qcCho.get('checkpoint1')._grants.length,1);assert.equal(count('room_rewards'),0);
  }
  DB.raw.exec('DELETE FROM room_reward_checkpoints');
  for(const value of [null,undefined,Number.MAX_SAFE_INTEGER+1]){
   const ph=room();await qcEvent(ph,()=>add(ph));
   // The checkpoint now arrives inside the one read per grant; corrupt that value exactly where the publisher reads it.
   DB.batch=async commands=>(await batch(commands)).map((r,i)=>commands[i]._sql.includes('AS retired')?{...r,results:r.results.map(x=>({...x,retired_producer:producer,retired:value}))}:r);
   await assert.rejects(()=>qcEvent(ph,()=>{},{publish:true}),/checkpoint-state/);assert.equal(ph.qcCho.get('checkpoint1')._grants.length,1);assert.equal(count('room_rewards'),0);DB.batch=batch;
  }
 });
 await test('checkpoint migration is additive, repeatable and preserves recorded watermarks',async()=>{
  const ph=room();await qcEvent(ph,()=>add(ph),{publish:true});const recorded={...cp()},sql=readFileSync(fileURLToPath(new URL('../../portal/migrations/0011_room_reward_checkpoints.sql',import.meta.url)),'utf8');
  DB.raw.exec(sql);DB.raw.exec(sql);assert.deepEqual({...cp()},recorded);assert.equal(count('room_rewards'),1);
  assert.throws(()=>DB.raw.prepare('INSERT INTO room_reward_checkpoints(producer,sequence,updated_at) VALUES(NULL,0,0)').run(),/NOT NULL/);
 });
}finally{Date.now=wall;DB.prepare=prepare;DB.batch=batch;DB.raw.close();}
if(failures)process.exitCode=1;
