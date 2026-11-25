import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeDB} from './d1shim.mjs';
import worker from '../src/index.js';
import {taoHeroMoi} from '../src/hero-moi.js';
import {envNT} from '../src/nguyentu.js';
import {flushRoomRewards,claimRoomRewards,roomRewardSchema} from '../src/room-rewards.js';
import {flushQcLoot} from '../src/qc-loot-receipts.js';
import {claimQuarantineEvidence} from '../src/receipt-claim-state.js';
import {makeQcLoot,readQcLoot,newQcLootGrant,QC_LOOT} from '../src/qc-loot.js';
import {QUAI_CHUNG as QC} from '../src/phong/quai-chung.js';
import {qcEvent,qcAlarm} from '../src/phong/qc-storage.js';
import SOURCE from '../src/drops-source.json';
let metadata;
for(let i=0;i<20000;i++){const m=makeQcLoot({tpl:3,lvl:32,se:1,x:400,y:500},145,10,Math.imul(i,2654435761)>>>0);if(readQcLoot(m).items.some(it=>it.pcNative)){metadata=m;break;}}
assert.ok(metadata);
async function harness(){
 const db=makeDB(fileURLToPath(new URL('../schema.sql',import.meta.url))),env={REALM_COMPAT:'1',DB:db,SESSION_KEY:'k',SESSION_TTL:'604800',TEST_MODE:'1',ASSETS:{fetch:async()=>new Response('',{status:404})},PHONG:{idFromName:n=>n,get:()=>({fetch:async()=>new Response(JSON.stringify({ai:[],tin:[],tinId:0,online:1,qcKq:{kn:999999,tin:['untrusted']}}))})}};let cookie='';
 async function call(path,body){const r=await worker.fetch(new Request('https://test/api/'+path,{method:'POST',headers:{'content-type':'application/json',Cookie:cookie},body:JSON.stringify(body)}),env);if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];return{status:r.status,j:await r.json()};}
 await call('dang-ky',{ten:'qcloot_test',mk:'secret123'});
 await call('nv/0',{hero:{...taoHeroMoi(0,{name:'KiemThu',series:3,sex:'m'}).hero,skills:{},bag:[],gold:100,lvl:40,viTri:{z:145,x:400,y:500},srv:{vt:{z:145,x:400,y:500,t:Date.now()}}}});
 const uid=(await db.prepare('SELECT id FROM users WHERE ten=?').bind('qcloot_test').first()).id,row=await db.prepare('SELECT id,data FROM characters WHERE user_id=? AND slot=0').bind(uid).first(),owner={uid,o:0,characterId:row.id,lvl:40,luck:10};
 const read=async()=>JSON.parse((await db.prepare('SELECT data FROM characters WHERE user_id=? AND slot=0').bind(uid).first()).data),save=h=>db.prepare('UPDATE characters SET data=? WHERE user_id=? AND slot=0').bind(JSON.stringify(h),uid).run();
 await roomRewardSchema(db);return{db,env,uid,owner,read,save,call,claim:()=>claimRoomRewards(envNT(env),uid,0)};
}
const h=await harness(),g=newQcLootGrant('qcloot_test',h.owner,145,metadata),ph={env:h.env,qcDrops:new Map([[g.id,g]])};
await flushRoomRewards(ph);assert.equal(ph.qcDrops.size,0);
ph.qcDrops.set(g.id,g);await flushRoomRewards(ph);assert.equal(ph.qcDrops.size,0);assert.equal((await h.db.prepare('SELECT COUNT(*) n FROM room_rewards').first()).n,1);
ph.qcDrops.set(g.id,{...g,metadata:{...metadata,x:401}});await assert.rejects(flushRoomRewards(ph),/receipt-mismatch/);assert.equal(ph.qcDrops.size,1);ph.qcDrops.clear();
// The publisher cannot tell which side is right, so the receipt is pinned and the claim must not grant it until reconciled.
assert.equal((await h.db.prepare('SELECT reason FROM room_reward_quarantine WHERE id=?').bind(g.id).first()).reason,'receipt-mismatch');
assert.equal((await h.claim())?.ground?.length||0,0);assert.equal((await h.db.prepare('SELECT claimed FROM room_rewards WHERE id=?').bind(g.id).first()).claimed,2,'pinned as claim-isolated');
await h.db.batch([h.db.prepare('DELETE FROM room_reward_quarantine WHERE id=?').bind(g.id),h.db.prepare('UPDATE room_rewards SET claimed=0 WHERE id=?').bind(g.id)]);
const before=await h.read();
await h.db.prepare("CREATE TRIGGER qc_claim_abort BEFORE UPDATE OF claimed ON room_rewards BEGIN SELECT RAISE(ABORT,'test-qc-claim-failed'); END").run();
await assert.rejects(h.claim(),/test-qc-claim-failed/);assert.deepEqual(await h.read(),before);assert.equal((await h.db.prepare('SELECT COUNT(*) n FROM ground_items').first()).n,0);
await h.db.prepare('DROP TRIGGER qc_claim_abort').run();
const claimed=await h.claim();assert.ok(claimed.ground.length);assert.equal(claimed.hero.bag.length,0,'items are ground loot, not automatic inventory');assert.equal(claimed.ground[0].g,`qc:${g.id}:0`);assert.equal(claimed.ground[0].s,1);assert.equal(claimed.hero.gold,100+readQcLoot(metadata).money);assert.equal(await h.claim(),null);
// Wrong character and known-ID replay may not steal/duplicate personal loot.
await h.call('nv/1',{hero:{...taoHeroMoi(1,{name:'OtherSlot',series:3,sex:'m'}).hero,skills:{},viTri:{z:145,x:400,y:500}}});
const gid=claimed.ground[0].g,pulse=o=>({o,s:{z:145,x:400,y:500},hp:100,mp:100,nhat:[gid],bai:145});
assert.equal((await h.call('nhip',pulse(1))).status,200);
assert.ok(await h.db.prepare('SELECT id FROM ground_items WHERE id=?').bind(gid).first());
const full=await h.read();full.bag=Array.from({length:60},(_,i)=>({u:1000+i,k:'potion:1',n:99,x:i%6,y:Math.floor(i/6)}));await h.save(full);
const denied=await h.call('nhip',pulse(0));assert.equal(denied.status,200);assert.ok(denied.j.nhat.day.includes(gid));assert.ok((await h.read()).dat.some(it=>it.g===gid));
const free=await h.read();free.bag=[];await h.save(free);
const picked=await h.call('nhip',pulse(0));assert.equal(picked.status,200);assert.ok(picked.j.nhat.mat.includes(gid));assert.equal((await h.read()).bag.length,1);assert.equal((await h.read()).bag[0].groundOwner,undefined);assert.equal(await h.db.prepare('SELECT id FROM ground_items WHERE id=?').bind(gid).first(),null);
await h.call('nhip',pulse(0));assert.equal((await h.read()).bag.length,1,'known ground ID cannot credit a second copy');

