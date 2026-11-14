import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeDB} from './d1shim.mjs';
import {PrivateFarmStore} from '../src/private-farm-store.js';
import {Phong} from '../src/phong/index.js';
import {privateFarmRoomName} from '../src/private-farm-access.js';
import {roomRewardSchema,claimRoomRewards} from '../src/room-rewards.js';
import {envNT} from '../src/nguyentu.js';
const RETRY='pve:v2:retry',BUDGET='pve:v2:budget',ACTOR='pve:v2:zone:145:actor:0';
let wall=Date.now();const realNow=Date.now;Date.now=()=>wall;
function disk(){return{rows:new Map(),alarm:null,writes:0,mode:'',failSet:false,failAt:0,async list({prefix}){return structuredClone(new Map([...this.rows].filter(([k])=>k.startsWith(prefix))));},async transaction(fn){const next=structuredClone(this.rows);let alarm=this.alarm;await fn({put:async(k,v)=>next.set(k,structuredClone(v)),delete:async k=>next.delete(k),setAlarm:async at=>{if(this.failSet)throw Error('alarm-storage-rejected');alarm=at;},deleteAlarm:async()=>{alarm=null;}});this.writes++;if(this.mode==='reject'||this.writes===this.failAt)throw Error('storage-rejected');this.rows=next;this.alarm=alarm;if(this.mode==='commit')throw Error('storage-response-lost');}};}
async function harness(kill=true){
 const db=makeDB(fileURLToPath(new URL('../schema.sql',import.meta.url))),hero={name:'KiemThu',lvl:40,exp:0,gold:0,series:0,equip:{},skills:{},srv:{mau:{hp:100},vt:{z:145,x:1,y:1,c:0,t:wall}}};
 await db.prepare('INSERT INTO users(id,ten,muoi,bam) VALUES(1,?,?,?)').bind('private_alarm_fixture','salt','hash').run();await db.prepare('INSERT INTO characters(id,user_id,slot,data) VALUES(10,1,0,?)').bind(JSON.stringify(hero)).run();await roomRewardSchema(db);
 const owner={uid:1,slot:0,characterId:10,zone:145},storage=disk(),farm=new PrivateFarmStore(storage,owner,{random:()=>.5,lootSeed:()=>123456}),entry=await farm.enter(),spawned=await farm.command({stream:entry.stream,seq:1,spawn:[{i:0,x:1,y:1}]});storage.rows.get(ACTOR).hp=1;
 const env={DB:db,PHONG:{idFromName:n=>n}},room=()=>new Phong({id:privateFarmRoomName(owner),storage},env),finish=()=>farm.command({stream:entry.stream,seq:2,hits:[{id:spawned.actors[0].spawn.id,skill:0}]},{owner,hero,now:wall});
 if(kill)await finish();
 const fire=async at=>{wall=at;storage.alarm=null;await room().alarm();};return{db,env,hero,owner,storage,farm,entry,finish,fire,room};
}
try{
 const h=await harness();assert.ok(h.storage.rows.has(RETRY),'death must persist its retry marker and scheduled wake-up');const retry=structuredClone(h.storage.rows.get(RETRY));assert.equal(retry.at,wall+5000);assert.equal(retry.at,h.storage.alarm);assert.equal(retry.attempt,0);
 await h.db.prepare('UPDATE characters SET data=? WHERE id=10').bind(JSON.stringify({...h.hero,srv:{chet:{luc:1},mau:{hp:0},vt:{z:53,x:0,y:0,c:0,t:1}}})).run();
 await h.fire(retry.at-1);assert.deepEqual(h.storage.rows.get(RETRY),retry);assert.equal(h.storage.alarm,retry.at);assert.equal((await h.db.prepare('SELECT COUNT(*) n FROM room_rewards').first()).n,0,'early callback cannot publish');
 const originalBatch=h.db.batch;h.db.batch=async()=>{throw Error('db-offline');};await h.fire(retry.at);const next=structuredClone(h.storage.rows.get(RETRY));assert.equal(next.attempt,1);assert.equal(next.at,wall+10000);assert.equal(h.storage.alarm,next.at);assert.equal(h.storage.rows.get(BUDGET).pending.length,1);
 await h.fire(retry.at+1);assert.deepEqual(h.storage.rows.get(RETRY),next);assert.equal(h.storage.alarm,next.at);
 h.db.batch=originalBatch;await h.fire(next.at);assert.equal((await h.db.prepare('SELECT COUNT(*) n FROM room_rewards').first()).n,1);assert.equal(h.storage.rows.has(RETRY),false);assert.equal(h.storage.alarm,null);assert.equal(h.storage.rows.get(ACTOR).death.settled,'published');
 await h.fire(wall+10000);assert.equal(h.storage.alarm,null);assert.ok([...h.storage.rows.keys()].every(k=>!k.startsWith('qc:')),'stale private callbacks never fall through into public QC');
 assert.ok((await claimRoomRewards(envNT(h.env),1,0)).output.pveDeath.kn>0,'earned receipt remains claimable while hero is dead/offline');
 // No death acknowledgement without durable alarm scheduling.
 const fail=await harness(false),prior=structuredClone(fail.storage.rows);fail.storage.failSet=true;await assert.rejects(fail.finish(),/alarm-storage-rejected/);assert.deepEqual(fail.storage.rows,prior);assert.equal(fail.storage.alarm,null);
 // A stale/early callback must propagate scheduling failure.
 const early=await harness(),earlyAt=early.storage.rows.get(RETRY).at;early.storage.failSet=true;await assert.rejects(early.fire(earlyAt-1),/alarm-storage-rejected/);assert.equal(early.storage.rows.get(RETRY).attempt,0);
 // Ambiguous next-deadline commit reloads without a second attempt or publication.
 const ambiguous=await harness(),due=ambiguous.storage.rows.get(RETRY).at;ambiguous.storage.mode='commit';await assert.rejects(ambiguous.fire(due),/storage-response-lost/);const committed=structuredClone(ambiguous.storage.rows.get(RETRY));assert.equal(committed.attempt,1);assert.equal((await ambiguous.db.prepare('SELECT COUNT(*) n FROM room_rewards').first()).n,0);ambiguous.storage.mode='';await ambiguous.fire(due+1);assert.deepEqual(ambiguous.storage.rows.get(RETRY),committed);await ambiguous.fire(committed.at);assert.equal((await ambiguous.db.prepare('SELECT COUNT(*) n FROM room_rewards').first()).n,1);
 // Ack-save failure after D1 commit must propagate, retain the pending receipt and retry.
 const ack=await harness();ack.storage.failAt=ack.storage.writes+2;await assert.rejects(ack.fire(ack.storage.rows.get(RETRY).at),/storage-rejected/);assert.equal((await ack.db.prepare('SELECT COUNT(*) n FROM room_rewards').first()).n,1);assert.equal(ack.storage.rows.get(BUDGET).pending.length,1);assert.equal(ack.storage.rows.get(ACTOR).death.settled,null);ack.storage.failAt=0;await ack.fire(ack.storage.rows.get(RETRY).at);assert.equal((await ack.db.prepare('SELECT COUNT(*) n FROM room_rewards').first()).n,1);assert.equal(ack.storage.rows.get(BUDGET).pending.length,0);
 // A slow failed downstream call cannot be swallowed after its scheduled retry expired.
 const slow=await harness();slow.db.batch=async()=>{wall=slow.storage.rows.get(RETRY).at+1;throw Error('db-slow-failure');};await assert.rejects(slow.fire(slow.storage.rows.get(RETRY).at),/db-slow-failure/);assert.ok(slow.storage.rows.get(RETRY).at<wall);
 // Established retry corruption cannot be silently repaired.
 for(const change of [d=>d.rows.delete(RETRY),d=>d.rows.set(RETRY,{v:1,attempt:-1,at:wall+5000})]){const broken=await harness();change(broken.storage);await assert.rejects(broken.fire(wall+10000));assert.equal((await broken.db.prepare('SELECT COUNT(*) n FROM room_rewards').first()).n,0);}
 const legacy=await harness(),before=structuredClone(legacy.storage.rows.get(ACTOR));legacy.storage.rows.get(BUDGET).v=1;legacy.storage.rows.delete(RETRY);legacy.storage.alarm=null;await new PrivateFarmStore(legacy.storage,legacy.owner).enter();assert.equal(legacy.storage.rows.get(BUDGET).v,2);assert.ok(legacy.storage.alarm>wall);assert.deepEqual(legacy.storage.rows.get(ACTOR),before,'legacy retry migration preserves death proof and source actor');
 const stale=await harness();await stale.db.prepare('UPDATE characters SET id=id+100 WHERE id=10').run();await stale.fire(stale.storage.rows.get(RETRY).at);assert.equal((await stale.db.prepare('SELECT COUNT(*) n FROM room_rewards').first()).n,0);assert.equal((await stale.db.prepare('SELECT reason FROM room_reward_quarantine').first()).reason,'character-changed');assert.equal(stale.storage.alarm,null);
 const wrong=await harness();await assert.rejects(new Phong({id:'zone-145',storage:wrong.storage},wrong.env).alarm(),/private-alarm-room/);assert.equal((await wrong.db.prepare('SELECT COUNT(*) n FROM room_rewards').first()).n,0);
 const missing=await harness();missing.storage.rows.delete(BUDGET);await assert.rejects(missing.fire(wall+10000),/budget-missing/);assert.ok([...missing.storage.rows.keys()].every(k=>!k.startsWith('qc:')));
 console.log('Private durable alarms: atomic death scheduling, cold/offline/dead/othermap dispatch, early/stale callbacks, bounded backoff, D1/DO ambiguous writes, scheduling failure, deadline expiry, identity/corruption/migration and stale CID checked; gateway/client not activated');
}finally{Date.now=realNow;}
