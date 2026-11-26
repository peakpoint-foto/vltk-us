import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {damBaoBang} from '../src/schema.js';
import {nhip} from '../src/api/nhip.js';
import {Phong} from '../src/phong/index.js';
import {QUAI_CHUNG} from '../src/phong/quai-chung.js';
import {chayCoThu} from '../src/nguyentu.js';
import {roomRewardSchema,claimRoomRewards,flushRoomRewards} from '../src/room-rewards.js';
import {nhanVat} from '../src/api/nv.js';
import {SAN_NHIM} from '../src/phong/san-nhim.js';
import {readSnQuota} from '../src/phong/sn-quota.js';
import worker from '../src/index.js';
import {makeDB} from './d1shim.mjs';
import {PrivateFarmStore} from '../src/private-farm-store.js';
import {privateDeathPayload} from '../src/private-farm-receipts.js';
import {flushQcLoot} from '../src/qc-loot-receipts.js';
import {envNT} from '../src/nguyentu.js';
import {makeQcLoot,readQcLoot,newQcLootGrant} from '../src/qc-loot.js';
import {claimQuarantineEvidence,isClaimQuarantine} from '../src/receipt-claim-state.js';
import {qcEvent,loadQc} from '../src/phong/qc-storage.js';
import {publishPrivateDeaths} from '../src/private-farm-receipts.js';
import PRIVATE_SOURCE from '../src/private-farm-source.json';
import DROPS from '../src/drops-source.json';
import NATIVE from '../src/trang-bi-native.json';
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));
let room,failDelivery=false;
const env={REALM_COMPAT:'1',DB,PHONG:{idFromName:n=>n,get:()=>({fetch:async(url,init)=>{const r=await room.fetch(new Request(url,init));if(failDelivery){failDelivery=false;DB.raw.exec("CREATE TRIGGER fail_credit BEFORE UPDATE OF data ON characters BEGIN SELECT RAISE(ABORT,'credit aborted'); END;");}return r;}})}};
await damBaoBang(env);await roomRewardSchema(DB);DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'rewardowner','fixture','fixture')");
const read=()=>JSON.parse(DB.raw.prepare('SELECT data FROM characters WHERE user_id=1 AND slot=0').get().data);
const call=async(o=0)=>{const r=await chayCoThu({env,nd:{id:1,ten:'rewardowner'},request:new Request('https://local.invalid',{method:'POST',body:JSON.stringify({o,s:{z:319,x:100,y:100}})})},nhip);return {status:r.status,...await r.json()};};
function queue(){const sock={uid:1,o:0,tk:'rewardowner',ten:'Actor',zone:319,lvl:30,ws:{send(){}}};room.socks.add(sock);QUAI_CHUNG.thuong(room,sock,319,{dmg:new Map([['rewardowner',100]]),boss:0,ta:0});return room.qcCho.get('rewardowner').kn;}
let passed=0,failed=0;
async function test(name,fn){DB.raw.exec('DROP TRIGGER IF EXISTS fail_credit; DELETE FROM characters');if(DB.raw.prepare("SELECT name FROM sqlite_master WHERE name='room_rewards'").get())DB.raw.exec('DELETE FROM room_rewards');DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').run(JSON.stringify({name:'Actor',lvl:30,exp:0,gold:0,bag:[],equip:{},viTri:{z:319,x:100,y:100}}));room=new Phong({},env);failDelivery=false;try{await fn();passed++;console.log('PASS '+name);}catch(e){failed++;console.error('FAIL '+name,e.message);}}

const corrupt=(id,payload,exp=7)=>{const cid=DB.raw.prepare('SELECT id FROM characters WHERE user_id=1 AND slot=0').get().id;DB.raw.prepare('INSERT INTO room_rewards(id,user_id,slot,character_id,zone,exp,payload,claimed) VALUES(?,?,?,?,?,?,?,0)').run(id,1,0,cid,319,exp,payload);};
const state=id=>DB.raw.prepare('SELECT claimed FROM room_rewards WHERE id=?').get(id)?.claimed;
await test('corrupt payload is quarantined and does not jam later grants',async()=>{
  const expected=queue();failDelivery=true;await assert.rejects(call,/credit aborted/);DB.raw.exec('DROP TRIGGER fail_credit');
  corrupt('!first','not-json{');corrupt('~last','{"kind":');
  const r=await call();assert.equal(r.status,200);assert.equal(read().exp,expected);
  assert.equal(state('!first'),2);assert.equal(state('~last'),2);
  const q=DB.raw.prepare("SELECT id,reason,payload FROM room_reward_quarantine WHERE reason='payload-corrupt' ORDER BY id").all();
  assert.deepEqual(q.map(x=>x.id),['!first','~last']);assert.equal(JSON.parse(q[0].payload).raw,'not-json{');
  assert.equal((await call()).status,200);assert.equal(read().exp,expected);
});
await test('a lone corrupt payload is settled once and never grants EXP',async()=>{
  corrupt('only','garbage{',999999);
  assert.equal((await call()).status,200);assert.equal(read().exp,0);assert.equal(state('only'),2);
  assert.equal((await call()).status,200);assert.equal(read().exp,0);
  assert.equal(DB.raw.prepare("SELECT count(*) n FROM room_reward_quarantine WHERE id='only'").get().n,1);
});
await test('a payload the driver reads back cut at an embedded NUL stays pending: no grant, no evidence that cannot prove it',async()=>{
  // Only meaningful where the SQLite driver really returns a column cut at NUL: probe the very read path the claim uses.
  // Elsewhere the payload is read whole, is simply invalid JSON, and is legitimately quarantined as payload-corrupt.
  DB.raw.exec("CREATE TEMP TABLE IF NOT EXISTS nul_probe(p TEXT)");DB.raw.prepare('DELETE FROM nul_probe').run();DB.raw.prepare('INSERT INTO nul_probe(p) VALUES(?)').run('a\u0000b');
  const probe=DB.raw.prepare('SELECT p,length(CAST(p AS BLOB)) AS bytes FROM nul_probe').get();DB.raw.exec('DROP TABLE nul_probe');
  if(probe.p.length===probe.bytes)return;
  corrupt('nul','\u0000garbage',999999);corrupt('nul-kind','{"kind":"qcKq","tin":[]}\u0000junk',7);
  for(let i=0;i<2;i++){assert.equal((await call()).status,200);assert.equal(read().exp,0);assert.equal(state('nul'),0);assert.equal(state('nul-kind'),0);}
  assert.equal(DB.raw.prepare("SELECT count(*) n FROM room_reward_quarantine WHERE id LIKE 'nul%'").get().n,0);
});
await test('corrupt payload of another character is not touched',async()=>{
  corrupt('mine','{bad');
  DB.raw.prepare('INSERT INTO room_rewards(id,user_id,slot,character_id,zone,exp,payload,claimed) VALUES(?,?,?,?,?,?,?,0)').run('other',1,0,999999,319,5,'{bad');
  await call();assert.equal(state('mine'),2);assert.equal(state('other'),0);
});
await test('structurally wrong JSON (non-object or no kind) is quarantined, never granted',async()=>{
  const bad=['[]','null','"s"','5','true','{}','{"kind":5}','{"kind":""}'];
  bad.forEach((p,i)=>corrupt('bad'+i,p,50));
  assert.equal((await call()).status,200);assert.equal(read().exp,0);
  bad.forEach((p,i)=>assert.equal(state('bad'+i),2));
  assert.equal(DB.raw.prepare("SELECT count(*) n FROM room_reward_quarantine WHERE reason='payload-corrupt' AND id LIKE 'bad%'").get().n,bad.length);
});
await test('non-array tin does not throw and does not jam later grants',async()=>{
  corrupt('a-num','{"kind":"qcKq","tin":5}');corrupt('b-obj','{"kind":"qcKq","tin":{}}');corrupt('c-str','{"kind":"qcKq","tin":"abc"}');
  const r=await call();assert.equal(r.status,200);assert.equal(read().exp,21);
  ['a-num','b-obj','c-str'].forEach(id=>assert.equal(state(id),1));assert.deepEqual(r.qcKq.tin,[]);
});
await test('unsupported kind strings stay pending (rolling deploy), are never granted EXP or quarantined, and do not jam later grants',async()=>{
  const kinds=['x','pveKq','qcloot','QcKq','constructor','__proto__','toString'];
  kinds.forEach((k,i)=>corrupt('k'+i,JSON.stringify({kind:k,tin:[]}),50));corrupt('z-valid','{"kind":"qcKq","tin":[]}',9);
  const r=await call();assert.equal(r.status,200);assert.equal(read().exp,9);
  kinds.forEach((k,i)=>assert.equal(state('k'+i),0));assert.equal(state('z-valid'),1);
  assert.equal(DB.raw.prepare("SELECT count(*) n FROM room_reward_quarantine WHERE id LIKE 'k%'").get().n,0);
  assert.equal((await call()).status,200);assert.equal(read().exp,9);
});
await test('qcLoot/pveDeath with missing or malformed structure are quarantined and do not block later receipts',async()=>{
  corrupt('a1','{"kind":"qcLoot","tin":[]}',0);
  corrupt('a2','{"kind":"qcLoot","tin":[],"qcDrop":1}',0);
  corrupt('a3','{"kind":"qcLoot","tin":[],"qcDrop":1,"tpl":1,"lv":1,"se":0,"x":0,"y":0,"seed":1,"loot":"{bad"}',0);
  corrupt('b1','{"kind":"pveDeath","tin":[]}',7);
  corrupt('b2','{"kind":"pveDeath","tin":[],"death":5}',7);
  corrupt('b3','{"kind":"pveDeath","tin":[],"death":{}}',7);
  corrupt('z-valid','{"kind":"qcKq","tin":[]}',9);
  const r=await call();assert.equal(r.status,200);assert.equal(read().exp,9);
  for(const id of ['a1','a2','a3','b1','b2','b3'])assert.equal(state(id),2,id);assert.equal(state('z-valid'),1);
  assert.equal(DB.raw.prepare("SELECT count(*) n FROM room_reward_quarantine WHERE id GLOB '[ab]?'").get().n,6);
  assert.equal((await call()).status,200);assert.equal(read().exp,9);
});
const rowAt=(id,zone,exp,payload)=>{const cid=DB.raw.prepare('SELECT id FROM characters WHERE user_id=1 AND slot=0').get().id;DB.raw.prepare('INSERT INTO room_rewards(id,user_id,slot,character_id,zone,exp,payload,claimed) VALUES(?,?,?,?,?,?,?,0)').run(id,1,0,cid,zone,exp,payload);};
const reasonOf=id=>DB.raw.prepare('SELECT reason FROM room_reward_quarantine WHERE id=?').get(id)?.reason;
await test('qcLoot/pveDeath with impossible exp or zone are quarantined with evidence, not thrown, and do not block later receipts',async()=>{
  const loot='{"kind":"qcLoot","tin":[]}',death='{"kind":"pveDeath","tin":[]}';
  rowAt('c1',319,5,loot);rowAt('c2',-1,0,loot);rowAt('c3',100000,0,loot);rowAt('c4',319.5,0,loot);rowAt('c5',319,'x',loot);
  rowAt('d1',319,0,death);rowAt('d2',319,-3,death);rowAt('d3',319,1.5,death);rowAt('d4',319,'x',death);
  corrupt('z-valid','{"kind":"qcKq","tin":[]}',9);
  const r=await call();assert.equal(r.status,200);assert.equal(read().exp,9);
  for(const id of ['c1','c2','c3','c4','c5','d1','d2','d3','d4']){assert.equal(state(id),2,id);assert.equal(reasonOf(id),'receipt-value-invalid',id);}
  assert.equal(state('z-valid'),1);
  const evidence=JSON.parse(DB.raw.prepare("SELECT payload FROM room_reward_quarantine WHERE id='c1'").get().payload);assert.equal(evidence.exp,5);assert.equal(evidence.raw,loot);
  assert.equal(DB.raw.prepare("SELECT count(*) n FROM room_rewards WHERE id GLOB '[cd]?'").get().n,9);
  assert.equal((await call()).status,200);assert.equal(read().exp,9);
});
await test('fail-closed is kept for non-loot receipts with impossible exp',async()=>{
  rowAt('g1',319,0,'{"kind":"qcKq","tin":[]}');
  await assert.rejects(call,/invalid-room-reward-value/);assert.equal(state('g1'),0);assert.equal(DB.raw.prepare("SELECT count(*) n FROM room_reward_quarantine WHERE id='g1'").get().n,0);
  DB.raw.exec('DELETE FROM room_rewards');
  rowAt('q1',179,0,'{"kind":"tieuKyNhi","tin":[]}');
  await assert.rejects(call,/invalid-room-quest-reward/);assert.equal(state('q1'),0);
});
const snap=()=>({exp:read().exp,rows:DB.raw.prepare('SELECT id,claimed FROM room_rewards ORDER BY id').all(),q:DB.raw.prepare('SELECT id,reason FROM room_reward_quarantine ORDER BY id').all()});
for(const [label,trigger] of [
  ['character write fails',"CREATE TRIGGER fail_credit BEFORE UPDATE OF data ON characters BEGIN SELECT RAISE(ABORT,'credit aborted'); END"],
  ['valid receipt claim fails after quarantine insert',"CREATE TRIGGER fail_credit BEFORE UPDATE OF claimed ON room_rewards WHEN NEW.claimed=1 BEGIN SELECT RAISE(ABORT,'credit aborted'); END"]
])await test(`batch rollback (${label}): corrupt quarantine and valid reward both roll back, retry is safe`,async()=>{
  DB.raw.exec('DELETE FROM room_reward_quarantine');corrupt('!corrupt','{bad',999999);corrupt('valid','{"kind":"qcKq"}',9);
  const before=snap();
  DB.raw.exec(trigger);
  await assert.rejects(call,/credit aborted/);
  assert.deepEqual(snap(),before);assert.equal(read().exp,0);
  assert.deepEqual(JSON.parse(JSON.stringify(before.rows)),[{id:'!corrupt',claimed:0},{id:'valid',claimed:0}]);assert.deepEqual(before.q,[]);
  await assert.rejects(call,/credit aborted/);assert.deepEqual(snap(),before);
  DB.raw.exec('DROP TRIGGER fail_credit');
  const r=await call();assert.equal(r.status,200);assert.equal(read().exp,9);assert.equal(r.qcKq.kn,9);
  assert.equal(state('!corrupt'),2);assert.equal(state('valid'),1);
  assert.deepEqual(JSON.parse(JSON.stringify(DB.raw.prepare('SELECT id,reason FROM room_reward_quarantine ORDER BY id').all())),[{id:'!corrupt',reason:'payload-corrupt'}]);
  const again=await call();assert.equal(again.status,200);assert.equal(read().exp,9);assert.equal(state('valid'),1);
  assert.equal(DB.raw.prepare('SELECT count(*) n FROM room_reward_quarantine').get().n,1);
});
// A conflicting outbox record is never acknowledged, but it must not stop the pulse: it would otherwise block the
// durable save of the outbox and the claim of every sound receipt behind it.
await test('nhip: a conflicting outbox grant neither blocks the pulse nor the claim; the sound grant is credited, the wrong one stays pending',async()=>{
  const expected=queue(),cid=DB.raw.prepare('SELECT id FROM characters WHERE user_id=1 AND slot=0').get().id;
  const bad={id:'a-conflict',account:'rewardowner',kind:'qcKq',zone:319,kn:7,tin:[],slot:0,uid:1,characterId:cid,metadata:{}};
  DB.raw.prepare('INSERT INTO room_rewards(id,user_id,slot,character_id,zone,exp,payload,claimed) VALUES(?,?,?,?,?,?,?,0)').run(bad.id,1,0,cid,319,7,'{"kind":"qcKq","tin":[]}');
  DB.raw.prepare('INSERT INTO room_reward_quarantine(id,reason,payload) VALUES(?,?,?)').run(bad.id,'owner-not-found','{"x":1}');
  try{
    room.qcCho.get('rewardowner')._grants.push(bad);
    const r=await call();assert.equal(r.status,200);assert.equal(read().exp,expected);
    assert.deepEqual(room.qcCho.get('rewardowner')._grants.map(g=>g.id),['a-conflict']);
    assert.equal(state('a-conflict'),0);assert.equal(DB.raw.prepare("SELECT payload FROM room_reward_quarantine WHERE id='a-conflict'").get().payload,'{"x":1}');
    assert.equal((await call()).status,200);assert.equal(read().exp,expected);assert.deepEqual(room.qcCho.get('rewardowner')._grants.map(g=>g.id),['a-conflict']);
  }finally{DB.raw.exec('DELETE FROM room_reward_quarantine');}
});
// A receipt the publisher finds contradicting its outbox record must never be credited: the claim has no outbox, so the
// publisher pins the contradiction durably (quarantine row) and keeps the grant. Sound grants beside it are unaffected.
const cidOf=()=>DB.raw.prepare('SELECT id FROM characters WHERE user_id=1 AND slot=0').get().id;
const grantOf=(id,over={})=>({id,account:'rewardowner',kind:'qcKq',zone:319,kn:7,tin:[],slot:0,uid:1,characterId:cidOf(),metadata:{},...over});
const quarantineRow=id=>DB.raw.prepare('SELECT reason,payload FROM room_reward_quarantine WHERE id=?').get(id);
const outboxIds=()=>room.qcCho.get('rewardowner')?._grants?.map(g=>g.id)??[];
for(const [label,row] of [['exp',{exp:500}],['payload tin',{payload:'{"kind":"qcKq","tin":["x"]}'}],['payload extra key',{payload:'{"kind":"qcKq","tin":[],"extra":1}'}],['zone',{zone:320}]])
await test(`nhip: receipt contradicting the outbox grant (${label}) is never credited; pinned durably, grant kept, sound grant credited`,async()=>{
  DB.raw.exec('DELETE FROM room_reward_quarantine');
  const expected=queue(),bad=grantOf('a-lie'),r0={zone:319,exp:7,payload:'{"kind":"qcKq","tin":[]}',...row};
  DB.raw.prepare('INSERT INTO room_rewards(id,user_id,slot,character_id,zone,exp,payload,claimed) VALUES(?,?,?,?,?,?,?,0)').run(bad.id,1,0,cidOf(),r0.zone,r0.exp,r0.payload);
  room.qcCho.get('rewardowner')._grants.push(bad);
  for(let i=0;i<2;i++){
    const r=await call();assert.equal(r.status,200);assert.equal(read().exp,expected,'only the sound grant is credited');
    assert.equal(state(bad.id),2,'pinned as claim-isolated: a worker rolled back to a build without the quarantine check still never reads it');assert.deepEqual(outboxIds(),[bad.id]);assert.equal(quarantineRow(bad.id).reason,'receipt-mismatch');
  }
  DB.raw.exec('DELETE FROM room_reward_quarantine');
});
await test('nhip: a sound receipt published by the outbox grant is still credited and acknowledged (no false pin)',async()=>{
  DB.raw.exec('DELETE FROM room_reward_quarantine');
  const expected=queue();room.qcCho.get('rewardowner')._grants.push(grantOf('a-fine',{kn:11}));
  const r=await call();assert.equal(r.status,200);assert.equal(read().exp,expected+11);assert.equal(state('a-fine'),1);
  assert.deepEqual(outboxIds(),[]);assert.equal(quarantineRow('a-fine'),undefined);
});
// INSERT OR IGNORE proves nothing: a foreign quarantine row, or a receipt, that appears between the read and the write
// must not be acknowledged as ours.
const raceBeforeQuarantineWrite=act=>{const p=DB.prepare;DB.prepare=sql=>{const st=p(sql);if(!/INSERT OR IGNORE INTO room_reward_quarantine/.test(sql))return st;return {...st,bind:(...a)=>{act(a[0]);return st.bind(...a);}};};return()=>{DB.prepare=p;};};
const foreign=id=>DB.raw.prepare("INSERT OR IGNORE INTO room_reward_quarantine(id,reason,payload) VALUES(?,'owner-not-found','{\"x\":1}')").run(id);
for(const [label,make] of [
  ['owner-not-found',()=>grantOf('a-ghost',{account:'ghost',uid:undefined,characterId:undefined})],
  ['character-changed',()=>grantOf('a-char',{characterId:cidOf()+1000})],
])await test(`nhip: ${label} quarantine raced by foreign evidence is not acknowledged; foreign evidence untouched, grant kept`,async()=>{
  DB.raw.exec('DELETE FROM room_reward_quarantine');
  const expected=queue(),grant=make();room.qcCho.get('rewardowner')._grants.push(grant);
  const restore=raceBeforeQuarantineWrite(foreign);
  try{for(let i=0;i<2;i++){const r=await call();assert.equal(r.status,200);assert.equal(read().exp,expected);assert.deepEqual(outboxIds(),[grant.id]);assert.equal(quarantineRow(grant.id).payload,'{"x":1}');}}
  finally{restore();DB.raw.exec('DELETE FROM room_reward_quarantine');}
});
await test('nhip: legacy quarantine raced by foreign evidence keeps the legacy record',async()=>{
  DB.raw.exec('DELETE FROM room_reward_quarantine');
  const expected=queue();(room.mcvCho||=new Map()).set('rewardowner',{kn:75,tin:[]});
  const restore=raceBeforeQuarantineWrite(foreign);
  try{const r=await call();assert.equal(r.status,200);assert.equal(read().exp,expected);
    const legacy=room.mcvCho.get('rewardowner')?._legacy;assert.ok(legacy,'legacy record kept');assert.equal(quarantineRow(legacy.id).payload,'{"x":1}');}
  finally{restore();DB.raw.exec('DELETE FROM room_reward_quarantine');}
});
await test('nhip: owner and legacy quarantine without a race are acknowledged against their exact evidence',async()=>{
  DB.raw.exec('DELETE FROM room_reward_quarantine');
  const expected=queue(),g=grantOf('a-ghost2',{account:'ghost',uid:undefined,characterId:undefined});room.qcCho.get('rewardowner')._grants.push(g);(room.mcvCho||=new Map()).set('rewardowner',{kn:75,tin:[]});
  const r=await call();assert.equal(r.status,200);assert.equal(read().exp,expected);
  assert.deepEqual(outboxIds(),[]);assert.equal(quarantineRow('a-ghost2').reason,'owner-not-found');assert.equal(room.mcvCho.get('rewardowner')?._legacy,undefined);
  assert.equal(DB.raw.prepare("SELECT count(*) n FROM room_reward_quarantine WHERE reason='legacy-owner-unknown'").get().n,1);
  DB.raw.exec('DELETE FROM room_reward_quarantine');
});
await test('nhip: a receipt that appears before the quarantine write is never acknowledged as the quarantine nor credited',async()=>{
  DB.raw.exec('DELETE FROM room_reward_quarantine');
  const expected=queue(),g=grantOf('a-late',{account:'ghost',uid:undefined,characterId:undefined});room.qcCho.get('rewardowner')._grants.push(g);
  const restore=raceBeforeQuarantineWrite(id=>DB.raw.prepare('INSERT OR IGNORE INTO room_rewards(id,user_id,slot,character_id,zone,exp,payload,claimed) VALUES(?,?,?,?,?,?,?,0)').run(id,1,0,cidOf(),319,500,'{"kind":"qcKq","tin":[]}'));
  try{const r=await call();assert.equal(r.status,200);assert.equal(read().exp,expected,'the raced receipt is not credited');assert.equal(state('a-late'),2);assert.deepEqual(outboxIds(),[g.id]);}
  finally{restore();DB.raw.exec('DELETE FROM room_reward_quarantine');}
});
await test('nhip: owner deleted between the read and the receipt insert publishes nothing and keeps the grant',async()=>{
  DB.raw.exec('DELETE FROM room_reward_quarantine');
  const expected=queue(),g=grantOf('a-gone',{kn:13});room.qcCho.get('rewardowner')._grants.push(g);
  const p=DB.prepare;let armed=true;DB.prepare=sql=>{const st=p(sql);if(!/INSERT OR IGNORE INTO room_rewards/.test(sql))return st;return {...st,bind:(...a)=>{if(armed&&a[0]===g.id){armed=false;DB.raw.prepare('DELETE FROM characters WHERE id=?').run(cidOf());}return st.bind(...a);}};};
  // The read and every insert are batched: the owner vanishes before the whole batch, so no grant of this owner may
  // leave a receipt behind, and every grant stays in the outbox.
  try{const before=outboxIds();await call().catch(()=>{});assert.equal(DB.raw.prepare('SELECT count(*) n FROM room_rewards').get().n,0,'no orphan receipt');assert.ok(before.includes(g.id));assert.deepEqual(outboxIds(),before);}
  finally{DB.prepare=p;}
});
// ---- Claimed/quarantined receipts vs Durable Object outbox retries (own scope: own harness and counters) ----
// Realm claims rewrite payload (baseExp/awardedExp/policyVersion) and claim-time validation may quarantine a
// receipt. A Durable Object retrying its outbox after either must still be acknowledged, while real mismatches throw.
{
const disk=()=>({rows:new Map(),mode:'',async list({prefix}){return structuredClone(new Map([...this.rows].filter(([k])=>k.startsWith(prefix))));},async transaction(fn){const next=structuredClone(this.rows);await fn({put:async(k,v)=>next.set(k,structuredClone(v)),delete:async k=>next.delete(k),setAlarm:async()=>{},deleteAlarm:async()=>{}});if(this.mode==='reject')throw Error('storage-rejected');this.rows=next;if(this.mode==='commit')throw Error('storage-response-lost');}});
async function harness(realm='phlt'){
 const db=makeDB(fileURLToPath(new URL('../schema.sql',import.meta.url))),env={REALM_COMPAT:'1',REALM_ID:realm,DB:db,SESSION_KEY:'k',SESSION_TTL:'604800',TEST_MODE:'1',ASSETS:{fetch:async()=>new Response('',{status:404})},PHONG:{idFromName:n=>n,get:()=>({fetch:async()=>new Response(JSON.stringify({ai:[],tin:[],tinId:0,online:1}))})}};let cookie='';
 async function call(path,body){const r=await worker.fetch(new Request('https://test/api/'+path,{method:'POST',headers:{'content-type':'application/json',Cookie:cookie},body:JSON.stringify(body)}),env);if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];return{status:r.status,j:await r.json()};}
 await call('dang-ky',{ten:'claimed_retry',mk:'secret123'});await call('nv/0',{hero:{name:'KiemThu',series:0,sex:'m'}});
 const uid=(await db.prepare('SELECT id FROM users WHERE ten=?').bind('claimed_retry').first()).id,row=await db.prepare('SELECT id,data FROM characters WHERE user_id=? AND slot=0').bind(uid).first(),owner={uid,slot:0,characterId:row.id,zone:145};
 const save=h=>db.prepare('UPDATE characters SET data=? WHERE user_id=? AND slot=0').bind(JSON.stringify(h),uid).run();
 const hero={...JSON.parse(row.data),lvl:40,gold:100,bag:[],equip:{},skills:{},srv:{vt:{z:145,x:100,y:200,c:0,t:Date.now()},mau:{hp:100}},viTri:{z:145,x:100,y:200}};await save(hero);await roomRewardSchema(db);
 const storage=disk();let seed=0;const farm=new PrivateFarmStore(storage,owner,{random:()=>.5,lootSeed:()=>seed}),entry=await farm.enter(),spawned=await farm.command({stream:entry.stream,seq:1,spawn:[{i:0,x:100,y:200}]});
 const actor=spawned.actors[0];storage.rows.get('pve:v2:zone:145:actor:0').hp=1;await farm.command({stream:entry.stream,seq:2,hits:[{id:actor.spawn.id,skill:0}]},{owner,hero,now:Date.now()});
 const grant=[...storage.rows].find(([key])=>key.startsWith('pve:v2:death:'))[1];
 return{db,env,uid,owner,hero,save,call,storage,farm,grant,claim:()=>claimRoomRewards(envNT(env),uid,0),state:()=>db.prepare('SELECT claimed,payload FROM room_rewards WHERE id=?').bind(grant.id).first(),count:t=>db.prepare(`SELECT COUNT(*) n FROM ${t}`).first().then(r=>r.n)};
}
// Ack of the Durable Object is lost after D1 accepted the receipt: death stays pending and is replayed.
async function pendingPublished(realm){
 const h=await harness(realm),batch=h.db.batch;let lost=false;h.db.batch=async statements=>{const r=await batch(statements);if(!lost&&(await h.db.prepare('SELECT COUNT(*) n FROM room_rewards').first()).n){lost=true;throw Error('db-response-lost');}return r;};
 await assert.rejects(h.farm.publish(h.db),/db-response-lost/);h.db.batch=batch;
 assert.ok(h.storage.rows.has('pve:v2:death:'+h.grant.id));assert.equal(await h.count('room_rewards'),1);return h;
}
const settled=h=>h.storage.rows.get('pve:v2:zone:145:actor:0').death.settled;
let passed=0;
async function test(name,fn){await fn();passed++;console.log('PASS '+name);}

await test('private: realm-claimed receipt (payload rewritten by claim) is acknowledged on outbox retry',async()=>{
 const h=await pendingPublished('phlt');const original=(await h.state()).payload;
 assert.ok((await h.claim()).output.pveDeath);const after=await h.state();
 assert.equal(after.claimed,1);assert.notEqual(after.payload,original);assert.equal(JSON.parse(after.payload).baseExp,h.grant.kn);
 await h.farm.publish(h.db);
 assert.equal(settled(h),'published');assert.equal(h.storage.rows.has('pve:v2:death:'+h.grant.id),false);
 assert.deepEqual(await h.state(),after,'evidence of the claim is untouched');assert.equal(await h.count('room_rewards'),1);assert.equal(await h.count('room_reward_quarantine'),0);
});
await test('private: same retry for a non-realm claimed row (payload unchanged) and an unclaimed row',async()=>{
 const h=await pendingPublished('ctc');delete h.env.REALM_ID;assert.ok((await h.claim()).output.pveDeath);const after=await h.state();
 assert.equal(after.claimed,1);await h.farm.publish(h.db);assert.equal(settled(h),'published');assert.deepEqual(await h.state(),after);
 const fresh=await pendingPublished('ctc');await fresh.farm.publish(fresh.db);assert.equal(settled(fresh),'published');
});
await test('private: row claimed before this deploy by the old json_set statement is acknowledged',async()=>{
 const h=await pendingPublished('phlt');
 await h.db.prepare("UPDATE room_rewards SET claimed=1, payload=json_set(payload,'$.baseExp',?,'$.awardedExp',?,'$.policyVersion',?) WHERE id=?").bind(h.grant.kn,h.grant.kn,1,h.grant.id).run();
 await h.farm.publish(h.db);assert.equal(settled(h),'published');
});
// A claim only quarantines a receipt whose structure is certainly wrong, and such a row never equals a payload this
// producer would publish; the published-then-quarantined shape is therefore built by hand with the claim's evidence.
const quarantineAsClaim=async h=>{
 const row=await h.db.prepare('SELECT id,zone,exp,payload FROM room_rewards WHERE id=?').bind(h.grant.id).first();
 await h.db.batch([h.db.prepare('UPDATE room_rewards SET claimed=2 WHERE id=?').bind(h.grant.id),h.db.prepare('INSERT INTO room_reward_quarantine(id,reason,payload) VALUES(?,?,?)').bind(h.grant.id,'payload-invalid-structure',claimQuarantineEvidence(row))]);
};
await test('private: receipt quarantined by a claim does not jam the outbox, evidence stays',async()=>{
 const h=await pendingPublished('phlt');await quarantineAsClaim(h);
 const before=await h.state(),q=await h.db.prepare('SELECT id,reason,payload FROM room_reward_quarantine').first();
 assert.equal(before.claimed,2);assert.equal(q.id,h.grant.id);
 await h.farm.publish(h.db);
 assert.equal(settled(h),'published');assert.equal(h.storage.rows.has('pve:v2:death:'+h.grant.id),false);
 assert.deepEqual(await h.state(),before);assert.deepEqual(await h.db.prepare('SELECT id,reason,payload FROM room_reward_quarantine').first(),q);assert.equal(await h.count('room_reward_quarantine'),1);
 assert.equal(await h.claim(),null);
});
await test('private: map missing from an older catalog defers the receipt (no quarantine, no grant, outbox acked); restored catalog grants it exactly once',async()=>{
 const h=await pendingPublished('phlt');
 const hero=async()=>JSON.parse((await h.db.prepare('SELECT data FROM characters WHERE user_id=? AND slot=0').bind(h.uid).first()).data);
 const stable=async()=>{const {srv,...rest}=await hero();return JSON.stringify(rest);};
 const before=await stable(),receipt=await h.state();
 const map=PRIVATE_SOURCE.maps[145];delete PRIVATE_SOURCE.maps[145];
 try{
  for(let i=0;i<3;i++){assert.equal((await h.claim())?.output?.pveDeath,undefined);assert.equal(await stable(),before);assert.deepEqual(await h.state(),receipt);assert.equal(await h.count('room_reward_quarantine'),0);}
 }finally{PRIVATE_SOURCE.maps[145]=map;}
 assert.equal(receipt.claimed,0);
 const granted=await h.claim();assert.ok(granted.output.pveDeath);
 const after=await h.state();assert.equal(after.claimed,1);assert.equal(await h.count('room_reward_quarantine'),0);
 const settledHero=await stable();assert.notEqual(settledHero,before);
 assert.equal(await h.claim(),null);assert.equal(await stable(),settledHero);assert.deepEqual(await h.state(),after);
 await h.farm.publish(h.db);assert.equal(settled(h),'published');
});
await test('private: deferred receipt does not block a valid receipt published behind it',async()=>{
 const h=await pendingPublished('phlt');
 const row=await h.db.prepare('SELECT user_id,slot,character_id FROM room_rewards WHERE id=?').bind(h.grant.id).first();
 await h.db.prepare('INSERT INTO room_rewards(id,user_id,slot,character_id,zone,exp,payload) VALUES(?,?,?,?,?,?,?)').bind('~later',row.user_id,row.slot,row.character_id,319,7,'{"kind":"qcKq","tin":[]}').run();
 const map=PRIVATE_SOURCE.maps[145];delete PRIVATE_SOURCE.maps[145];
 try{const r=await h.claim();assert.ok(r.output.qcKq.kn>0);assert.equal(r.output.qcKq.kn,JSON.parse((await h.db.prepare("SELECT payload FROM room_rewards WHERE id='~later'").first()).payload).awardedExp);}finally{PRIVATE_SOURCE.maps[145]=map;}
 assert.equal((await h.state()).claimed,0);assert.equal((await h.db.prepare("SELECT claimed FROM room_rewards WHERE id='~later'").first()).claimed,1);
 assert.ok((await h.claim()).output.pveDeath);assert.equal((await h.state()).claimed,1);
});
await test('private: unknown death schema version is deferred; certain malformed or foreign receipts are quarantined with evidence',async()=>{
 const bad=[['newer schema v3',"UPDATE room_rewards SET payload=json_set(payload,'$.death.v',3) WHERE id=?",0,null],
  ['wrong owner character',"UPDATE room_rewards SET payload=json_set(payload,'$.death.owner.characterId',999999) WHERE id=?",2,'payload-invalid-structure'],
  ['kn differs from receipt exp',"UPDATE room_rewards SET payload=json_set(payload,'$.death.kn',999999) WHERE id=?",2,'payload-invalid-structure'],
  ['victim tpl differs from loot',"UPDATE room_rewards SET payload=json_set(payload,'$.death.victim.tpl',99) WHERE id=?",2,'payload-invalid-structure'],
  ['tin not empty',"UPDATE room_rewards SET payload=json_set(payload,'$.tin',json('[\"x\"]')) WHERE id=?",2,'payload-invalid-structure'],
  ['loot item malformed (n=2)',"UPDATE room_rewards SET payload=json_set(payload,'$.death.loot.loot','{\"items\":[{\"k\":\"amulet:1\",\"n\":2}],\"money\":0,\"luck\":0}') WHERE id=?",2,'payload-invalid-structure'],
  ['exp column differs',"UPDATE room_rewards SET exp=exp+1 WHERE id=?",2,'payload-invalid-structure']];
 for(const [label,sql,claimed,reason] of bad){
  const h=await pendingPublished('phlt');
  await h.db.prepare(sql).bind(h.grant.id).run();const stored=await h.state();
  assert.equal((await h.claim())?.output?.pveDeath,undefined,label);
  assert.equal((await h.state()).claimed,claimed,label);
  const q=await h.db.prepare('SELECT reason,payload FROM room_reward_quarantine WHERE id=?').bind(h.grant.id).first();
  assert.equal(q?.reason??null,reason,label);
  if(q)assert.equal(JSON.parse(q.payload).raw,stored.payload,label);else assert.equal((await h.state()).payload,stored.payload,label);
 }
});
async function mismatchCase(label,mutate,pattern){
 await test('private: real mismatch is still rejected and keeps the outbox — '+label,async()=>{
  const h=await pendingPublished('phlt');await h.claim();await mutate(h);
  await assert.rejects(h.farm.publish(h.db),pattern);assert.ok(h.storage.rows.has('pve:v2:death:'+h.grant.id));assert.equal(settled(h),null);
 });
}
const patch=(h,sql,...args)=>h.db.prepare(sql).bind(...args,h.grant.id).run();
await mismatchCase('death body changed',h=>patch(h,"UPDATE room_rewards SET payload=json_set(payload,'$.death.at',?) WHERE id=?",1),/receipt-mismatch/);
await mismatchCase('extra key injected',h=>patch(h,"UPDATE room_rewards SET payload=json_set(payload,'$.extra',?) WHERE id=?",1),/receipt-mismatch/);
await mismatchCase('baseExp differs from receipt exp',h=>patch(h,"UPDATE room_rewards SET payload=json_set(payload,'$.baseExp',?) WHERE id=?",h.grant.kn+1),/receipt-mismatch/);
await mismatchCase('awardedExp differs from receipt exp',h=>patch(h,"UPDATE room_rewards SET payload=json_set(payload,'$.awardedExp',?) WHERE id=?",h.grant.kn*2),/receipt-mismatch/);
await mismatchCase('policyVersion invalid',h=>patch(h,"UPDATE room_rewards SET payload=json_set(payload,'$.policyVersion',?) WHERE id=?",'x'),/receipt-mismatch/);
await mismatchCase('annotation missing a key',h=>patch(h,"UPDATE room_rewards SET payload=json_remove(payload,'$.awardedExp') WHERE id=?"),/receipt-mismatch/);
await mismatchCase('exp column changed',h=>patch(h,'UPDATE room_rewards SET exp=exp+1 WHERE id=?'),/receipt-mismatch/);
await mismatchCase('owner character changed',h=>patch(h,'UPDATE room_rewards SET character_id=character_id+1 WHERE id=?'),/receipt-mismatch/);
await mismatchCase('annotation on a row that was never claimed',h=>patch(h,'UPDATE room_rewards SET claimed=0 WHERE id=?'),/receipt-mismatch/);
await test('private: quarantine of a row whose payload was damaged is NOT acknowledged',async()=>{
 const h=await pendingPublished('phlt');
 await h.db.prepare("UPDATE room_rewards SET payload='{bad' WHERE id=?").bind(h.grant.id).run();await h.claim();
 assert.equal((await h.state()).claimed,2);assert.equal((await h.db.prepare('SELECT reason FROM room_reward_quarantine').first()).reason,'payload-corrupt');
 await assert.rejects(h.farm.publish(h.db),/receipt-mismatch/);assert.ok(h.storage.rows.has('pve:v2:death:'+h.grant.id));
});
await test('private: quarantine evidence that does not describe the stored row is NOT acknowledged',async()=>{
 const h=await pendingPublished('phlt');
 await quarantineAsClaim(h);
 await h.db.prepare("UPDATE room_reward_quarantine SET payload=json_set(payload,'$.raw','other') WHERE id=?").bind(h.grant.id).run();
 await assert.rejects(h.farm.publish(h.db),/receipt-mismatch/);
 await h.db.prepare("UPDATE room_reward_quarantine SET reason='owner-not-found' WHERE id=?").bind(h.grant.id).run();
 await assert.rejects(h.farm.publish(h.db),/receipt-mismatch/);
 const other=await pendingPublished('phlt');await other.db.prepare('INSERT INTO room_reward_quarantine(id,reason,payload) VALUES(?,?,?)').bind(other.grant.id,'owner-not-found',JSON.stringify(other.grant)).run();
 await assert.rejects(other.farm.publish(other.db),/receipt-mismatch/);
});
await test('private: an unclaimed receipt contradicting the outbox is pinned, kept in the outbox and never granted by the claim',async()=>{
 const h=await pendingPublished('phlt');await patch(h,"UPDATE room_rewards SET payload=json_set(payload,'$.death.at',?) WHERE id=?",1);
 await assert.rejects(h.farm.publish(h.db),/receipt-mismatch/);assert.ok(h.storage.rows.has('pve:v2:death:'+h.grant.id));
 assert.equal((await h.db.prepare('SELECT reason FROM room_reward_quarantine WHERE id=?').bind(h.grant.id).first()).reason,'receipt-mismatch');
 for(let i=0;i<2;i++){assert.equal((await h.claim())?.output?.pveDeath,undefined);assert.equal((await h.state()).claimed,2);}
 await assert.rejects(h.farm.publish(h.db),/receipt-mismatch/);assert.ok(h.storage.rows.has('pve:v2:death:'+h.grant.id));assert.equal(settled(h),null);
 const paid=await pendingPublished('phlt');await paid.claim();await patch(paid,"UPDATE room_rewards SET payload=json_set(payload,'$.death.at',?) WHERE id=?",1);
 await assert.rejects(paid.farm.publish(paid.db),/receipt-mismatch/);assert.equal(await paid.count('room_reward_quarantine'),0,'a row already paid is not pinned');
});

// Shared-ground qcLoot outbox (Phong.qcDrops) uses the same publication contract.
let metadata;
for(let i=0;i<20000;i++){const m=makeQcLoot({tpl:3,lvl:32,se:1,x:400,y:500},145,10,Math.imul(i,2654435761)>>>0);if(readQcLoot(m).items.length){metadata=m;break;}}
assert.ok(metadata);
async function qcHarness(){
 const h=await harness('phlt'),g=newQcLootGrant('claimed_retry',{uid:h.uid,o:0,characterId:h.owner.characterId,lvl:40,luck:10},145,metadata),ph={env:h.env,qcDrops:new Map([[g.id,g]])};
 await flushRoomRewards(ph);assert.equal(ph.qcDrops.size,0);
 const state=()=>h.db.prepare('SELECT claimed,payload FROM room_rewards WHERE id=?').bind(g.id).first();
 return{...h,g,ph,state,again:async(grant=g)=>{ph.qcDrops.set(grant.id,grant);await flushRoomRewards(ph);}};
}
await test('qcLoot: realm-claimed receipt is acknowledged on outbox retry; pre-deploy claim too',async()=>{
 const q=await qcHarness();const original=(await q.state()).payload;await h0(q);
 const after=await q.state();assert.equal(after.claimed,1);assert.notEqual(after.payload,original);
 await q.again();assert.equal(q.ph.qcDrops.size,0);assert.deepEqual(await q.state(),after);
 async function h0(x){assert.ok((await x.claim()).ground.length);}
 const old=await qcHarness();await old.db.prepare("UPDATE room_rewards SET claimed=1, payload=json_set(payload,'$.baseExp',0,'$.awardedExp',0,'$.policyVersion',1) WHERE id=?").bind(old.g.id).run();
 await old.again();assert.equal(old.ph.qcDrops.size,0);
});
await test('qcLoot: real mismatch after claim is still rejected and keeps the outbox record',async()=>{
 for(const [label,sql,args] of [['metadata',"UPDATE room_rewards SET payload=json_set(payload,'$.x',?) WHERE id=?",[401]],['baseExp',"UPDATE room_rewards SET payload=json_set(payload,'$.baseExp',?) WHERE id=?",[3]],['unclaimed',"UPDATE room_rewards SET claimed=0 WHERE id=?",[]]]){
  const q=await qcHarness();await q.claim();await q.db.prepare(sql).bind(...args,q.g.id).run();
  q.ph.qcDrops.set(q.g.id,q.g);await assert.rejects(flushRoomRewards(q.ph),/qc-loot-receipt-mismatch/,label);assert.equal(q.ph.qcDrops.size,1,label);
 }
});
await test('qcLoot: an unclaimed receipt contradicting the outbox is pinned, kept in the outbox and never granted by the claim',async()=>{
 const q=await qcHarness();await q.db.prepare("UPDATE room_rewards SET payload=json_set(payload,'$.x',?) WHERE id=?").bind(401,q.g.id).run();
 q.ph.qcDrops.set(q.g.id,q.g);await assert.rejects(flushRoomRewards(q.ph),/qc-loot-receipt-mismatch/);assert.equal(q.ph.qcDrops.size,1);
 assert.equal((await q.db.prepare('SELECT reason FROM room_reward_quarantine WHERE id=?').bind(q.g.id).first()).reason,'receipt-mismatch');
 for(let i=0;i<2;i++){const r=await q.claim();assert.equal(r?.ground?.length||0,0);assert.equal((await q.state()).claimed,2);}
 q.ph.qcDrops.set(q.g.id,q.g);await assert.rejects(flushRoomRewards(q.ph),/qc-loot-receipt-mismatch/);assert.equal(q.ph.qcDrops.size,1);
 const paid=await qcHarness();await paid.claim();await paid.db.prepare("UPDATE room_rewards SET payload=json_set(payload,'$.x',?) WHERE id=?").bind(401,paid.g.id).run();
 paid.ph.qcDrops.set(paid.g.id,paid.g);await assert.rejects(flushRoomRewards(paid.ph),/qc-loot-receipt-mismatch/);assert.equal(await paid.db.prepare('SELECT count(*) n FROM room_reward_quarantine WHERE id=?').bind(paid.g.id).first().then(r=>r.n),0,'a row already paid is not pinned');
 const racing=await qcHarness(),db=racing.db,b=db.batch;let n=0;
 db.batch=async s=>{if(++n===2)await db.prepare("UPDATE room_rewards SET payload=json_set(payload,'$.x',?) WHERE id=?").bind(401,racing.g.id).run();return b(s);};
 racing.ph.qcDrops.set(racing.g.id,racing.g);await assert.rejects(flushRoomRewards(racing.ph),/qc-loot-receipt-mismatch|publication-not-confirmed/);db.batch=b;
 assert.equal(racing.ph.qcDrops.size,1);assert.equal((await db.prepare('SELECT reason FROM room_reward_quarantine WHERE id=?').bind(racing.g.id).first()).reason,'receipt-mismatch');
});
// Rolling deploy: an older worker holds an older item catalog. A well-formed qcLoot naming data it does not know
// must stay pending (claimed=0, evidence in place, nothing granted) and be granted once, only once, when the catalog is current.
const lootWith=native=>{for(let i=0;i<40000;i++){const m=makeQcLoot({tpl:3,lvl:32,se:1,x:400,y:500},145,10,Math.imul(i,2654435761)>>>0);if(readQcLoot(m).items.some(it=>!!it.pcNative===native))return m;}throw Error('no loot fixture');};
const itemOf=(m,native)=>readQcLoot(m).items.find(it=>!!it.pcNative===native);
const lootRow=(h,id,m,zone=145)=>h.db.prepare('INSERT INTO room_rewards(id,user_id,slot,character_id,zone,exp,payload) VALUES(?,?,?,?,?,?,?)').bind(id,h.uid,0,h.owner.characterId,zone,0,JSON.stringify({...m,kind:'qcLoot',tin:[]})).run();
const kqRow=(h,id,exp=7)=>h.db.prepare('INSERT INTO room_rewards(id,user_id,slot,character_id,zone,exp,payload) VALUES(?,?,?,?,?,?,?)').bind(id,h.uid,0,h.owner.characterId,319,exp,'{"kind":"qcKq","tin":[]}').run();
const rowState=(h,id)=>h.db.prepare('SELECT claimed FROM room_rewards WHERE id=?').bind(id).first().then(r=>r.claimed);
const quarantineOf=(h,id)=>h.db.prepare('SELECT reason,payload FROM room_reward_quarantine WHERE id=?').bind(id).first();
const heroOf=async h=>JSON.parse((await h.db.prepare('SELECT data FROM characters WHERE user_id=? AND slot=0').bind(h.uid).first()).data);
const withLoot=(m,loot)=>({...m,loot:JSON.stringify(loot)});
// Simulates the older deployment's catalog by removing one entry from the module data, restored by the returned function.
function oldCatalog(item){
 if(item.pcNative){const v=NATIVE.items[item.k];delete NATIVE.items[item.k];return()=>{NATIVE.items[item.k]=v;};}
 const saved=[...DROPS.itemKeys];DROPS.itemKeys.splice(0,DROPS.itemKeys.length,...saved.filter(k=>k!==item.k));return()=>DROPS.itemKeys.splice(0,DROPS.itemKeys.length,...saved);
}
for(const native of [false,true])await test(`qcLoot: ${native?'pcNative':'plain'} item missing from an older catalog is deferred, never quarantined, granted exactly once after recovery`,async()=>{
 const m=lootWith(native),loot=readQcLoot(m),missing=itemOf(m,native),h=await harness('phlt');
 await lootRow(h,'a-old',m);await kqRow(h,'~later');
 const restore=oldCatalog(missing);let held;
 try{
  const first=await h.claim();assert.ok(first.output.qcKq.kn>0);assert.equal(first.output.qcLoot,undefined);assert.equal(first.ground.length,0);
  assert.equal(await rowState(h,'a-old'),0);assert.equal(await rowState(h,'~later'),1);held=await heroOf(h);assert.equal(held.dat,undefined);
  for(let i=0;i<3;i++){await h.claim();assert.equal(await rowState(h,'a-old'),0);assert.equal(await quarantineOf(h,'a-old'),null);const now=await heroOf(h);assert.equal(now.gold,held.gold);assert.equal(now.dat,undefined);}
 }finally{restore();}
 const granted=await h.claim();assert.equal(granted.ground.length,loot.items.length);
 const after=await heroOf(h);assert.equal(after.gold,held.gold+loot.money);assert.equal(after.dat.length,loot.items.length);assert.deepEqual(after.dat.map(d=>d.g),loot.items.map((_,i)=>'qc:a-old:'+i));
 assert.equal(await rowState(h,'a-old'),1);assert.equal(await quarantineOf(h,'a-old'),null);
 assert.equal(await h.claim(),null);assert.equal(await h.claim(),null);
 const settled=await heroOf(h);assert.equal(settled.gold,after.gold);assert.equal(settled.dat.length,loot.items.length);
});
await test('qcLoot: well-formed unknown item key and unknown pcNative schema stay pending and are never granted',async()=>{
 const m=lootWith(false),h=await harness('phlt'),known=itemOf(m,false);
 await lootRow(h,'u-key',withLoot(m,{items:[{k:'zzz:999',n:1}],money:5,luck:0}));
 await lootRow(h,'u-pc',withLoot(m,{items:[{k:'meleeweapon:1',n:1,s:0,d:[],m:1,pcNative:{version:5,seed:1,luck:0,levels:[1],magic:[]}}],money:5,luck:0}));
 await lootRow(h,'u-mix',withLoot(m,{items:[known,{k:'zzz:999',n:1}],money:5,luck:0}));
 await kqRow(h,'~later');const before=(await heroOf(h)).gold;
 for(let i=0;i<2;i++){await h.claim();for(const id of ['u-key','u-pc','u-mix']){assert.equal(await rowState(h,id),0,id);assert.equal(await quarantineOf(h,id),null,id);}}
 const hero=await heroOf(h);assert.equal(hero.gold,before);assert.equal(hero.dat,undefined);assert.equal(await rowState(h,'~later'),1);
});
await test('qcLoot: a long run of deferred receipts does not block valid receipts behind it',async()=>{
 const h=await harness('phlt'),unknown=JSON.stringify({...withLoot(lootWith(false),{items:[{k:'zzz:999',n:1}],money:1,luck:0}),kind:'qcLoot',tin:[]});
 await h.db.batch(Array.from({length:130},(_,i)=>h.db.prepare('INSERT INTO room_rewards(id,user_id,slot,character_id,zone,exp,payload) VALUES(?,?,?,?,?,?,?)').bind('d'+String(i).padStart(3,'0'),h.uid,0,h.owner.characterId,145,0,unknown)));
 await kqRow(h,'~later');
 assert.ok((await h.claim()).output.qcKq.kn>0);assert.equal(await rowState(h,'~later'),1);
 assert.equal((await h.db.prepare('SELECT COUNT(*) n FROM room_rewards WHERE claimed=0').first()).n,130);assert.equal((await h.db.prepare('SELECT COUNT(*) n FROM room_reward_quarantine').first()).n,0);
});
// Structural damage is certain whatever the catalog holds: quarantined (evidence kept, never granted) under a current
// AND an older catalog, and it never blocks a valid receipt.
const cut=(m,edit)=>{const loot=JSON.parse(m.loot);edit(loot);return {...m,loot:JSON.stringify(loot)};};
const malformedCases=(plain,native)=>[
 ['loot is not JSON',{...plain,loot:'{bad'}],
 ['loot is not an object',{...plain,loot:'[]'}],
 ['item count n=2',cut(plain,l=>{l.items[0].n=2;})],
 ['item with extra field',cut(plain,l=>{l.items[0].extra=1;})],
 ['item without key',cut(plain,l=>{delete l.items[0].k;})],
 ['item is not an object',cut(plain,l=>{l.items[0]=7;})],
 ['negative money',cut(plain,l=>{l.money=-1;})],
 ['too many rolls',cut(plain,l=>{l.items=Array.from({length:25},()=>l.items[0]);})],
 ['unknown key AND n=2',cut(plain,l=>{l.items=[{k:'zzz:999',n:2}];})],
 ['unknown key beside a malformed item',cut(plain,l=>{l.items=[{k:'zzz:999',n:1},{k:'amulet:1',n:1,junk:1}];})],
 ['pcNative levels out of range',cut(native,l=>{l.items[0].pcNative.levels=[11];})],
 ['pcNative missing field',cut(native,l=>{delete l.items[0].pcNative.seed;})],
 ['metadata without qcDrop',(({qcDrop,...rest})=>rest)(plain)],
 ['metadata tpl out of range',{...plain,tpl:0}],
 ['metadata with extra field',{...plain,extra:1}],
];
for(const [label,old] of [['current catalog',false],['older catalog',true]])await test(`qcLoot: certainly malformed structure is quarantined with evidence under the ${label} and does not block later receipts`,async()=>{
 const pm=lootWith(false),nm=lootWith(true),plainItem=itemOf(pm,false),nativeItem=itemOf(nm,true),h=await harness('phlt');
 const cases=malformedCases(withLoot(pm,{items:[plainItem],money:3,luck:0}),withLoot(nm,{items:[nativeItem],money:3,luck:0}));
 for(const [i,[,payload]] of cases.entries())await lootRow(h,'m'+String(i).padStart(2,'0'),payload);
 await kqRow(h,'~later');
 const restore=old?[oldCatalog(plainItem),oldCatalog(nativeItem)]:[];
 try{await h.claim();}finally{restore.reverse().forEach(r=>r());}
 assert.equal(await rowState(h,'~later'),1);
 for(const [i,[label]] of cases.entries()){
  const id='m'+String(i).padStart(2,'0');assert.equal(await rowState(h,id),2,label);assert.equal((await quarantineOf(h,id))?.reason,'payload-invalid-structure',label);
  assert.equal(JSON.parse((await quarantineOf(h,id)).payload).raw,(await h.db.prepare('SELECT payload FROM room_rewards WHERE id=?').bind(id).first()).payload,label);
 }
 const hero=await heroOf(h);assert.equal(hero.dat,undefined);assert.equal(hero.gold,100);
 assert.equal(await h.claim(),null);
});

// ---- Fail-closed: every acknowledgement reads receipt AND quarantine together; claims never write unverifiable evidence ----
const insertQuarantine=(h,id,reason,payload)=>h.db.prepare('INSERT INTO room_reward_quarantine(id,reason,payload) VALUES(?,?,?)').bind(id,reason,payload).run();
const insertReceipt=(h,id,zone,exp,payload)=>h.db.prepare('INSERT INTO room_rewards(id,user_id,slot,character_id,zone,exp,payload) VALUES(?,?,?,?,?,?,?)').bind(id,h.uid,0,h.owner.characterId,zone,exp,payload).run();
// Runs `race` right after the 2nd D1 batch (1st = reads, 2nd = writes) of a publisher: the verify read must see it.
const raceAfterWrite=(db,race)=>{const rb=db.batch;let n=0;db.batch=async s=>{const r=await rb(s);if(++n===2)await race();return r;};return()=>{db.batch=rb;};};
async function qcFresh(){const h=await harness('phlt'),g=newQcLootGrant('claimed_retry',{uid:h.uid,o:0,characterId:h.owner.characterId,lvl:40,luck:10},145,metadata);return{...h,g,ph:{env:h.env,qcDrops:new Map([[g.id,g]])}};}
await test('qcLoot: quarantine racing in after the receipt insert is NOT acknowledged',async()=>{
 const q=await qcFresh(),undo=raceAfterWrite(q.db,()=>insertQuarantine(q,q.g.id,'owner-not-found',JSON.stringify(q.g)));
 try{await assert.rejects(flushQcLoot(q.ph),/qc-loot-/);}finally{undo();}
 assert.equal(q.ph.qcDrops.size,1);
});
await test('qcLoot: receipt racing in after the quarantine insert is NOT acknowledged',async()=>{
 const q=await qcFresh();await q.db.prepare('UPDATE characters SET id=id+100 WHERE id=?').bind(q.owner.characterId).run();
 const undo=raceAfterWrite(q.db,()=>insertReceipt(q,q.g.id,q.g.zone,0,JSON.stringify({...q.g.metadata,kind:q.g.kind,tin:q.g.tin})));
 try{await assert.rejects(flushQcLoot(q.ph),/qc-loot-/);}finally{undo();}
 assert.equal(q.ph.qcDrops.size,1);
});
await test('private: claimed=2 receipt without quarantine evidence is NOT acknowledged',async()=>{
 const h=await pendingPublished('phlt');await h.db.prepare('UPDATE room_rewards SET claimed=2 WHERE id=?').bind(h.grant.id).run();
 await assert.rejects(h.farm.publish(h.db),/private-/);assert.ok(h.storage.rows.has('pve:v2:death:'+h.grant.id));assert.equal(settled(h),null);
});
await test('private: quarantine racing in after the receipt insert is NOT acknowledged',async()=>{
 const h=await harness('phlt'),undo=raceAfterWrite(h.db,()=>insertQuarantine(h,h.grant.id,'owner-not-found',JSON.stringify(h.grant)));
 try{await assert.rejects(h.farm.publish(h.db),/private-/);}finally{undo();}
 assert.ok(h.storage.rows.has('pve:v2:death:'+h.grant.id));assert.equal(settled(h),null);
});
await test('private: receipt racing in after the quarantine insert is NOT acknowledged',async()=>{
 const h=await harness('phlt');await h.db.prepare('UPDATE characters SET id=id+100 WHERE id=?').bind(h.owner.characterId).run();
 const o=h.owner,undo=raceAfterWrite(h.db,()=>h.db.prepare('INSERT INTO room_rewards(id,user_id,slot,character_id,zone,exp,payload) VALUES(?,?,?,?,?,?,?)').bind(h.grant.id,o.uid,o.slot,o.characterId,o.zone,h.grant.kn,privateDeathPayload(h.grant)).run());
 try{await assert.rejects(h.farm.publish(h.db),/private-/);}finally{undo();}
 assert.ok(h.storage.rows.has('pve:v2:death:'+h.grant.id));assert.equal(settled(h),null);
});
await test('claim: quarantine id collision with foreign evidence never marks claimed=2 and never jams other receipts',async()=>{
 const h=await harness('phlt');await insertReceipt(h,'a-bad',319,7,'not-json{');await kqRow(h,'~later');
 await insertQuarantine(h,'a-bad','owner-not-found','{"other":"evidence"}');
 for(let i=0;i<2;i++){
  const r=await h.claim();if(!i)assert.ok(r.output.qcKq.kn>0);
  assert.equal(await rowState(h,'a-bad'),0);assert.deepEqual(await quarantineOf(h,'a-bad'),{reason:'owner-not-found',payload:'{"other":"evidence"}'});assert.equal(await h.count('room_reward_quarantine'),1);
 }
 assert.equal(await rowState(h,'~later'),1);
 const evidence=claimQuarantineEvidence({id:'a-bad',zone:319,exp:7,payload:'not-json{'});
 await h.db.prepare('UPDATE room_reward_quarantine SET payload=? WHERE id=?').bind(evidence,'a-bad').run();
 await h.claim();assert.equal(await rowState(h,'a-bad'),0,'exact payload under a foreign reason is still a collision');
 await h.db.prepare("UPDATE room_reward_quarantine SET reason='payload-corrupt' WHERE id=?").bind('a-bad').run();
 await h.claim();assert.equal(await rowState(h,'a-bad'),2);assert.deepEqual(await quarantineOf(h,'a-bad'),{reason:'payload-corrupt',payload:evidence});assert.equal(await h.count('room_reward_quarantine'),1);
});
await test('claim: kind unknown to this deployment (rolling deploy) stays pending, is never quarantined, and does not block other receipts',async()=>{
 const h=await harness('phlt');await insertReceipt(h,'a-future',319,7,'{"kind":"futureKind","tin":[]}');await kqRow(h,'~later');await insertReceipt(h,'b-nokind',319,7,'{"kind":7,"tin":[]}');
 const r=await h.claim();assert.deepEqual(Object.keys(r.output),['qcKq']);
 for(let i=0;i<2;i++){await h.claim();assert.equal(await rowState(h,'a-future'),0);assert.equal(await quarantineOf(h,'a-future'),null);}
 assert.equal(await rowState(h,'~later'),1);
 assert.equal(await rowState(h,'b-nokind'),2);assert.equal((await quarantineOf(h,'b-nokind')).reason,'payload-corrupt');
});
// ---- Final review blockers: ACK re-verification, claim vs quarantine, quarantine CAS, truncated evidence ----
const raceBeforeClaimWrite=(db,race)=>{const rb=db.batch;let done=false;db.batch=async s=>{if(!done&&/^\s*UPDATE\s+characters\b/i.test(String(s?.[0]?._sql||''))){done=true;await race();}return rb(s);};return()=>{db.batch=rb;};};
for(const [label,race] of [
 ['quarantine row',(q,id,g)=>insertQuarantine(q,id,'owner-not-found',JSON.stringify(g))],
 ['claimed=2 without evidence',(q,id)=>q.db.prepare('UPDATE room_rewards SET claimed=2 WHERE id=?').bind(id).run()],
])await test(`qcLoot: an already-published receipt is re-verified after the writes of the same flush (${label} racing in keeps its outbox record)`,async()=>{
 const q=await qcFresh();await flushQcLoot(q.ph);assert.equal(q.ph.qcDrops.size,0);
 const second=newQcLootGrant('claimed_retry',{uid:q.uid,o:0,characterId:q.owner.characterId,lvl:40,luck:10},145,metadata);
 q.ph.qcDrops.set(q.g.id,q.g);q.ph.qcDrops.set(second.id,second);
 const undo=raceAfterWrite(q.db,()=>race(q,q.g.id,q.g));
 try{await assert.rejects(flushQcLoot(q.ph),/qc-loot-/);}finally{undo();}
 assert.ok(q.ph.qcDrops.has(q.g.id),'conflicting receipt keeps its outbox record');
});
await test('claim: valid receipt that has a quarantine row is never granted, whether the row pre-exists or races in before the write',async()=>{
 const m=lootWith(false),h=await harness('phlt');
 await kqRow(h,'a-kq');await lootRow(h,'b-loot',m);await kqRow(h,'~later');
 await insertQuarantine(h,'a-kq','owner-not-found','{"x":1}');await insertQuarantine(h,'b-loot','character-changed','{"x":2}');
 for(let i=0;i<2;i++){
  const r=await h.claim();
  if(!i){assert.equal(r.output.qcKq.kn,JSON.parse((await h.db.prepare("SELECT payload FROM room_rewards WHERE id='~later'").first()).payload).awardedExp);assert.equal(r.output.qcLoot,undefined);assert.equal(r.ground.length,0);}
  for(const id of ['a-kq','b-loot']){assert.equal(await rowState(h,id),0,id);assert.ok(await quarantineOf(h,id),id);}
 }
 assert.equal(await rowState(h,'~later'),1);assert.equal(await h.count('ground_items'),0);assert.equal((await heroOf(h)).dat,undefined);
 const g=await harness('phlt');await kqRow(g,'r-kq');await lootRow(g,'r-loot',m);const before=await heroOf(g);
 const undo=raceBeforeClaimWrite(g.db,()=>insertQuarantine(g,'r-kq','owner-not-found','{"x":1}'));
 try{await assert.rejects(g.claim(),/xung-dot/);}finally{undo();}
 assert.deepEqual(await heroOf(g),before);assert.equal(await rowState(g,'r-kq'),0);assert.equal(await rowState(g,'r-loot'),0);assert.equal(await g.count('ground_items'),0);
});
for(const [label,edit] of [
 ['payload',"UPDATE room_rewards SET payload='not-json{CHANGED' WHERE id='c-bad'"],
 ['zone',"UPDATE room_rewards SET zone=320 WHERE id='c-bad'"],
 ['exp',"UPDATE room_rewards SET exp=8 WHERE id='c-bad'"],
])await test(`claim: quarantine write is bound to the snapshot read (${label} changed in between): no claimed=2, no evidence, retry quarantines the new snapshot`,async()=>{
 const h=await harness('phlt');await insertReceipt(h,'c-bad',319,7,'not-json{');
 const undo=raceBeforeClaimWrite(h.db,()=>h.db.prepare(edit).run());
 try{await assert.rejects(h.claim(),/xung-dot/);}finally{undo();}
 assert.equal(await rowState(h,'c-bad'),0);assert.equal(await h.count('room_reward_quarantine'),0);
 await h.claim();assert.equal(await rowState(h,'c-bad'),2);
 const row=await h.db.prepare('SELECT claimed,zone,exp,payload FROM room_rewards WHERE id=?').bind('c-bad').first();
 assert.ok(isClaimQuarantine(await quarantineOf(h,'c-bad'),row,'c-bad'));
});
await test('claim: payload longer than the evidence window is never quarantined; truncated evidence proves nothing',async()=>{
 const h=await harness('phlt'),long='{bad'+'x'.repeat(2500);
 await insertReceipt(h,'l-long',319,7,long);await kqRow(h,'~later');
 for(let i=0;i<2;i++){await h.claim();assert.equal(await rowState(h,'l-long'),0);assert.equal(await quarantineOf(h,'l-long'),null);}
 assert.equal(await rowState(h,'~later'),1);assert.equal(await h.count('room_reward_quarantine'),0);
 const a={id:'x',zone:319,exp:7,payload:long},b={...a,payload:long.slice(0,2000)+'DIFFERENT TAIL'};
 assert.equal(claimQuarantineEvidence(a),claimQuarantineEvidence(b),'evidence collides beyond the window');
 for(const row of [a,b])assert.equal(isClaimQuarantine({reason:'payload-corrupt',payload:claimQuarantineEvidence(row)},{...row,claimed:2},'x'),false);
 const ok={...a,payload:'{bad'};assert.equal(isClaimQuarantine({reason:'payload-corrupt',payload:claimQuarantineEvidence(ok)},{...ok,claimed:2},'x'),true);
 const edge={...a,payload:'y'.repeat(2000)};assert.equal(isClaimQuarantine({reason:'payload-corrupt',payload:claimQuarantineEvidence(edge)},{...edge,claimed:2},'x'),true,'exactly the window is complete');
});
// ---- Review blockers: D1 fidelity (integers beyond 2^53 are rounded on read), bounded D1 calls, ack vs quarantine, isolation ----
// Like D1: INTEGER columns beyond 2^53 come back as a rounded JS Number; every prepare().first/all/run and every batch is one call.
function d1Like(db){
 const raw=db.raw,w={calls:0,beforeBatch:null},num=r=>r&&Object.fromEntries(Object.entries(r).map(([k,v])=>[k,typeof v==='bigint'?Number(v):v]));
 const exec=(sql,args,kind)=>{const st=raw.prepare(sql);st.setReadBigInts(true);if(kind==='run'){const r=st.run(...args);return{success:true,meta:{changes:Number(r.changes),last_row_id:Number(r.lastInsertRowid)}};}if(kind==='first')return num(st.get(...args))||null;return{success:true,results:st.all(...args).map(num)};};
 const stmt=(sql,args=[])=>({bind:(...a)=>stmt(sql,a),first:async c=>{w.calls++;const r=exec(sql,args,'first');return c&&r?r[c]:r;},all:async()=>{w.calls++;return exec(sql,args,'all');},run:async()=>{w.calls++;return exec(sql,args,'run');},_sql:sql,_args:args});
 return Object.assign(w,{prepare:sql=>stmt(sql),exec:async s=>raw.exec(s),batch:async list=>{w.calls++;if(w.beforeBatch){const f=w.beforeBatch;w.beforeBatch=null;await f();}raw.exec('BEGIN');try{const out=list.map(s=>exec(s._sql,s._args,/^\s*(SELECT|PRAGMA)\b/i.test(s._sql)?'all':'run'));raw.exec('COMMIT');return out;}catch(e){try{raw.exec('ROLLBACK');}catch{}throw e;}}});
}
async function d1Harness(){const h=await harness('phlt'),d1=d1Like(h.db);h.env.DB=d1;await roomRewardSchema(d1);return{h,d1};}
const ACCOUNT='claimed_retry';
await test('claim: integer zone/exp beyond 2^53 is quarantined exactly, without a rollback loop, and the swap is bound to the exact SQL value',async()=>{
 const {h,d1}=await d1Harness(),big=[['big-exp','319','9007199254740993'],['big-max','319','9223372036854775807'],['big-zone','9007199254740993','7']];
 for(const [id,zone,exp] of big)await insertReceipt(h,id,zone,exp,'not-json{');
 await kqRow(h,'~later');
 const exact=id=>h.db.raw.prepare('SELECT typeof(zone) tz,CAST(zone AS TEXT) z,typeof(exp) te,CAST(exp AS TEXT) e FROM room_rewards WHERE id=?').get(id);
 const before=big.map(([id])=>({...exact(id)}));
 assert.equal((await d1.prepare("SELECT exp FROM room_rewards WHERE id='big-exp'").first()).exp,9007199254740992,'fixture: D1 rounds the read');
 const r=await h.claim();assert.ok(r.output.qcKq.kn>0);
 for(const [id,zone,exp] of big){
  assert.equal(await rowState(h,id),2,id);
  assert.deepEqual(await quarantineOf(h,id),{reason:'payload-corrupt',payload:claimQuarantineEvidence({id,zone:Number(zone),exp:Number(exp),payload:'not-json{'})},id);
 }
 assert.deepEqual(big.map(([id])=>({...exact(id)})),before,'stored values are never rewritten');
 assert.equal(await rowState(h,'~later'),1);assert.equal(await h.count('room_reward_quarantine'),3);
 assert.equal(await h.claim(),null);assert.equal(await h.count('room_reward_quarantine'),3);
 const g=await d1Harness();
 await insertReceipt(g.h,'race','319','9007199254740993','not-json{');
 g.d1.beforeBatch=()=>g.h.db.raw.exec("UPDATE room_rewards SET exp=9007199254740992 WHERE id='race'");
 await assert.rejects(g.h.claim(),/xung-dot/);
 assert.equal(await rowState(g.h,'race'),0);assert.equal(await g.h.count('room_reward_quarantine'),0,'rounded-equal but different exact value: nothing is written');
 await g.h.claim();assert.equal(await rowState(g.h,'race'),2);assert.equal(await g.h.count('room_reward_quarantine'),1);
});
await test('claim: 1000 damaged receipts cost a bounded number of D1 calls; unprovable prior evidence stays pending without a rollback loop',async()=>{
 const {h,d1}=await d1Harness(),id=i=>'r'+String(i).padStart(4,'0'),payload=i=>`bad${i}{`;
 await h.db.batch(Array.from({length:1000},(_,i)=>h.db.prepare('INSERT INTO room_rewards(id,user_id,slot,character_id,zone,exp,payload) VALUES(?,?,?,?,?,?,?)').bind(id(i),h.uid,0,h.owner.characterId,319,7,payload(i))));
 const evidence=i=>claimQuarantineEvidence({id:id(i),zone:319,exp:7,payload:payload(i)});
 await insertQuarantine(h,id(0),'payload-corrupt',evidence(0));
 await insertQuarantine(h,id(1),'payload-corrupt','{"other":"evidence"}');
 await insertQuarantine(h,id(2),'payload-corrupt',evidence(2)+'\u0000junk');
 d1.calls=0;await h.claim();
 assert.ok(d1.calls<=14,`D1 calls: ${d1.calls}`);
 assert.equal((await h.db.prepare('SELECT COUNT(*) n FROM room_rewards WHERE claimed=2').first()).n,998);
 for(const i of [1,2])assert.equal(await rowState(h,id(i)),0,id(i));
 assert.equal(await rowState(h,id(0)),2);assert.equal(await h.count('room_reward_quarantine'),1000);
 assert.deepEqual(await quarantineOf(h,id(1)),{reason:'payload-corrupt',payload:'{"other":"evidence"}'});
});
const kqGrant=(h,id,kn=7)=>({id,account:ACCOUNT,kind:'qcKq',zone:319,kn,tin:[],slot:0,uid:h.uid,characterId:h.owner.characterId,metadata:{}});
const entryOf=(h,...grants)=>({env:h.env,qcCho:new Map([[ACCOUNT,{kn:grants.length*7,tin:[],_grants:grants}]])});
const pendingIds=ph=>(ph.qcCho.get(ACCOUNT)?._grants||[]).map(g=>g.id);
await test('outbox: a qcKq receipt contradicted by a quarantine row is never acknowledged, and does not stop the grant behind it',async()=>{
 const h=await harness('phlt'),a=kqGrant(h,'a-conflict'),b=kqGrant(h,'b-good'),ph=entryOf(h,a,b);
 await kqRow(h,'a-conflict');await insertQuarantine(h,'a-conflict','owner-not-found','{"x":1}');
 await assert.rejects(flushRoomRewards(ph),/room-reward-receipt-quarantine-conflict/);
 assert.deepEqual(pendingIds(ph),['a-conflict']);assert.equal(await rowState(h,'b-good'),0);
 assert.deepEqual(await quarantineOf(h,'a-conflict'),{reason:'owner-not-found',payload:'{"x":1}'});
 assert.ok((await h.claim()).output.qcKq.kn>0);assert.equal(await rowState(h,'a-conflict'),0,'the claim defers it, which is why the outbox must not drop it');assert.equal(await rowState(h,'b-good'),1);
 await assert.rejects(flushRoomRewards(ph),/room-reward-receipt-quarantine-conflict/);assert.deepEqual(pendingIds(ph),['a-conflict']);
 assert.equal(await h.count('room_rewards'),2);assert.equal(await h.count('room_reward_quarantine'),1);
});
await test('outbox: claimed receipts with no quarantine, or an exactly matching claim-isolated row, are acknowledged; quarantine-only grants are settled by their own evidence; a claim-isolated DAMAGED row never acknowledges a sound grant',async()=>{
 const h=await harness('phlt'),ok=kqGrant(h,'ok'),damaged=kqGrant(h,'z-bad'),isolated=kqGrant(h,'z-exact'),badEvidence=kqGrant(h,'z-evidence'),quarantined=kqGrant(h,'q-same'),foreign=kqGrant(h,'q-foreign');
 const exact='{"kind":"qcKq","tin":[]}';
 await kqRow(h,'ok');await insertReceipt(h,'z-bad',319,7,'{bad');await h.claim();
 assert.equal(await rowState(h,'ok'),1);assert.equal(await rowState(h,'z-bad'),2);
 for(const id of ['z-exact','z-evidence']){await insertReceipt(h,id,319,7,exact);await h.db.prepare('UPDATE room_rewards SET claimed=2 WHERE id=?').bind(id).run();}
 await insertQuarantine(h,'z-exact','receipt-value-invalid',claimQuarantineEvidence({id:'z-exact',zone:319,exp:7,payload:exact}));
 await insertQuarantine(h,'z-evidence','receipt-value-invalid','{"other":"evidence"}');
 await insertQuarantine(h,'q-same','owner-not-found',JSON.stringify({...quarantined,_sealed:true}));
 await insertQuarantine(h,'q-foreign','owner-not-found',JSON.stringify({...foreign,kn:8}));
 const before=h.db.raw.prepare('SELECT id,claimed,payload FROM room_rewards ORDER BY id').all().map(r=>({...r}));
 const ph=entryOf(h,ok,damaged,isolated,badEvidence,quarantined,foreign);
 const error=await flushRoomRewards(ph).then(()=>null,e=>e);
 assert.equal(error?.name,'RoomRewardConflict');
 assert.deepEqual(error.conflicts.map(c=>[c.id,c.message]),[['z-bad','room-reward-receipt-mismatch'],['z-evidence','room-reward-receipt-quarantine-conflict'],['q-foreign','room-reward-quarantine-conflict']]);
 assert.deepEqual(pendingIds(ph),['z-bad','z-evidence','q-foreign']);
 assert.deepEqual(h.db.raw.prepare('SELECT id,claimed,payload FROM room_rewards ORDER BY id').all().map(r=>({...r})),before,'no receipt is created, revoked or rewritten');
 assert.equal(await h.count('room_reward_quarantine'),5,'a claimed receipt is never pinned');
});
const qcDisk=()=>({rows:new Map(),async list(){return structuredClone(this.rows);},async transaction(fn){const next=structuredClone(this.rows);await fn({put:async(k,v)=>next.set(k,structuredClone(v)),delete:async k=>next.delete(k),setAlarm:async()=>{},deleteAlarm:async()=>{}});this.rows=next;}});
await test('outbox: a sound grant whose receipt was claim-isolated as damaged survives a Durable Object restart and keeps failing closed',async()=>{
 const h=await harness('phlt'),store=qcDisk(),mk=()=>({state:{storage:store},env:h.env,socks:new Set()}),a=mk(),grant=kqGrant(h,'z-bad');
 await insertReceipt(h,'z-bad',319,7,'{bad');await h.claim();assert.equal(await rowState(h,'z-bad'),2);
 await qcEvent(a,async()=>{a.qcCho.set(ACCOUNT,{kn:7,tin:[],_grants:[grant]});});
 await qcEvent(a,async()=>{},{publish:true});
 assert.deepEqual(a.qcCho.get(ACCOUNT)._grants.map(g=>g.id),['z-bad']);
 for(let restart=0;restart<2;restart++){
  const b=mk();await loadQc(b);assert.deepEqual(b.qcCho.get(ACCOUNT)._grants.map(g=>g.id),['z-bad'],'durable outbox still holds the grant after restart '+restart);
  await qcEvent(b,async()=>{},{publish:true});assert.deepEqual(b.qcCho.get(ACCOUNT)._grants.map(g=>g.id),['z-bad']);
  const error=await flushRoomRewards(b).then(()=>null,e=>e);assert.deepEqual(error?.conflicts.map(c=>[c.id,c.message]),[['z-bad','room-reward-receipt-mismatch']]);
 }
 assert.deepEqual({...h.db.raw.prepare("SELECT claimed,payload FROM room_rewards WHERE id='z-bad'").get()},{claimed:2,payload:'{bad'});assert.equal(await h.count('room_rewards'),1);assert.equal(await h.count('room_reward_quarantine'),1);
});
await test('outbox: a contradicted receipt is isolated as claimed=2 so a rolled-back worker (claim = "claimed=0 only", no quarantine check) cannot pay it; a pin left half-applied is completed on retry',async()=>{
 const h=await harness('phlt'),g=kqGrant(h,'p-lie'),half=kqGrant(h,'p-half'),ph=entryOf(h,g,half);
 await insertReceipt(h,'p-lie',319,500,'{"kind":"qcKq","tin":[]}');await insertReceipt(h,'p-half',319,500,'{"kind":"qcKq","tin":[]}');
 await insertQuarantine(h,'p-half','receipt-mismatch',JSON.stringify({...half,_sealed:true}));
 await assert.rejects(flushRoomRewards(ph),/room-reward-receipt-mismatch/);
 assert.deepEqual(pendingIds(ph),['p-lie','p-half']);
 for(const id of ['p-lie','p-half'])assert.equal(await rowState(h,id),2,id);
 const legacyClaimReads=h.db.raw.prepare('SELECT id FROM room_rewards WHERE user_id=? AND slot=0 AND character_id=? AND claimed = 0').all(h.uid,h.owner.characterId);
 assert.deepEqual(legacyClaimReads,[],'the pre-quarantine claim query selects neither row');
 assert.equal(await h.claim(),null);assert.equal(await h.count('room_reward_quarantine'),2);
 await assert.rejects(flushRoomRewards(ph),/room-reward-receipt-mismatch/);assert.deepEqual(pendingIds(ph),['p-lie','p-half'],'still never acknowledged');
});
await test('outbox: a quarantine racing in right after the receipt insert is NOT acknowledged',async()=>{
 const h=await harness('phlt'),g=kqGrant(h,'e-race'),ph=entryOf(h,g);
 await h.db.exec("CREATE TRIGGER race_q AFTER INSERT ON room_rewards WHEN NEW.id='e-race' BEGIN INSERT INTO room_reward_quarantine(id,reason,payload) VALUES('e-race','owner-not-found','{\"x\":1}'); END");
 await assert.rejects(flushRoomRewards(ph),/room-reward-publication-not-confirmed/);
 assert.deepEqual(pendingIds(ph),['e-race']);
});
for(const [label,sql]of [['character','UPDATE room_rewards SET character_id=character_id+1 WHERE id=NEW.id'],['zone','UPDATE room_rewards SET zone=zone+1 WHERE id=NEW.id'],['payload',"UPDATE room_rewards SET payload=json_set(payload,'$.tin',json('[1]')) WHERE id=NEW.id"]])
await test('outbox: a receipt rewritten by an insert trigger ('+label+') is refused on publication and on retry, never acknowledged',async()=>{
 const h=await harness('phlt'),g=kqGrant(h,'t-'+label),ph=entryOf(h,g);
 await h.db.exec("CREATE TRIGGER rewrite_row AFTER INSERT ON room_rewards WHEN NEW.id='t-"+label+"' BEGIN "+sql+"; END");
 await assert.rejects(flushRoomRewards(ph),/room-reward-publication-not-confirmed/);assert.deepEqual(pendingIds(ph),['t-'+label]);
 await h.db.exec('DROP TRIGGER rewrite_row');
 await assert.rejects(flushRoomRewards(ph),/room-reward-receipt-mismatch/);assert.deepEqual(pendingIds(ph),['t-'+label]);
 assert.equal(await rowState(h,'t-'+label),2,'the contradicted row is isolated as claimed=2');
});
await test('outbox: an identity-less retry resolves the current owner and refuses a receipt of another character',async()=>{
 const h=await harness('phlt'),g=kqGrant(h,'m-noident'),ph=entryOf(h,g);await kqRow(h,'m-noident');
 delete g.characterId;delete g.uid;await flushRoomRewards(ph);assert.deepEqual(pendingIds(ph),[]);
 const o=kqGrant(h,'m-other'),po=entryOf(h,o);await kqRow(h,'m-other');await h.db.prepare('UPDATE room_rewards SET character_id=character_id+1 WHERE id=?').bind('m-other').run();
 delete o.characterId;delete o.uid;await assert.rejects(flushRoomRewards(po),/receipt-mismatch/);assert.deepEqual(pendingIds(po),['m-other']);
});
await test('outbox: an existing receipt with a valid realm claim annotation is still acknowledged on retry',async()=>{
 const h=await harness('phlt'),g=kqGrant(h,'a-annot'),ph=entryOf(h,g);
 await h.db.prepare('INSERT INTO room_rewards(id,user_id,slot,character_id,zone,exp,payload,claimed) VALUES(?,?,?,?,?,?,?,1)').bind('a-annot',h.uid,0,h.owner.characterId,319,7,'{"kind":"qcKq","tin":[],"baseExp":7,"awardedExp":7,"policyVersion":1}').run();
 await flushRoomRewards(ph);assert.deepEqual(pendingIds(ph),[]);assert.equal(await rowState(h,'a-annot'),1);
});
await test('outbox: a fresh qcKq publishes and is acknowledged once; replay is idempotent',async()=>{
 const h=await harness('phlt'),g=kqGrant(h,'f-new'),ph=entryOf(h,g);
 await flushRoomRewards(ph);assert.deepEqual(pendingIds(ph),[]);assert.equal(await h.count('room_rewards'),1);
 ph.qcCho.set(ACCOUNT,{kn:7,tin:[],_grants:[g]});await flushRoomRewards(ph);assert.deepEqual(pendingIds(ph),[]);assert.equal(await h.count('room_rewards'),1);assert.equal(await h.count('room_reward_quarantine'),0);
});
await test('qcLoot outbox: conflicting or malformed IDs are isolated, every sound grant and the other sources still publish',async()=>{
 const q=await qcFresh(),owner={uid:q.uid,o:0,characterId:q.owner.characterId,lvl:40,luck:10},mk=()=>newQcLootGrant(ACCOUNT,owner,145,metadata);
 const good1=mk(),bad=mk(),good2=mk(),foreign=mk(),wrongKey=mk(),kq=kqGrant(q,'z-kq');
 await insertReceipt(q,bad.id,145,0,'{"different":1}');await insertQuarantine(q,foreign.id,'owner-not-found','{"x":1}');
 const ph={env:q.env,qcDrops:new Map([[good1.id,good1],[bad.id,bad],[foreign.id,foreign],['not-the-grant-id',wrongKey],[good2.id,good2]]),qcCho:new Map([[ACCOUNT,{kn:7,tin:[],_grants:[kq]}]])};
 const snapshot=async()=>({rows:await q.db.prepare('SELECT id,claimed,payload FROM room_rewards ORDER BY id').all(),q:await q.db.prepare('SELECT id,reason,payload FROM room_reward_quarantine ORDER BY id').all()});
 let error;try{await flushRoomRewards(ph);}catch(e){error=e;}
 assert.match(error?.message||'',/qc-loot-|invalid-qc-loot-outbox/);
 assert.deepEqual(error.failures.map(f=>f.id).sort(),[bad.id,foreign.id,'not-the-grant-id'].sort());
 assert.deepEqual([...ph.qcDrops.keys()].sort(),[bad.id,foreign.id,'not-the-grant-id'].sort());
 for(const g of [good1,good2])assert.equal(await rowState(q,g.id),0,'sound grant published');
 assert.equal(await rowState(q,'z-kq'),0,'the other source was published');assert.deepEqual(pendingIds(ph),[]);
 assert.equal((await q.db.prepare('SELECT payload FROM room_rewards WHERE id=?').bind(bad.id).first()).payload,'{"different":1}','conflicting evidence kept');
 assert.equal((await quarantineOf(q,foreign.id)).payload,'{"x":1}');
 const first=await snapshot();
 await assert.rejects(flushRoomRewards(ph),/qc-loot-|invalid-qc-loot-outbox/);assert.deepEqual(await snapshot(),first,'replay is idempotent');
 assert.equal(ph.qcDrops.size,3);
});
// ---- Review regressions: the pulse is never blocked by a conflict, quarantine identity is whole, NUL reads prove nothing ----
await test('outbox: a conflicting grant is kept durably, the sound grant is published and persisted, and the publishing caller is not blocked',async()=>{
 const h=await harness('phlt'),store=qcDisk(),mk=()=>({state:{storage:store},env:h.env,socks:new Set()}),a=mk(),good=kqGrant(h,'b-good'),bad=kqGrant(h,'a-conflict');
 await qcEvent(a,async()=>{a.qcCho.set(ACCOUNT,{kn:14,tin:[],_grants:[bad,good]});});
 await kqRow(h,'a-conflict');await insertQuarantine(h,'a-conflict','owner-not-found','{"x":1}');
 await qcEvent(a,async()=>{},{publish:true});
 assert.equal(await rowState(h,'b-good'),0,'sound grant published');assert.equal(await rowState(h,'a-conflict'),0);
 const b=mk();await loadQc(b);assert.deepEqual(b.qcCho.get(ACCOUNT)._grants.map(g=>g.id),['a-conflict'],'durable outbox keeps only the wrong grant');
 await qcEvent(b,async()=>{},{publish:true});await loadQc(mk());
 assert.deepEqual(a.qcCho.get(ACCOUNT)._grants.map(g=>g.id),['a-conflict']);assert.equal(await h.count('room_rewards'),2);assert.equal(await h.count('room_reward_quarantine'),1);
});
await test('outbox: a failing conflict-ledger write never breaks qcEvent publish/save: the sound grant is published and persisted, the conflict stays in the outbox, the next publish records it',async()=>{
 const h=await harness('phlt'),store=qcDisk(),mk=()=>({state:{storage:store},env:h.env,socks:new Set()}),a=mk(),good=kqGrant(h,'b-good'),bad=kqGrant(h,'a-conflict');
 await qcEvent(a,async()=>{a.qcCho.set(ACCOUNT,{kn:14,tin:[],_grants:[bad,good]});});
 await kqRow(h,'a-conflict');await insertQuarantine(h,'a-conflict','owner-not-found','{"x":1}');
 h.db.raw.exec("CREATE TRIGGER ledger_fail BEFORE INSERT ON room_reward_conflicts BEGIN SELECT RAISE(ABORT,'ledger unavailable'); END");
 const errors=[],real=console.error;console.error=(...x)=>errors.push(x.join(' '));
 try{await qcEvent(a,async()=>{},{publish:true});}finally{console.error=real;}   // không throw: lỗi sổ không thoát khỏi đường publish/save
 assert.equal(await rowState(h,'b-good'),0,'sound grant published');
 assert.ok(errors.some(l=>l.startsWith('room-reward-ledger-error')&&l.includes('a-conflict')),'the ledger failure is logged by id');assert.ok(!errors.some(l=>l.startsWith('room-reward-ledger-error')&&/"tin"/.test(l)),'never the full grant');
 assert.equal(await h.count('room_reward_conflicts'),0);
 const b=mk();await loadQc(b);assert.deepEqual(b.qcCho.get(ACCOUNT)._grants.map(g=>g.id),['a-conflict'],'the save ran: the durable outbox keeps only the conflict grant');
 h.db.raw.exec('DROP TRIGGER ledger_fail');
 await qcEvent(a,async()=>{},{publish:true});assert.equal(await h.count('room_reward_conflicts'),1,'the next publish records it');assert.deepEqual(a.qcCho.get(ACCOUNT)._grants.map(g=>g.id),['a-conflict']);
});
await test('outbox: quarantine evidence is the WHOLE grant; any other identity, or a read cut at a NUL, is never acknowledged',async()=>{
 const h=await harness('phlt'),owner=h.owner.characterId,objective={week:'2026-11-16',kills:3};
 const cases=[['same-reordered',{},g=>({tin:g.tin,metadata:g.metadata,uid:g.uid,characterId:g.characterId,slot:g.slot,zone:g.zone,kn:g.kn,kind:g.kind,account:g.account,id:g.id,_sealed:true}),true],
  ['uid',{},g=>({...g,uid:g.uid+1}),false],['characterId',{},g=>({...g,characterId:owner+1}),false],['characterId-null',{},g=>({...g,characterId:null}),false],
  ['objective-added',{},g=>({...g,objective}),false],['objective-dropped',{objective},g=>{const {objective:_,...rest}=g;return rest;},false],['objective-other',{objective},g=>({...g,objective:{...objective,kills:4}}),false],
  ['metadata',{},g=>({...g,metadata:{x:1}}),false],['tin',{},g=>({...g,tin:['x']}),false],['extra-key',{},g=>({...g,extra:1}),false],['kind',{},g=>({...g,kind:'mcvKq'}),false],
  ['reason',{},g=>g,false,'payload-corrupt'],['nul',{},g=>g,false,'owner-not-found','\u0000junk']];
 const grants=cases.map(([label,patch],i)=>({...kqGrant(h,'c'+String(i).padStart(2,'0')),...patch,_sealed:true}));
 for(let i=0;i<cases.length;i++){const [,,evidence,,reason='owner-not-found',tail='']=cases[i];await insertQuarantine(h,grants[i].id,reason,JSON.stringify(evidence(grants[i]))+tail);}
 const ph=entryOf(h,...grants);
 await assert.rejects(flushRoomRewards(ph),/room-reward-quarantine-conflict/);
 assert.deepEqual(pendingIds(ph),cases.filter(c=>!c[3]).map(c=>grants[cases.indexOf(c)].id),'only the identical evidence settles');
 assert.equal(await h.count('room_rewards'),0,'no receipt is created beside an existing quarantine');
});
await test('private: evidence or receipt whose read is cut at an embedded NUL is NOT acknowledged',async()=>{
 const kept=h=>{assert.ok(h.storage.rows.has('pve:v2:death:'+h.grant.id));assert.equal(settled(h),null);};
 const a=await harness('phlt');await insertQuarantine(a,a.grant.id,'owner-not-found',JSON.stringify(a.grant)+'\u0000junk');
 await assert.rejects(a.farm.publish(a.db),/private-quarantine-mismatch/);kept(a);
 const b=await pendingPublished('phlt');await b.db.prepare('UPDATE room_rewards SET payload=? WHERE id=?').bind(privateDeathPayload(b.grant)+'\u0000junk',b.grant.id).run();
 await assert.rejects(b.farm.publish(b.db),/private-receipt-mismatch/);kept(b);
 const c=await pendingPublished('phlt');await quarantineAsClaim(c);await c.db.prepare('UPDATE room_reward_quarantine SET payload=? WHERE id=?').bind((await quarantineOf(c,c.grant.id)).payload+'\u0000junk',c.grant.id).run();
 await assert.rejects(c.farm.publish(c.db),/private-receipt-mismatch/);kept(c);
 const d=await harness('phlt'),undo=raceAfterWrite(d.db,()=>insertQuarantine(d,d.grant.id,'owner-not-found',JSON.stringify(d.grant)+'\u0000junk'));
 try{await assert.rejects(d.farm.publish(d.db),/private-/);}finally{undo();}kept(d);
});
await test('qcLoot: evidence or receipt whose read is cut at an embedded NUL is NOT acknowledged',async()=>{
 const a=await qcFresh();await insertQuarantine(a,a.g.id,'owner-not-found',JSON.stringify(a.g)+'\u0000junk');
 await assert.rejects(flushQcLoot(a.ph),/qc-loot-quarantine-mismatch/);assert.equal(a.ph.qcDrops.size,1);
 const b=await qcFresh();await insertReceipt(b,b.g.id,b.g.zone,0,JSON.stringify({...b.g.metadata,kind:b.g.kind,tin:b.g.tin})+'\u0000junk');
 await assert.rejects(flushQcLoot(b.ph),/qc-loot-receipt-mismatch/);assert.equal(b.ph.qcDrops.size,1);
 const c=await qcFresh();await insertReceipt(c,c.g.id,c.g.zone,0,'{bad');await c.db.prepare('UPDATE room_rewards SET claimed=2 WHERE id=?').bind(c.g.id).run();
 await insertQuarantine(c,c.g.id,'payload-corrupt',claimQuarantineEvidence({id:c.g.id,zone:c.g.zone,exp:0,payload:'{bad'})+'\u0000junk');
 await assert.rejects(flushQcLoot(c.ph),/qc-loot-receipt-mismatch/);assert.equal(c.ph.qcDrops.size,1);
});
// Phép đo là SỐ STATEMENT (c.n), mỗi statement của một batch tính một query: cận trên BẢO THỦ của quota "1000 query/invocation" (tài liệu D1,
// Batch limits, tính mỗi `db.batch()` là MỘT query). c.batches/c.direct đếm riêng số lần gọi db.batch và prepare().run/first/all.
const countQueries=db=>{
 const c={n:0,batches:0,direct:0},prepare=db.prepare,batch=db.batch,wrap=s=>({...s,bind:(...a)=>wrap(s.bind(...a)),first:(...a)=>{c.n++;c.direct++;return s.first(...a);},all:(...a)=>{c.n++;c.direct++;return s.all(...a);},run:(...a)=>{c.n++;c.direct++;return s.run(...a);}});
 db.prepare=sql=>wrap(prepare.call(db,sql));db.batch=async list=>{c.n+=list.length;c.batches++;return batch.call(db,list);};return c;
};
await test('publishers: D1 statements per grant are bounded (4 per grant), 150 qcLoot grants stay below 1000 statements (conservative upper bound)',async()=>{
 const q=await qcFresh(),owner={uid:q.uid,o:0,characterId:q.owner.characterId,lvl:40,luck:10},grants=Array.from({length:150},()=>newQcLootGrant(ACCOUNT,owner,145,metadata));
 const ph={env:q.env,qcDrops:new Map(grants.map(g=>[g.id,g]))},c=countQueries(q.db);
 await flushQcLoot(ph);
 assert.equal(ph.qcDrops.size,0);assert.equal(await q.count('room_rewards'),150);assert.ok(c.n<=4*150+4,`D1 queries: ${c.n}`);
});
await test('publishers: D1 statements per grant are bounded (4 per grant), a full private outbox stays far below 1000 statements (conservative upper bound)',async()=>{
 const h=await harness('phlt'),grants=Array.from({length:56},()=>{const g=structuredClone(h.grant);g.id=crypto.randomUUID();g.victim.id=crypto.randomUUID();return g;});
 const c=countQueries(h.db);
 const settlements=await publishPrivateDeaths(h.db,grants);
 assert.equal(settlements.length,56);assert.ok(settlements.every(s=>s.status==='published'));assert.equal(await h.count('room_rewards'),56);assert.ok(c.n<=4*56+8,`D1 queries: ${c.n}`);
});
// ---- T09-B4: a whole EXP outbox is published in bounded batches (the measurement is the SQL the driver really received) ----
const PRODUCER='combat:'+'a'.repeat(64),gid=i=>'g'+String(i).padStart(4,'0');
function bulkOutbox(h,n,{position=true,start=0}={}){
 const ph={env:h.env,qcCho:new Map(),mcvCho:new Map(),qcReceiptState:{producer:PRODUCER,sequence:start+n}},grants=[];
 for(let i=0;i<n;i++){
  const entry=Math.floor(i/8),map=entry%2?'mcvCho':'qcCho',key='k'+entry;
  const g={...kqGrant(h,gid(start+i)),kind:entry%2?'mcvKq':'qcKq',...(position?{producer:PRODUCER,sequence:start+i+1}:{})};
  if(!ph[map].has(key))ph[map].set(key,{kn:0,tin:[],_grants:[]});
  const e=ph[map].get(key);e.kn+=g.kn;e._grants.push(g);grants.push(g);
 }
 return {ph,grants};
}
const outbox=ph=>['qcCho','mcvCho'].flatMap(m=>[...ph[m].values()].flatMap(e=>e._grants.map(g=>g.id)));
const receiptRows=h=>h.db.raw.prepare('SELECT id,user_id,slot,character_id,zone,exp,payload,claimed FROM room_rewards ORDER BY id').all();
const positionRows=h=>h.db.raw.prepare('SELECT receipt_id,producer,sequence FROM room_reward_positions ORDER BY receipt_id').all();
for(const position of [true,false])
await test('publishers: 150 EXP grants ('+(position?'positioned':'legacy, no position')+') publish in at most 4 D1 queries per grant, with every invariant intact',async()=>{
 const h=await harness('phlt'),{ph,grants}=bulkOutbox(h,150,{position}),c=countQueries(h.db);
 await flushRoomRewards(ph);
 console.log('  D1 queries for 150 EXP grants (position='+position+'): '+c.n);
 assert.ok(c.n<=4*150+16,`D1 queries: ${c.n}`);
 assert.deepEqual(outbox(ph),[],'acknowledged only after the verified read');
 const rows=receiptRows(h);assert.equal(rows.length,150);
 for(const [i,g] of grants.entries()){
  assert.deepEqual({...rows.find(r=>r.id===g.id)},{id:g.id,user_id:h.uid,slot:0,character_id:h.owner.characterId,zone:319,exp:7,payload:JSON.stringify({kind:g.kind,tin:[]}),claimed:0},g.id);
  if(position)assert.deepEqual({...positionRows(h).find(p=>p.receipt_id===g.id)},{receipt_id:g.id,producer:PRODUCER,sequence:i+1});
 }
 assert.equal(positionRows(h).length,position?150:0);assert.equal(await h.count('room_reward_quarantine'),0);
});
const batchHook=(db,hook)=>{const original=db.batch;db.batch=async commands=>hook(commands,original);return()=>{db.batch=original;};};
const insertPosition=(h,id,producer,sequence)=>h.db.prepare('INSERT INTO room_reward_positions(receipt_id,producer,sequence,published_at) VALUES(?,?,?,1)').bind(id,producer,sequence).run();
await test('publishers: a lost verifying read after the batched write acknowledges nothing; the retry acknowledges every grant without writing again',async()=>{
 const h=await harness('phlt'),{ph}=bulkOutbox(h,20);let verifies=0;
 const undo=batchHook(h.db,(commands,run)=>{if(commands[0]._sql.includes('AS retired')&&++verifies===2)throw Error('lost verify');return run(commands);});
 try{await assert.rejects(flushRoomRewards(ph),/lost verify/);}finally{undo();}
 assert.equal(outbox(ph).length,20,'nothing is acknowledged before its verified read');assert.equal(receiptRows(h).length,20);assert.equal(positionRows(h).length,20);
 const writes=[],undo2=batchHook(h.db,(commands,run)=>{writes.push(...commands.filter(c=>/^\s*INSERT/i.test(c._sql)));return run(commands);});
 try{await flushRoomRewards(ph);}finally{undo2();}
 assert.deepEqual(outbox(ph),[]);assert.equal(writes.length,0,'every receipt already exists: the retry only reads');assert.equal(receiptRows(h).length,20);assert.equal(positionRows(h).length,20);
});
await test('publishers: a failing grant stops the writes where it fails; every grant before it (across chunks) is published, verified and acknowledged',async()=>{
 const h=await harness('phlt'),{ph,grants}=bulkOutbox(h,100),poison=grants[70].id;
 ph.qcCho=new Map([...ph.qcCho,...ph.mcvCho].sort((a,b)=>Number(a[0].slice(1))-Number(b[0].slice(1))));ph.mcvCho=new Map();
 await h.db.exec("CREATE TRIGGER poison BEFORE INSERT ON room_rewards WHEN NEW.id='"+poison+"' BEGIN SELECT RAISE(ABORT,'poisoned grant'); END");
 await assert.rejects(flushRoomRewards(ph),/poisoned grant/);
 assert.deepEqual(outbox(ph),grants.slice(70).map(g=>g.id),'the prefix is acknowledged, the failing grant and the rest are kept');
 assert.deepEqual(receiptRows(h).map(r=>r.id),grants.slice(0,70).map(g=>g.id));assert.deepEqual(positionRows(h).map(p=>p.receipt_id),grants.slice(0,70).map(g=>g.id),'a position never exists without its receipt, nor a receipt without its position');
 await h.db.exec('DROP TRIGGER poison');await flushRoomRewards(ph);
 assert.deepEqual(outbox(ph),[]);assert.equal(receiptRows(h).length,100);assert.equal(positionRows(h).length,100);
});
await test('publishers: one flush decides every outcome per grant; a claimed receipt is never revoked, removed or pinned and its conflict does not stop the others',async()=>{
 const h=await harness('phlt');
 await h.db.prepare('INSERT INTO room_reward_checkpoints(producer,sequence,updated_at) VALUES(?,?,1)').bind(PRODUCER,1).run();
 const at=(id,sequence,over={})=>({...kqGrant(h,id),producer:PRODUCER,sequence,...over});
 const grants=[
  at('a-retired',1),at('b-fresh',2),at('c-exact',3),at('d-legacy',4),at('e-lie-unclaimed',5),at('f-lie-claimed',6),at('g-pos-unclaimed',7),at('h-pos-claimed',8),
  at('i-ghost',9,{account:'ghost',uid:undefined,characterId:undefined}),at('j-fresh',10)
 ];
 const sound=(id,exp=7)=>insertReceipt(h,id,319,exp,'{"kind":"qcKq","tin":[]}');
 await sound('c-exact');await insertPosition(h,'c-exact',PRODUCER,3);
 await sound('d-legacy');
 await sound('e-lie-unclaimed',99);await insertPosition(h,'e-lie-unclaimed',PRODUCER,5);
 await sound('f-lie-claimed',99);await h.db.prepare('UPDATE room_rewards SET claimed=1 WHERE id=?').bind('f-lie-claimed').run();await insertPosition(h,'f-lie-claimed',PRODUCER,6);
 await sound('g-pos-unclaimed');await insertPosition(h,'g-pos-unclaimed',PRODUCER,70);
 await sound('h-pos-claimed');await h.db.prepare('UPDATE room_rewards SET claimed=1 WHERE id=?').bind('h-pos-claimed').run();await insertPosition(h,'h-pos-claimed',PRODUCER,80);
 const ph={env:h.env,qcCho:new Map([[ACCOUNT,{kn:70,tin:[],_grants:grants}]]),qcReceiptState:{producer:PRODUCER,sequence:10}};
 const claimedBefore=h.db.raw.prepare("SELECT id,user_id,slot,character_id,zone,exp,payload,claimed FROM room_rewards WHERE id IN ('f-lie-claimed','h-pos-claimed') ORDER BY id").all().map(r=>({...r}));
 const expected=[['e-lie-unclaimed','room-reward-receipt-mismatch'],['f-lie-claimed','room-reward-receipt-mismatch'],['g-pos-unclaimed','room-reward-receipt-position'],['h-pos-claimed','room-reward-receipt-position']];
 for(let pass=0;pass<2;pass++){
  const error=await flushRoomRewards(ph).then(()=>null,e=>e);
  assert.equal(error?.name,'RoomRewardConflict','a contradiction is a conflict, never a throw that stops the flush');
  assert.deepEqual(error.conflicts.map(c=>[c.id,c.message]),expected);
  assert.deepEqual(pendingIds(ph),expected.map(e=>e[0]),'only the contradicted grants stay in the outbox');
 }
 assert.deepEqual(h.db.raw.prepare('SELECT id,claimed FROM room_rewards ORDER BY id').all().map(r=>[r.id,r.claimed]),[['b-fresh',0],['c-exact',0],['d-legacy',0],['e-lie-unclaimed',2],['f-lie-claimed',1],['g-pos-unclaimed',0],['h-pos-claimed',1],['j-fresh',0]],'a-retired leaves no receipt, i-ghost none either; the unclaimed contradiction is isolated as claimed=2');
 assert.deepEqual(h.db.raw.prepare("SELECT id,user_id,slot,character_id,zone,exp,payload,claimed FROM room_rewards WHERE id IN ('f-lie-claimed','h-pos-claimed') ORDER BY id").all().map(r=>({...r})),claimedBefore,'a claimed receipt is untouched');
 assert.deepEqual(h.db.raw.prepare('SELECT id,reason FROM room_reward_quarantine ORDER BY id').all().map(r=>({...r})),[{id:'e-lie-unclaimed',reason:'receipt-mismatch'},{id:'i-ghost',reason:'owner-not-found'}],'only the unclaimed contradiction is pinned; the ghost owner is isolated');
 assert.deepEqual(positionRows(h).filter(p=>['b-fresh','j-fresh'].includes(p.receipt_id)).map(p=>({...p})),[{receipt_id:'b-fresh',producer:PRODUCER,sequence:2},{receipt_id:'j-fresh',producer:PRODUCER,sequence:10}]);
});
await test('publishers: a receipt rewritten by a trigger in one grant of a batch is refused and pinned while its siblings are acknowledged',async()=>{
 const h=await harness('phlt'),{ph,grants}=bulkOutbox(h,20),bad=grants[9].id;
 await h.db.exec("CREATE TRIGGER rewrite_one AFTER INSERT ON room_rewards WHEN NEW.id='"+bad+"' BEGIN UPDATE room_rewards SET exp=exp+1 WHERE id=NEW.id; END");
 const error=await flushRoomRewards(ph).then(()=>null,e=>e);
 assert.deepEqual(error.conflicts.map(c=>[c.id,c.message]),[[bad,'room-reward-publication-not-confirmed']]);
 assert.deepEqual(outbox(ph),[bad]);assert.equal(receiptRows(h).length,20);
 assert.deepEqual(h.db.raw.prepare('SELECT id,reason FROM room_reward_quarantine').all().map(r=>({...r})),[{id:bad,reason:'receipt-mismatch'}]);
});
await test('publishers: a checkpoint conflict still publishes and acknowledges the grants decided before it, then raises',async()=>{
 const h=await harness('phlt'),first=kqGrant(h,'a-before'),second={...kqGrant(h,'b-after'),producer:PRODUCER,sequence:1};
 await h.db.prepare('INSERT INTO room_reward_checkpoints(producer,sequence,updated_at) VALUES(?,?,1)').bind(PRODUCER,5).run();
 const ph={env:h.env,qcCho:new Map([[ACCOUNT,{kn:14,tin:[],_grants:[first,second]}]]),qcStored:new Map([['qc:receiptState:source',JSON.stringify({value:{producer:PRODUCER,sequence:1}})]])};
 await assert.rejects(flushRoomRewards(ph),error=>error.name==='ReceiptCheckpointConflict'||/checkpoint-ahead/.test(error.message));
 assert.deepEqual(pendingIds(ph),['b-after']);assert.deepEqual(receiptRows(h).map(r=>r.id),['a-before']);
});
console.log(`${passed} claimed-receipt outbox retry checks passed`);
}
console.log(`${passed} room reward corrupt-payload checks passed; ${failed} failed`);process.exit(failed?1:0);