// Reserve a separate row before drawing. A blocked lethal attempt never rolls.
const sock={...h.owner,ten:'KiemThu',tk:'qcloot_test',zone:145,lootLuck:10,lootVersion:3},victim={tpl:3,lvl:32,se:1,x:400,y:500,dmg:new Map([['qcloot_test',900],['other',100]]),rewardOwners:new Map([['qcloot_test',h.owner],['other',{uid:2,o:0,characterId:2,lvl:40,luck:0}]])};
const blocked={env:{},socks:new Set([sock]),qcDrops:new Map(Array.from({length:QC_LOOT.pending},(_,i)=>[''+i,g]))};
const random=crypto.getRandomValues;let draws=0;crypto.getRandomValues=a=>{draws++;a[0]=metadata.seed;return a;};
try{
 assert.equal(QC.thuong(blocked,sock,145,victim),false);assert.equal(draws,0);assert.equal(blocked.qcCho,undefined);
 const room={env:{},socks:new Set([{...sock,lootLuck:255,lootVersion:1},sock])};assert.equal(QC.thuong(room,sock,145,victim),true);assert.equal(draws,1);assert.equal(room.qcDrops.size,1);assert.equal([...room.qcDrops.values()][0].account,'qcloot_test');assert.equal(readQcLoot([...room.qcDrops.values()][0].metadata).luck,10,'newest server snapshot wins across duplicate sockets');assert.equal(room.qcCho.size,2,'both contributors keep EXP, only one receives the loot draw');
}finally{crypto.getRandomValues=random;}

