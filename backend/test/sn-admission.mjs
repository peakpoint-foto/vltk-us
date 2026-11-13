import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {qcEvent,loadQc} from '../src/phong/qc-storage.js';
import {SAN_NHIM as SN} from '../src/phong/san-nhim.js';
import {snAttack} from '../src/phong/sn-admission.js';
import {readSnQuota} from '../src/phong/sn-quota.js';
import {roomRewardSchema} from '../src/room-rewards.js';
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));await roomRewardSchema(DB);
DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'inputbudget','fixture','fixture'); INSERT INTO characters(id,user_id,slot,data) VALUES(1,1,0,'{}')");
const owner={uid:1,o:0,characterId:1,tk:'inputbudget',ten:'Hero',lvl:75,zone:37,chiso:{dmg:[100,100]}};
function storage(){return {rows:new Map(),calls:0,failAt:0,lose:false,async list(){return structuredClone(this.rows);},async transaction(fn){this.calls++;const rows=structuredClone(this.rows);await fn({put:async(k,v)=>rows.set(k,structuredClone(v)),delete:async k=>rows.delete(k),setAlarm:async()=>{},deleteAlarm:async()=>{}});if(this.calls===this.failAt)throw Error('store fail');this.rows=rows;if(this.lose){this.lose=false;throw Error('lost ack');}}};}
const room=store=>({state:{storage:store},env:{DB},socks:new Set([owner])});
async function setup(){const store=storage(),ph=room(store);await qcEvent(ph,()=>{SN.mo(ph);for(const m of ph.snh.ds.values())m.mau=m.mauMax=1e9;});return {store,ph};}
const hit=ph=>snAttack(ph,{...owner},{u:1,d:1000000});
const prepare=DB.prepare,wall=Date.now;let now=1000000,failed=0;Date.now=()=>now;
async function test(name,fn){now=1000000;DB.raw.exec('DELETE FROM room_rewards');DB.prepare=prepare;try{await fn();console.log('PASS',name);}catch(e){failed++;console.error('FAIL',name,e.message);}finally{DB.prepare=prepare;}}
function observe(fn){let reads=0;DB.prepare=sql=>{if(sql.includes('AS quota_ids')){reads++;fn?.(reads);}return prepare(sql);};return ()=>reads;}
try{
 await test('one hundred packets issue two quota reads and persist credit before each read',async()=>{const {store,ph}=await setup();const reads=observe(n=>{const actor=store.rows.get('qc:actor:1:0').value;assert.equal(actor.tok,16-n);assert.equal(actor.targets[0][1].tok,2-n);});for(let i=0;i<100;i++)await hit(ph);assert.equal(reads(),2);assert.equal(1e9-ph.snh.ds.get(1).mau,20000);assert.equal(ph.qcDon.get('1:0').tok,14);});
 await test('quota-query failure cannot refund durable credits across reconnect/reload',async()=>{const {store,ph}=await setup();let reads=0;DB.prepare=sql=>sql.includes('AS quota_ids')?{bind:()=>({first:async()=>{reads++;throw Error('quota offline');}})}:prepare(sql);await assert.rejects(()=>hit(ph),/quota offline/);await assert.rejects(()=>hit(ph),/quota offline/);await hit(ph);assert.equal(reads,2);const next=room(store);await loadQc(next);await hit(next);assert.equal(reads,2);assert.equal(next.snh.ds.get(1).mau,1e9);DB.prepare=prepare;now+=125;await hit(next);assert.equal(next.snh.ds.get(1).mau,1e9-10000);});
 await test('failed or ambiguous admission storage never queries quota before acknowledgement',async()=>{const {store,ph}=await setup(),reads=observe();store.failAt=store.calls+1;await assert.rejects(()=>hit(ph),/store fail/);assert.equal(reads(),0);store.failAt=0;store.lose=true;await assert.rejects(()=>hit(ph),/lost ack/);assert.equal(reads(),0);await hit(ph);assert.equal(reads(),1);await hit(ph);assert.equal(reads(),1);assert.equal(ph.snh.ds.get(1).mau,1e9-10000);});
 await test('second commit failure rolls back damage while retaining the paid admission',async()=>{const {store,ph}=await setup();store.failAt=store.calls+2;await assert.rejects(()=>hit(ph),/store fail/);assert.equal(ph.snh.ds.get(1).mau,1e9);assert.equal(ph.qcDon.get('1:0').tok,15);store.failAt=0;await hit(ph);assert.equal(ph.snh.ds.get(1).mau,1e9-10000);assert.equal(ph.qcDon.get('1:0').tok,14);});
 await test('forged, reused, wrong-owner or old-wave permits cannot apply damage',async()=>{const {ph}=await setup(),quota=await readSnQuota(ph,owner);await qcEvent(ph,()=>SN.dam(ph,owner,{u:1,d:1000000},quota,{}));assert.equal(ph.snh.ds.get(1).mau,1e9);const permit=await qcEvent(ph,()=>SN.admit(ph,owner,{u:1,d:1000000}));await qcEvent(ph,()=>SN.dam(ph,owner,{u:1,d:1000000},quota,permit));await qcEvent(ph,()=>SN.dam(ph,owner,{u:1,d:1000000},quota,permit));assert.equal(ph.snh.ds.get(1).mau,1e9-10000);const stale=await qcEvent(ph,()=>SN.admit(ph,owner,{u:1,d:1000000}));await qcEvent(ph,()=>{ph.snh.u++;SN.dam(ph,owner,{u:1,d:1000000},quota,stale);});assert.equal(ph.snh.ds.get(1).mau,1e9-10000);});
 await test('permits bind character, account, room and damage and are consumed on mismatch',async()=>{
  for(const changed of [{characterId:2},{tk:'other'},{o:1},{uid:2}]){
   const {ph}=await setup(),sock={...owner,...changed},quota=await readSnQuota(ph,sock),original=await readSnQuota(ph,owner);
   const permit=await qcEvent(ph,()=>SN.admit(ph,owner,{u:1,d:1000000}));
   await qcEvent(ph,()=>SN.dam(ph,sock,{u:1,d:1000000},quota,permit));
   await qcEvent(ph,()=>SN.dam(ph,owner,{u:1,d:1000000},original,permit));
   assert.equal(ph.snh.ds.get(1).mau,1e9);
  }
  const {ph}=await setup(),other=(await setup()).ph,quota=await readSnQuota(ph,owner);
  const permit=await qcEvent(ph,()=>SN.admit(ph,owner,{u:1,d:1000000}));
  await qcEvent(other,()=>SN.dam(other,owner,{u:1,d:1000000},quota,permit));assert.equal(other.snh.ds.get(1).mau,1e9);
  const altered=await qcEvent(ph,()=>SN.admit(ph,owner,{u:1,d:1000000}));
  await qcEvent(ph,()=>SN.dam(ph,owner,{u:1,d:1},quota,altered));assert.equal(ph.snh.ds.get(1).mau,1e9);
 });
 await test('disconnect during admission commit skips quota but retains spent credit',async()=>{
  const {store,ph}=await setup(),sock={...owner},reads=observe(),transaction=store.transaction.bind(store);
  store.transaction=async fn=>{await transaction(fn);sock.closed=true;};
  await snAttack(ph,sock,{u:1,d:1000000});assert.equal(reads(),0);assert.equal(ph.qcDon.get('1:0').tok,15);assert.equal(ph.snh.ds.get(1).mau,1e9);
 });
 await test('wave expiry while reading quota cannot hit a replacement mob',async()=>{
  const {ph}=await setup();observe(()=>{now=ph.snh.het+1;});await hit(ph);
  assert.equal(ph.snh.u,2);assert.equal(ph.snh.ds.get(1).mau,ph.snh.ds.get(1).mauMax);assert.equal(ph.snh.ds.get(1).nhan.size,0);
 });
 await test('closed actors and invalid targets never query quota',async()=>{const {ph}=await setup(),reads=observe();await snAttack(ph,{...owner,closed:true},{u:1,d:100});await snAttack(ph,owner,{u:999,d:100});await snAttack(ph,{...owner,chiso:null},{u:1,d:100});assert.equal(reads(),0);});
}finally{Date.now=wall;DB.raw.close();}
if(failed)process.exitCode=1;
