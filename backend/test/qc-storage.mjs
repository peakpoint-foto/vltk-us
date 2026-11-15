import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {qcEvent,loadQc,sendQc} from '../src/phong/qc-storage.js';
import {queueRoomReward,roomRewardSchema,flushRoomRewards} from '../src/room-rewards.js';
import {QUAI_CHUNG} from '../src/phong/quai-chung.js';
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));
DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'durableqc','fixture','fixture'); INSERT INTO characters(user_id,slot,data) VALUES(1,0,'{\"name\":\"Hero\",\"lvl\":75,\"exp\":0}')");
await roomRewardSchema(DB);
function storage(){return {rows:new Map(),alarm:null,writes:0,fail:false,lose:false,async list(){return structuredClone(this.rows);},async transaction(fn){const rows=structuredClone(this.rows),self=this;let alarm=this.alarm;await fn({async put(key,value){self.writes++;rows.set(key,structuredClone(value));},async delete(key){rows.delete(key);},async setAlarm(at){alarm=at;},async deleteAlarm(){alarm=null;}});if(this.fail)throw Error('store fail');this.rows=rows;this.alarm=alarm;if(this.lose){this.lose=false;throw Error('lost storage ack');}}};}
const owner={uid:1,o:0,characterId:1,lvl:75,tk:'durableqc',ten:'Hero',zone:319};
function room(store){const sent=[],sock={...owner,ws:{send:value=>sent.push(value)}};return {state:{storage:store},env:{DB},socks:new Set([sock]),sent,sock};}
function kill(ph){ph.qc=new Map([[319,{seq:1,t:100,bossCredit:1,chu:'Hero',mobs:new Map()}]]);assert.ok(queueRoomReward(ph,'qcCho','durableqc',owner,'qcKq',319,10,['earned']));sendQc(ph,ph.sock,'dead');}
let failed=0;async function test(name,fn){DB.raw.exec('DROP TRIGGER IF EXISTS fail_qc_publish; DELETE FROM room_rewards');try{await fn();console.log('PASS',name);}catch(e){failed++;console.error('FAIL',name,e.message);}}
await test('100 actor fences write only the changed row and no-op actions do not rewrite them',async()=>{
 const store=storage(),ph=room(store),now=Date.now();
 await qcEvent(ph,()=>{ph.qcActorViews=new Map(Array.from({length:100},(_,n)=>{const id=n+1;return [id+':0',{uid:id,slot:0,characterId:id,version:0,name:'Actor'+id,zone:319,digest:id.toString(16).padStart(64,'0'),position:{z:319,x:100,y:100},health:{hp:null,mp:null,dead:false},seenAt:now}];}));});
 assert.equal(store.writes,100);assert.equal(store.rows.size,100);
 await qcEvent(ph,()=>{const view=ph.qcActorViews.get('1:0');view.version=1;view.digest='f'.repeat(64);});assert.equal(store.writes,101);
 await qcEvent(ph,()=>{});assert.equal(store.writes,101);
});
await test('commit kill and receipt before sending output, restore pending after restart',async()=>{
 const store=storage(),ph=room(store);let observed=false;ph.sock.ws.send=()=>{assert.ok(store.rows.size>0);observed=true;};
 await qcEvent(ph,()=>kill(ph));assert.ok(observed);assert.equal(DB.raw.prepare('SELECT COUNT(*) n FROM room_rewards').get().n,0);
 const next=room(store);await loadQc(next);assert.equal(next.qc.get(319).mobs.size,0);assert.equal(next.qc.get(319).bossCredit,1);assert.equal(next.qcCho.get('durableqc')._grants[0].kn,10);assert.ok(next.qcCho.get('durableqc')._grants[0]._sealed);
});
await test('failed storage restores state and sends no death output',async()=>{
 const store=storage(),ph=room(store);await qcEvent(ph,()=>{ph.qc=new Map([[319,{seq:1,t:100,mobs:new Map([[1,{u:1,hp:50,dmg:new Map(),rewardOwners:new Map()}]])}]]);});
 store.fail=true;await assert.rejects(()=>qcEvent(ph,()=>kill(ph)),/store fail/);assert.equal(ph.qc.get(319).mobs.get(1).hp,50);assert.equal(ph.qcCho?.size||0,0);assert.deepEqual(ph.sent,[]);
});
await test('ambiguous storage commit reloads committed state before next action',async()=>{
 const store=storage(),ph=room(store);store.lose=true;await assert.rejects(()=>qcEvent(ph,()=>kill(ph)),/lost storage ack/);assert.deepEqual(ph.sent,[]);
 await qcEvent(ph,()=>{assert.equal(ph.qc.get(319).bossCredit,1);assert.equal(ph.qcCho.get('durableqc')._grants[0].kn,10);});
});
await test('D1 failure retains durable death and same receipt for retry',async()=>{
 const store=storage(),ph=room(store);DB.raw.exec("CREATE TRIGGER fail_qc_publish BEFORE INSERT ON room_rewards BEGIN SELECT RAISE(ABORT,'publish fail'); END");
 await assert.rejects(()=>qcEvent(ph,()=>kill(ph),{publish:true}),/publish fail/);assert.deepEqual(ph.sent,['dead']);const id=ph.qcCho.get('durableqc')._grants[0].id;
 DB.raw.exec('DROP TRIGGER fail_qc_publish');const next=room(store);await qcEvent(next,()=>{}, {publish:true});assert.equal(DB.raw.prepare('SELECT id,exp FROM room_rewards').get().id,id);assert.equal(next.qcCho.get('durableqc')._grants.length,0);
});
await test('cleanup storage failure after D1 commit never republishes extra EXP',async()=>{
 const store=storage(),ph=room(store),prepare=DB.prepare;DB.prepare=sql=>{const st=prepare(sql);if(!sql.startsWith('INSERT OR IGNORE INTO room_rewards'))return st;return {...st,bind(...args){const bound=st.bind(...args);return {...bound,async run(){const result=await bound.run();store.fail=true;return result;}};}};};
 try{await assert.rejects(()=>qcEvent(ph,()=>kill(ph),{publish:true}),/store fail/);}finally{DB.prepare=prepare;store.fail=false;}
 const next=room(store);await qcEvent(next,()=>{}, {publish:true});assert.equal(DB.raw.prepare('SELECT SUM(exp) n FROM room_rewards').get().n,10);assert.equal(next.qcCho.get('durableqc')._grants.length,0);
});
await test('nested combat maps and spent admission credits survive restart',async()=>{
 const store=storage(),ph=room(store);await qcEvent(ph,()=>{ph.qc=new Map([[319,{seq:1,t:100,eliteSlots:[0,...Array(7).fill(null)],mobs:new Map([[1,{u:1,hp:50,ta:0,eliteSlot:0,dmg:new Map([['durableqc',9]]),rewardOwners:new Map([['durableqc',owner]])}]])}]]);ph.qcDon=new Map([['1:0',{t:100,tok:0,targets:new Map([[1,{t:100,tok:0}]])}]]);});
 const next=room(store);await loadQc(next);assert.equal(next.qc.get(319).mobs.get(1).dmg.get('durableqc'),9);assert.equal(next.qc.get(319).mobs.get(1).rewardOwners.get('durableqc').characterId,1);assert.equal(next.qcDon.get('1:0').targets.get(1).tok,0);
 const writes=store.writes;await qcEvent(next,()=>{});assert.equal(store.writes,writes);
});
await test('room actions are serialized while storage is awaited',async()=>{
 const store=storage(),ph=room(store),events=[];let release;const gate=new Promise(r=>release=r);
 const first=qcEvent(ph,async()=>{events.push('first');await gate;kill(ph);});const second=qcEvent(ph,()=>events.push('second'));
 await new Promise(r=>setTimeout(r,0));assert.deepEqual(events,['first']);release();await Promise.all([first,second]);assert.deepEqual(events,['first','second']);
});
await test('unknown persistent version fails closed without overwriting storage',async()=>{
 const store=storage(),ph=room(store);store.rows.set('qc:meta:319',{v:999});await assert.rejects(()=>qcEvent(ph,()=>kill(ph)),/qc-storage-version/);assert.equal(store.writes,0);assert.deepEqual(ph.sent,[]);
});
await test('a queued join cannot appoint a contributor who disconnected while waiting',async()=>{
 const store=storage(),ph=room(store);let release;const gate=new Promise(r=>release=r);
 const first=qcEvent(ph,async()=>{await gate;ph.qc=new Map([[319,{seq:0,t:100,mobs:new Map()}]]);});
 const join=qcEvent(ph,()=>QUAI_CHUNG.vao(ph,ph.sock,319));await new Promise(r=>setTimeout(r,0));ph.sock.closed=true;ph.socks.delete(ph.sock);release();await Promise.all([first,join]);
 assert.ok(!ph.qc.get(319).chu);assert.deepEqual(ph.sent,[]);
});
await test('alternate publisher waits for failed kill commit and cannot credit uncommitted EXP',async()=>{
 const store=storage(),ph=room(store);await qcEvent(ph,()=>{ph.qc=new Map([[319,{seq:1,t:100,mobs:new Map([[1,{u:1,hp:50,dmg:new Map(),rewardOwners:new Map()}]])}]]);});
 let release,entered;const gate=new Promise(r=>release=r),started=new Promise(r=>entered=r),transaction=store.transaction.bind(store);
 store.transaction=async fn=>{entered();await gate;store.fail=true;return transaction(fn);};
 const killing=qcEvent(ph,()=>kill(ph)),rejected=assert.rejects(killing,/store fail/);await started;
 const publish=qcEvent(ph,()=>flushRoomRewards(ph,'durableqc'));await new Promise(r=>setTimeout(r,0));assert.equal(DB.raw.prepare('SELECT COUNT(*) n FROM room_rewards').get().n,0);
 release();await rejected;store.transaction=transaction;store.fail=false;await publish;assert.equal(DB.raw.prepare('SELECT COUNT(*) n FROM room_rewards').get().n,0);assert.equal(ph.qc.get(319).mobs.get(1).hp,50);
});
await test('empty authoritative reload does not resurrect deleted state after lost acknowledgement',async()=>{
 const store=storage(),ph=room(store);await qcEvent(ph,()=>kill(ph));store.lose=true;
 await assert.rejects(()=>qcEvent(ph,()=>{ph.qc.clear();ph.qcCho.clear();}),/lost storage ack/);assert.equal(store.rows.size,0);
 await qcEvent(ph,()=>{assert.equal(ph.qc.size,0);assert.equal(ph.qcCho.size,0);});
});
await test('malformed durable rows fail closed rather than dropping rewards silently',async()=>{
 for(const row of [{v:1,type:'unknown',value:{}},{v:1,type:'mob',zone:319,value:{u:1,dmg:[],rewardOwners:[]}}]){
  const store=storage(),ph=room(store);store.rows.set('qc:mob:319:1',row);await assert.rejects(()=>loadQc(ph),/qc-storage-(row|parent)/);assert.equal(store.writes,0);
 }
});
await test('oversized legacy row cannot partially commit or send output',async()=>{
 const store=storage(),ph=room(store);await assert.rejects(()=>qcEvent(ph,()=>{kill(ph);ph.qcCho.get('durableqc').tin=['x'.repeat(100000)];}),/qc-storage-row-too-large/);assert.equal(store.rows.size,0);assert.deepEqual(ph.sent,[]);
});
await test('lightweight fixtures without DO storage retain explicit in-memory publishing contract',async()=>{
 const ph=room(undefined);assert.equal(await qcEvent(ph,()=>5),5);await qcEvent(ph,()=>kill(ph),{publish:true});assert.equal(DB.raw.prepare('SELECT SUM(exp) n FROM room_rewards').get().n,10);
});
await test('cleanup preserves damaged contributions and earned boss across cold restores',async()=>{
 const store=storage(),ph=room(store);ph.sock.chiso={dmg:[100,100]};
 await qcEvent(ph,()=>{
  QUAI_CHUNG.vao(ph,ph.sock,319);const q=ph.qc.get(319);q.bossCredit=250;
  QUAI_CHUNG.sinh(ph,319,[[588,75,0,1,100,100,0,0],[589,75,0,1,100,100,1,0]],ph.sock);
  QUAI_CHUNG.dam(ph,ph.sock,319,{d:[[1,100]]});
 });
 const next=room(store);
 await qcEvent(next,()=>{QUAI_CHUNG.vao(next,next.sock,319);QUAI_CHUNG.bo(next,319,[1,2],next.sock);});
 const cold=room(store);await loadQc(cold);const q=cold.qc.get(319),mob=q.mobs.get(1);
 assert.equal(q.mobs.size,2);assert.equal(q.bossCredit,0);assert.equal(mob.hp,mob.hpMax-100);
 assert.equal(mob.dmg.get('durableqc'),100);assert.equal(mob.rewardOwners.get('durableqc').characterId,1);assert.equal(q.mobs.get(2).boss,1);
 cold.sock.chiso={dmg:[1e9,1e9]};
 await qcEvent(cold,()=>QUAI_CHUNG.dam(cold,cold.sock,319,{d:[[1,1]]}),{publish:true});
 assert.equal(q.mobs.has(1),false);assert.equal(q.mobs.has(2),true);assert.equal(q.bossCredit,1);
 assert.equal(DB.raw.prepare('SELECT COUNT(*) n FROM room_rewards').get().n,1);
 assert.ok(DB.raw.prepare('SELECT exp FROM room_rewards').get().exp>0);
});
DB.raw.close();if(failed)process.exitCode=1;