function storage(){return {rows:new Map(),alarm:null,writes:0,failAt:0,async list(){return structuredClone(this.rows);},async transaction(fn){const next=structuredClone(this.rows);let alarm=this.alarm;await fn({put:async(k,v)=>next.set(k,structuredClone(v)),delete:async k=>next.delete(k),setAlarm:async at=>{alarm=at;},deleteAlarm:async()=>{alarm=null;}});this.writes++;if(this.writes===this.failAt)throw Error('storage-failed');this.rows=next;this.alarm=alarm;}};}
const cold=await harness(),store=storage(),large={...metadata,loot:metadata.loot.padEnd(60000,' ')},one=newQcLootGrant('qcloot_test',cold.owner,145,large),two=newQcLootGrant('qcloot_test',cold.owner,145,large),room={env:cold.env,state:{storage:store},socks:new Set()};store.failAt=2;
await assert.rejects(qcEvent(room,()=>{room.qcDrops.set(one.id,one);room.qcDrops.set(two.id,two);},{publish:true}),/storage-failed/);
assert.ok(store.alarm>0);assert.equal([...store.rows.values()].filter(r=>r.type==='drop').length,2,'two 60KB drops stay in separate durable rows');
const link=SOURCE.maps[145][3];delete SOURCE.maps[145][3];
try{const restarted={env:cold.env,state:{storage:store},socks:new Set()},now=Date.now;Date.now=()=>store.alarm+1;try{await qcAlarm(restarted);}finally{Date.now=now;}assert.equal(restarted.qcDrops.size,0);assert.equal(store.alarm,null);}finally{SOURCE.maps[145][3]=link;}
assert.equal((await cold.db.prepare('SELECT COUNT(*) n FROM room_rewards WHERE exp=0').first()).n,2,'cleanup retry acknowledges immutable published receipts without rerolling');

// A lost D1 response after commit must retry the exact persisted result.
const ambiguous=await harness(),ag=newQcLootGrant('qcloot_test',ambiguous.owner,145,metadata),ap={env:ambiguous.env,qcDrops:new Map([[ag.id,ag]])};
const batch=ambiguous.db.batch;let calls=0;
ambiguous.db.batch=async statements=>{const result=await batch(statements);if(++calls===2)throw Error('committed-response-lost');return result;};
await assert.rejects(flushRoomRewards(ap),/committed-response-lost/);assert.equal(ap.qcDrops.size,1);
ambiguous.db.batch=batch;await flushRoomRewards(ap);assert.equal(ap.qcDrops.size,0);
assert.equal((await ambiguous.db.prepare('SELECT COUNT(*) n FROM room_rewards').first()).n,1);
// Replacement of a deleted character quarantines the old grant, never pays the new one.
const stale=await harness(),sg=newQcLootGrant('qcloot_test',stale.owner,145,metadata),sp={env:stale.env,qcDrops:new Map([[sg.id,sg]])};
await stale.db.prepare('UPDATE characters SET id=id+100 WHERE id=?').bind(stale.owner.characterId).run();
await flushRoomRewards(sp);assert.equal(sp.qcDrops.size,0);assert.equal(await stale.claim(),null);
assert.equal((await stale.db.prepare('SELECT reason FROM room_reward_quarantine WHERE id=?').bind(sg.id).first()).reason,'character-changed');
// Quarantine ID collision with different evidence, and claimed=2 receipts, are acknowledged only with exact evidence.
{
 const q=await harness(),qg=newQcLootGrant('qcloot_test',q.owner,145,metadata),qp={env:q.env,qcDrops:new Map([[qg.id,qg]])};
 await q.db.prepare('UPDATE characters SET id=id+100 WHERE id=?').bind(q.owner.characterId).run();
 await q.db.prepare('INSERT INTO room_reward_quarantine(id,reason,payload) VALUES(?,?,?)').bind(qg.id,'owner-not-found','{"other":"evidence"}').run();
 await assert.rejects(flushQcLoot(qp),/quarantine-mismatch/);assert.equal(qp.qcDrops.size,1);
 assert.equal((await q.db.prepare('SELECT payload FROM room_reward_quarantine WHERE id=?').bind(qg.id).first()).payload,'{"other":"evidence"}');
 await q.db.prepare('DELETE FROM room_reward_quarantine WHERE id=?').bind(qg.id).run();
 const rb=q.db.batch;let n=0;
 q.db.batch=async s=>{if(++n===2)await q.db.prepare('INSERT INTO room_reward_quarantine(id,reason,payload) VALUES(?,?,?)').bind(qg.id,'character-changed','{"raced":1}').run();return rb(s);};
 await assert.rejects(flushQcLoot(qp),/quarantine-not-confirmed/);assert.equal(qp.qcDrops.size,1);
 assert.equal((await q.db.prepare('SELECT payload FROM room_reward_quarantine WHERE id=?').bind(qg.id).first()).payload,'{"raced":1}');
 q.db.batch=rb;await q.db.prepare('DELETE FROM room_reward_quarantine WHERE id=?').bind(qg.id).run();
 await flushQcLoot(qp);assert.equal(qp.qcDrops.size,0);
 assert.equal((await q.db.prepare('SELECT payload FROM room_reward_quarantine WHERE id=?').bind(qg.id).first()).payload,JSON.stringify(qg));

 const c=await harness(),cg=newQcLootGrant('qcloot_test',c.owner,145,metadata),cp={env:c.env,qcDrops:new Map([[cg.id,cg]])};
 await flushQcLoot(cp);assert.equal(cp.qcDrops.size,0);
 await c.db.prepare('UPDATE room_rewards SET claimed=2 WHERE id=?').bind(cg.id).run();
 cp.qcDrops.set(cg.id,cg);await assert.rejects(flushQcLoot(cp),/receipt-mismatch/);assert.equal(cp.qcDrops.size,1,'claimed=2 without evidence keeps the outbox');
 await c.db.prepare('INSERT INTO room_reward_quarantine(id,reason,payload) VALUES(?,?,?)').bind(cg.id,'payload-corrupt','{"wrong":1}').run();
 await assert.rejects(flushQcLoot(cp),/receipt-mismatch/);assert.equal(cp.qcDrops.size,1,'claimed=2 with foreign evidence keeps the outbox');
 const row=await c.db.prepare('SELECT zone,exp,payload FROM room_rewards WHERE id=?').bind(cg.id).first();
 await c.db.prepare('UPDATE room_reward_quarantine SET payload=? WHERE id=?').bind(claimQuarantineEvidence({id:cg.id,zone:row.zone,exp:row.exp,payload:row.payload}),cg.id).run();
 await flushQcLoot(cp);assert.equal(cp.qcDrops.size,0,'exact claim evidence settles');
}

