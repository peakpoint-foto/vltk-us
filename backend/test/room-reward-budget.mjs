import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {queueRoomReward,flushRoomRewards,roomRewardSchema} from '../src/room-rewards.js';
import {QUAI_CHUNG as QC} from '../src/phong/quai-chung.js';
import {SAN_NHIM} from '../src/phong/san-nhim.js';
import {QUAI_CANH} from '../src/phong/quai-canh.js';
import {ROOM_REWARD_LIMITS as LIMITS,takeRoomRewardNotice} from '../src/room-reward-budget.js';
import {qcEvent,migrateMcv} from '../src/phong/qc-storage.js';
import {Phong} from '../src/phong/index.js';
import {ymdVN} from '../src/gio.js';
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));
DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'budget','fixture','fixture'),(2,'budget2','fixture','fixture'); INSERT INTO characters(user_id,slot,data) VALUES(1,0,'{\"name\":\"hero\",\"lvl\":30,\"exp\":0}'),(2,0,'{\"name\":\"hero2\",\"lvl\":30,\"exp\":0}')");
await roomRewardSchema(DB);
const owner={uid:1,o:0,characterId:1,tk:'budget',ten:'hero',zone:319,lvl:30,chiso:{dmg:[100,100]},ws:{send(){}}};
const fresh=()=>({env:{DB},socks:new Set([owner])});
const add=(ph,kn=10,kind='qcKq',metadata={})=>queueRoomReward(ph,'qcCho','budget',owner,kind,319,kn,['earned'],metadata);
let failed=0;
async function check(name,fn){DB.raw.exec('DELETE FROM room_rewards; DELETE FROM room_reward_quarantine');if(DB.raw.prepare("SELECT name FROM sqlite_master WHERE name='mcv'").get())DB.raw.exec('DELETE FROM mcv');try{await fn();console.log('PASS',name);}catch(e){failed++;console.error('FAIL',name,e.message);}}
await check('published rewards leave bounded heap and linear database reads without pulses',async()=>{
  let lookups=0;const prepare=DB.prepare;
  DB.prepare=(sql)=>{if(sql.includes('FROM room_rewards WHERE id'))lookups++;return prepare(sql);};
  const ph=fresh();
  try{for(let i=0;i<128;i++){add(ph);await flushRoomRewards(ph,'budget');}}
  finally{DB.prepare=prepare;}
  const entry=ph.qcCho.get('budget');
  assert.equal(entry._grants.length,0);assert.ok(entry.tin.length<=8);
  assert.ok(lookups<=256,`lookups=${lookups}`);
  assert.equal(DB.raw.prepare('SELECT SUM(exp) n FROM room_rewards').get().n,1280);
  console.log('METRIC',JSON.stringify({published:128,receiptLookups:lookups,retainedGrants:entry._grants.length,retainedMessages:entry.tin.length}));
});
await check('unpublished compatible rewards coalesce without losing EXP',async()=>{
  const ph=fresh();for(let i=0;i<128;i++)add(ph);
  assert.equal(ph.qcCho.get('budget')._grants.length,1);assert.ok(ph.qcCho.get('budget').tin.length<=8);
  await flushRoomRewards(ph,'budget');assert.equal(DB.raw.prepare('SELECT SUM(exp) n FROM room_rewards').get().n,1280);
});
await check('partial publication prunes only acknowledged receipts and retains the rest',async()=>{
  const ph=fresh();for(const kn of [10,20,30])add(ph,kn,'snThuong',{dem:kn});
  DB.raw.exec("CREATE TRIGGER budget_fail BEFORE INSERT ON room_rewards WHEN NEW.exp=20 BEGIN SELECT RAISE(ABORT,'publish fail'); END");
  try{await assert.rejects(()=>flushRoomRewards(ph),/publish fail/);assert.deepEqual(ph.qcCho.get('budget')._grants.map(g=>g.kn),[20,30]);}
  finally{DB.raw.exec('DROP TRIGGER budget_fail');}
  await flushRoomRewards(ph);assert.equal(DB.raw.prepare('SELECT SUM(exp) n FROM room_rewards').get().n,60);
  assert.equal(ph.qcCho.get('budget')._grants.length,0);
});
await check('lost publication acknowledgement seals identity before a new reward is merged',async()=>{
  const ph=fresh();add(ph);const prepare=DB.prepare;let lose=true;
  DB.prepare=sql=>{const st=prepare(sql);if(!sql.startsWith('INSERT OR IGNORE INTO room_rewards'))return st;
    return {...st,bind:(...args)=>{const bound=st.bind(...args);return {...bound,run:async()=>{const result=await bound.run();if(lose){lose=false;throw new Error('lost ack');}return result;}};}};
  };
  try{await assert.rejects(()=>flushRoomRewards(ph),/lost ack/);}finally{DB.prepare=prepare;}
  add(ph,11);await flushRoomRewards(ph);assert.equal(DB.raw.prepare('SELECT SUM(exp) n FROM room_rewards').get().n,21);
  assert.equal(ph.qcCho.get('budget')._grants.length,0);
});
await check('enqueue during an awaited publish survives cleanup of the old snapshot',async()=>{
  const ph=fresh();add(ph);const prepare=DB.prepare;let release,entered;
  const seen=new Promise(r=>{entered=r;}),held=new Promise(r=>{release=r;});let first=true;
  DB.prepare=sql=>{const st=prepare(sql);if(!sql.startsWith('INSERT OR IGNORE INTO room_rewards'))return st;
    return {...st,bind:(...args)=>{const bound=st.bind(...args);return {...bound,run:async()=>{if(first){first=false;entered();await held;}return bound.run();}};}};
  };
  try{const task=flushRoomRewards(ph);await seen;add(ph,20);release();await task;assert.deepEqual(ph.qcCho.get('budget')._grants.map(g=>g.kn),[20]);}
  finally{release?.();DB.prepare=prepare;}
  await flushRoomRewards(ph);assert.equal(DB.raw.prepare('SELECT SUM(exp) n FROM room_rewards').get().n,30);
});
await check('pending-owner capacity refuses new rewards instead of evicting earned EXP',async()=>{
  const ph=fresh();for(let uid=1;uid<=256;uid++)assert.notEqual(queueRoomReward(ph,'qcCho','u'+uid,{uid,o:0},'qcKq',319,1,['earned']),false);
  assert.equal(queueRoomReward(ph,'qcCho','overflow',{uid:257,o:0},'qcKq',319,1,['earned']),false);
  assert.equal(ph.qcCho.size,256);assert.ok(ph.qcCho.has('u1'));
});
await check('full recipient budget cannot kill a mob or mint a partial contributor reward',async()=>{
  const ph=fresh();
  for(let i=1;i<=LIMITS.pending;i++)assert.equal(add(ph,1,'snThuong',{dem:i}),true);
  const before=ph.qcCho.get('budget').kn;
  const q=QC.lay(ph,319);q.eliteSlots[0]=0;q.mobs.set(1,{u:1,hp:1,hpMax:51,dmg:new Map([['other',50]]),rewardOwners:new Map([['other',{uid:2,o:0,lvl:30}]]),boss:0,ta:0,eliteSlot:0});
  QC.dam(ph,owner,319,{d:[[1,1]]});
  assert.equal(q.mobs.get(1)?.hp,1);assert.equal(ph.qcCho.get('budget').kn,before);assert.equal(ph.qcCho.has('other'),false);
});
await check('published summary eviction retains durable EXP and never evicts pending owners',async()=>{
  const ph=fresh();add(ph);await flushRoomRewards(ph);
  for(let uid=2;uid<=LIMITS.accounts;uid++)assert.equal(queueRoomReward(ph,'qcCho','u'+uid,{uid,o:0},'qcKq',319,1,['earned']),true);
  assert.equal(queueRoomReward(ph,'qcCho','new-owner',{uid:999,o:0},'qcKq',319,1,['earned']),true);
  assert.equal(ph.qcCho.size,LIMITS.accounts);assert.equal(ph.qcCho.has('budget'),false);assert.ok(ph.qcCho.has('u2'));
  assert.equal(DB.raw.prepare('SELECT SUM(exp) n FROM room_rewards').get().n,10);
});
await check('full hedgehog and scenic reward queues leave kill state unchanged',async()=>{
  for(const [source,mapName,kind,zone] of [[SAN_NHIM,'snCho','snThuong',37],[QUAI_CANH,'mcvCho','mcvKq',53]]){
    const ph=fresh(),sock={...owner,zone};
    for(let i=0;i<LIMITS.pending;i++)assert.equal(queueRoomReward(ph,mapName,'budget',sock,kind,zone,1,['earned'],{dem:i}),true);
    const state=source.mo(ph),target=[...state.ds.values()][0];target.mau=1;
    const before=state.dem;
    // A prepared admission isolates capacity from the separate daily-ledger gate.
    await source.dam(ph,sock,{u:target.u,d:100},{uid:sock.uid,slot:sock.o,characterId:sock.characterId,ngay:ymdVN(),dem:0,toiDa:3,doiSoat:false});
    assert.equal(target.mau,1);assert.ok(!target.ai&&!target.hoi);assert.equal(state.dem,before);
    assert.equal(ph[mapName].get('budget')._grants.length,LIMITS.pending);
    assert.equal(ph.qcDon.get(sock.uid+':'+sock.o).targets.size,1,'capacity gate must be reached after a real combat admission');
  }
});
await check('payload and receipt limits bound a full-capacity long-message fixture',async()=>{
  const ph=fresh(),tin=Array.from({length:20},()=> 'x'.repeat(2048));
  for(let uid=1;uid<=LIMITS.accounts;uid++)for(let event=0;event<LIMITS.pending;event++)assert.equal(queueRoomReward(ph,'qcCho','u'+uid,{uid,o:0},'snThuong',319,1,tin,{dem:event,toiDa:8,tenBai:'x'.repeat(128)}),true);
  const bytes=Buffer.byteLength(JSON.stringify([...ph.qcCho]));
  assert.ok(bytes<6*1024*1024,String(bytes));
  for(const value of ph.qcCho.values())for(const grant of value._grants){assert.ok(grant.tin.length<=LIMITS.messages);assert.ok(grant.tin.every(line=>line.length<=LIMITS.messageLength));}
  assert.equal(queueRoomReward(ph,'qcCho','u1',{uid:1,o:0},'snThuong',319,1,['earned'],{dem:99}),false);
  assert.equal(queueRoomReward(ph,'qcCho','u1',{uid:1,o:0},'qcKq',319,1,['earned'],{nested:{data:'bad'}}),false);
  console.log('METRIC',JSON.stringify({accounts:ph.qcCho.size,pendingPerAccount:LIMITS.pending,serializedBytes:bytes}));
});
await check('restored scenic snapshots cannot merge new EXP into a published receipt ID',async()=>{
  // MCV storage uses the declared baseline table, with no schema-healing fixture.
  const ph=fresh();queueRoomReward(ph,'mcvCho','budget',owner,'mcvKq',53,10,['earned']);
  await QUAI_CANH.luu(ph);await flushRoomRewards(ph);
  // An old-version snapshot might not carry the new sealed flag yet.
  const snapshot=JSON.parse(DB.raw.prepare('SELECT data FROM mcv WHERE zone=53').get().data);
  for(const [,entry] of snapshot.cho)for(const grant of entry._grants)delete grant._sealed;
  DB.raw.prepare('UPDATE mcv SET data=? WHERE zone=53').run(JSON.stringify(snapshot));
  const restored=fresh();await QUAI_CANH.nap(restored);
  queueRoomReward(restored,'mcvCho','budget',owner,'mcvKq',53,20,['earned']);
  await flushRoomRewards(restored);
  assert.equal(DB.raw.prepare('SELECT SUM(exp) n FROM room_rewards').get().n,30);
});
for(const acrossAccounts of [false,true])await check('whole flush snapshot seals later '+(acrossAccounts?'accounts':'receipts')+' before awaiting D1',async()=>{
  const ph=fresh();add(ph,10,'qcKq',{dem:1});
  const account=acrossAccounts?'budget2':'budget',actor=acrossAccounts?{...owner,uid:2,characterId:2,tk:'budget2',ten:'hero2'}:owner;
  queueRoomReward(ph,'qcCho',account,actor,'qcKq',319,20,['earned'],{dem:2});
  const prepare=DB.prepare;let release,entered,first=true;
  const held=new Promise(r=>{release=r;}),seen=new Promise(r=>{entered=r;});
  DB.prepare=sql=>{const st=prepare(sql);if(!sql.startsWith('INSERT OR IGNORE INTO room_rewards'))return st;
    return {...st,bind:(...args)=>{const bound=st.bind(...args);return {...bound,run:async()=>{if(first){first=false;entered();await held;}return bound.run();}};}};
  };
  try{const task=flushRoomRewards(ph);await seen;queueRoomReward(ph,'qcCho',account,actor,'qcKq',319,30,['earned'],{dem:2});release();await task;}
  finally{release?.();DB.prepare=prepare;}
  await flushRoomRewards(ph);assert.equal(DB.raw.prepare('SELECT SUM(exp) n FROM room_rewards').get().n,60);
});
for(const mapName of ['mcvCho','qcCho'])await check(mapName+' display consumption preserves rewards queued behind the room storage commit',async()=>{
  let rows=new Map(),armed=false,release,entered;const held=new Promise(r=>release=r),seen=new Promise(r=>entered=r);
  const storage={list:async()=>structuredClone(rows),transaction:async fn=>{const next=structuredClone(rows);await fn({put:async(k,v)=>next.set(k,structuredClone(v)),delete:async k=>next.delete(k),setAlarm:async()=>{},deleteAlarm:async()=>{}});if(armed){armed=false;entered();await held;}rows=next;}};
  const ph=new Phong({storage},{DB,REALM_COMPAT:'1'}),kind=mapName==='mcvCho'?'mcvKq':'qcKq';await migrateMcv(ph);
  await qcEvent(ph,()=>queueRoomReward(ph,mapName,'budget',owner,kind,53,10,['earned']),{publish:true});armed=true;
  const task=qcEvent(ph,()=>mapName==='mcvCho'?QUAI_CANH.tick(ph,'budget',53):takeRoomRewardNotice(ph,mapName,'budget'));await seen;
  const later=qcEvent(ph,()=>queueRoomReward(ph,mapName,'budget',owner,kind,53,30,['earned']));
  try{await new Promise(r=>setTimeout(r,0));assert.equal(ph[mapName].get('budget')?._grants?.length||0,0);}finally{release();}
  await Promise.all([task,later]);assert.deepEqual(ph[mapName].get('budget')._grants.map(g=>g.kn),[30]);
  await qcEvent(ph,()=>{},{publish:true});assert.equal(DB.raw.prepare('SELECT SUM(exp) n FROM room_rewards').get().n,40);
});
DB.raw.close();process.exitCode=failed?1:0;
