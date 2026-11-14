import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {chayCoThu} from '../src/nguyentu.js';
import {satThu} from '../src/api/satthu.js';
import {issueNpcOperation} from '../src/npc-operation.js';
import {itemData} from '../src/item-data.js';
import {dat,kichO} from '../src/luoi.js';
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));
DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'sat-retry','fixture','fixture')");
const env={DB,SESSION_KEY:'isolated-satthu-retry-key'},done=()=>({nv:1,cap:20,luc:777,xong:1,lucXong:778});
const seed=(task=done())=>{const hero={name:'SatRetry',lvl:25,exp:12,gold:100000,xu:50,bag:[],equip:{},skills:{},attr:{},viTri:{z:78,x:100,y:100},...(task?{satThu:task}:{})};DB.raw.exec('DELETE FROM characters');DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').run(JSON.stringify(hero));return hero;};
const read=()=>JSON.parse(DB.raw.prepare('SELECT data FROM characters WHERE user_id=1 AND slot=0').get().data);
const write=hero=>DB.raw.prepare('UPDATE characters SET data=? WHERE user_id=1 AND slot=0').run(JSON.stringify(hero));
const packet=async(viec='nhan')=>{const row=DB.raw.prepare('SELECT id,ver FROM characters WHERE user_id=1 AND slot=0').get(),op=await issueNpcOperation(row,'sat-thu',env.SESSION_KEY,read());return {o:0,viec,cid:op.cid,npcToken:op.token};};
const call=body=>chayCoThu({env,nd:{id:1,ten:'sat-retry'},request:new Request('https://fixture/api/sat-thu',{method:'POST',body:JSON.stringify(body)})},satThu);
const loot=hero=>hero.bag.map(item=>({n:item.n,data:itemData(item)}));
const valid=hero=>{const ids=new Set(),cells=new Set();for(const item of hero.bag){assert.ok(!ids.has(item.u));ids.add(item.u);assert.ok(Number.isSafeInteger(item.n)&&item.n>0&&item.n<=99);const[w,h]=kichO(item.k);assert.ok(item.x>=0&&item.y>=0&&item.x+w<=6&&item.y+h<=10);for(let y=item.y;y<item.y+h;y++)for(let x=item.x;x<item.x+w;x++){const key=y*6+x;assert.ok(!cells.has(key));cells.add(key);}}};
let passed=0,failed=0;
const test=async(name,fn)=>{const random=Math.random,now=Date.now,batch=DB.batch;try{seed();Math.random=()=>.01;await fn();passed++;console.log('PASS '+name);}catch(e){failed++;console.log('FAIL '+name+': '+e.message);}finally{Math.random=random;Date.now=now;DB.batch=batch;}};
try{
await test('claim CAS retry retains first reward keys counts and full equipment attributes',async()=>{
 const body=await packet(),batch=DB.batch,candidates=[];DB.batch=async commands=>{candidates.push(JSON.parse(commands[0]._args[0]));if(candidates.length===1){const concurrent=read();concurrent.gold=777;write(concurrent);Math.random=()=>.99;}return batch(commands);};const response=await call(body);assert.equal(response.status,200,await response.clone().text());assert.equal(candidates.length,2);assert.deepEqual(loot(candidates[1]),loot(candidates[0]));assert.deepEqual(loot(read()),loot(candidates[0]));assert.equal(read().gold,777);assert.equal(read().cotCo.diem,2);assert.equal(read().srv.npcOps.entries.length,1);valid(read());
});
await test('accept CAS retry retains first selected boss and task timestamp',async()=>{
 seed(null);Date.now=()=>1000;const body=await packet(),batch=DB.batch,candidates=[];DB.batch=async commands=>{candidates.push(JSON.parse(commands[0]._args[0]));if(candidates.length===1){const concurrent=read();concurrent.gold=778;write(concurrent);Math.random=()=>.99;Date.now=()=>2000;}return batch(commands);};const response=await call(body);assert.equal(response.status,200,await response.clone().text());assert.equal(candidates.length,2);assert.deepEqual(candidates[1].satThu,candidates[0].satThu);assert.deepEqual(read().satThu,candidates[0].satThu);assert.equal(read().gold,778);assert.equal(read().bag.length,0);
});
await test('cached reward data allocates fresh UIDs around concurrent equipped items',async()=>{
 const body=await packet(),batch=DB.batch,candidates=[];DB.batch=async commands=>{candidates.push(JSON.parse(commands[0]._args[0]));if(candidates.length===1){const concurrent=read();concurrent.equip.weapon={u:9000000,k:'meleeweapon:1',n:1,d:[['strength_v',77]]};concurrent.gold=779;write(concurrent);Math.random=()=>.99;}return batch(commands);};assert.equal((await call(body)).status,200);assert.equal(candidates.length,2);assert.deepEqual(loot(candidates[1]),loot(candidates[0]));assert.ok(read().bag.every(item=>item.u>9000000));assert.equal(read().equip.weapon.d[0][1],77);assert.equal(read().gold,779);valid(read());
});
await test('committed retried claim replays its exact receipt without any further RNG or award',async()=>{
 const body=await packet(),batch=DB.batch;let attempts=0;DB.batch=async commands=>{if(++attempts===1){const concurrent=read();concurrent.gold=780;write(concurrent);}return batch(commands);};assert.equal((await call(body)).status,200);const committed=read();Math.random=()=>{throw Error('replay rerolled reward');};const replay=await call(body),reply=await replay.json();assert.equal(replay.status,200);assert.equal(reply.npcAck.replayed,true);assert.deepEqual(read(),committed);assert.deepEqual(reply.nv,committed);
});
await test('task replacement during conflicted claim cannot consume cached reward or new task',async()=>{
 const body=await packet(),batch=DB.batch;let concurrent;DB.batch=async commands=>{if(!concurrent){concurrent=read();concurrent.satThu={...done(),nv:2,luc:999};concurrent.gold=781;write(concurrent);}return batch(commands);};assert.equal((await call(body)).status,409);assert.deepEqual(read(),concurrent);
});
await test('full capacity leaves the completed task assets activity and receipt state unchanged',async()=>{
 const hero=read();let uid=1000000;while(dat(hero.bag,{u:uid++,k:'ms:9106',n:1,m:1})){}write(hero);const before=read();assert.equal((await call(await packet())).status,409);assert.deepEqual(read(),before);
});
await test('storage failure before commit retains all assets and makes the same operation retryable',async()=>{
 const body=await packet(),before=read(),batch=DB.batch;DB.batch=async()=>{throw Error('injected SatThu storage failure');};await assert.rejects(call(body),/storage failure/);assert.deepEqual(read(),before);DB.batch=batch;const response=await call(body);assert.equal(response.status,200);assert.equal(read().satThu,undefined);assert.equal(read().cotCo.diem,2);valid(read());
});
await test('different claim operations do not reuse another completed task random result',async()=>{
 const first=await call(await packet());assert.equal(first.status,200);const firstLoot=loot(read()),hero=read(),stored=structuredClone(hero.bag);hero.ruong=stored;hero.bag=[];hero.satThu={...done(),luc:999};write(hero);Math.random=()=>.99;const second=await call(await packet());assert.equal(second.status,200);assert.notDeepEqual(loot(read()),firstLoot);assert.deepEqual(read().ruong,stored);assert.equal(read().cotCo.diem,4);assert.equal(read().srv.npcOps.entries.length,2);valid(read());
});
}finally{DB.raw.close();}
console.log(`${passed} SatThu retry outcome checks passed; ${failed} failed`);process.exitCode=failed?1:0;