// Cursor progress must cross more than one scan budget of full-ground receipts.
const backlog=await harness(),bhero=await backlog.read();bhero.dat=Array.from({length:200},(_,i)=>({g:'old'+i,k:'ms:1',n:1,z:37,x:0,y:0,t:Date.now()}));await backlog.save(bhero);
const payload=JSON.stringify({...metadata,kind:QC_LOOT.kind,tin:[]}),sql=[];
for(let i=0;i<1002;i++)sql.push(backlog.db.prepare('INSERT INTO room_rewards(id,user_id,slot,character_id,zone,exp,payload) VALUES(?,?,0,?,145,0,?)').bind('a-'+String(i).padStart(5,'0'),backlog.uid,backlog.owner.characterId,payload));
sql.push(backlog.db.prepare('INSERT INTO room_rewards(id,user_id,slot,character_id,zone,exp,payload) VALUES(?,?,0,?,145,7,?)').bind('z-exp',backlog.uid,backlog.owner.characterId,JSON.stringify({kind:'qcKq',tin:[]})));await backlog.db.batch(sql);
const first=await backlog.claim();assert.equal(first.output.qcKq,undefined);const second=await backlog.claim();assert.equal(second.output.qcKq.kn,7,'later EXP progresses past1000blocked ground receipts');assert.equal((await backlog.db.prepare('SELECT COUNT(*) n FROM room_rewards WHERE exp=0 AND claimed=1').first()).n,0);
const expired=await backlog.read();expired.dat=expired.dat.map(it=>({...it,t:1}));await backlog.save(expired);const resumed=await backlog.claim();assert.ok(resumed.ground.length);assert.ok(resumed.hero.dat.every(it=>it.z===145),'expired ground across other zones releases capacity');
console.log('QC immutable death receipts: owner/pickup, full bag/ground, CAS rollback, per-death storage, cold cleanup retry and >1000 deferred rows checked');
