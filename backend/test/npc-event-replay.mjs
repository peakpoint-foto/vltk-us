import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {chayCoThu} from '../src/nguyentu.js';
import {npcSuKien} from '../src/api/npcsukien.js';
import {dat} from '../src/luoi.js';
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'event-replay','fixture','fixture')");
const env={DB,SESSION_KEY:'isolated-event-replay'},row=()=>DB.raw.prepare('SELECT id,data,ver FROM characters WHERE user_id=1 AND slot=0').get(),read=()=>JSON.parse(row().data),save=h=>DB.raw.prepare('UPDATE characters SET data=? WHERE id=?').run(JSON.stringify(h),row().id);
const call=b=>chayCoThu({env,nd:{id:1,ten:'event-replay'},request:new Request('https://fixture',{method:'POST',body:JSON.stringify({o:0,npc:'thang11',...b})})},npcSuKien);
async function packet(body){const r=await call({viec:'ds'});assert.equal(r.status,200);const q=(await r.json()).npcOp??{cid:row().id,token:'baseline-no-quote'};return {o:0,npc:'thang11',...body,cid:q.cid,npcToken:q.token};}
let now=Date.parse('2026-11-15T00:00:00Z');const wall=Date.now;Date.now=()=>now;
function seed(){now=Date.parse('2026-11-15T00:00:00Z');DB.raw.exec('DELETE FROM characters');DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').run(JSON.stringify({name:'Event',lvl:100,gold:3000000,xu:1000,bag:[],equip:{},skills:{},attr:{},viTri:{z:78,x:100,y:100}}));}
function add(k,n){const h=read();assert.ok(dat(h.bag,{u:1000000+h.bag.length,k,n}));save(h);}
let passed=0,failed=0;async function test(name,fn){try{seed();await fn();passed++;console.log('PASS '+name);}catch(e){failed++;console.log('FAIL '+name+': '+e.message);}}
try{
  for(const [name,prepare,body] of [
    ['gold purchase',()=>{},{viec:'mua',id:'hlc',n:1}],['coin purchase',()=>{},{viec:'mua',id:'hc',n:1}],
    ['cook Tien Linh',()=>{for(const k of ['ms:9201','ms:9203','ms:9204','ms:9205'])add(k,3);},{viec:'nau',loai:'utlt',n:1}],
    ['cook Ho Cot',()=>{for(const k of ['ms:9202','ms:9203','ms:9204','ms:9205'])add(k,3);},{viec:'nau',loai:'uhct',n:1}],
  ])await test(name+' exact replay cannot spend twice',async()=>{prepare();const p=await packet(body),first=await call(p);assert.equal(first.status,200);const saved=read(),again=await call(p);assert.equal(again.status,200);assert.deepEqual(read(),saved);assert.equal((await first.json()).npcAck.replayed,false);assert.equal((await again.json()).npcAck.replayed,true);});
  await test('menu identity, missing/foreign CID and inherited recipe names fail closed',async()=>{const r=await call({viec:'ds'}),j=await r.json();assert.equal(j.npcOp.cid,row().id);assert.deepEqual(j.nv,read());const p=await packet({viec:'mua',id:'hlc',n:1});for(const bad of [{viec:'mua',id:'hlc',n:1},{...p,cid:p.cid+1}]){const before=read();assert.equal((await call(bad)).status,409);assert.deepEqual(read(),before);}for(const id of ['__proto__','constructor','toString']){const q=await packet({viec:'mua',id,n:1}),before=read();assert.equal((await call(q)).status,400);assert.deepEqual(read(),before);}});
  await test('committed ACK survives VN month close while uncommitted quote cannot spend',async()=>{now=Date.parse('2026-11-30T16:59:59Z');const committed=await packet({viec:'mua',id:'hlc',n:1});assert.equal((await call(committed)).status,200);const pending=await packet({viec:'mua',id:'hc',n:1}),saved=read();now=Date.parse('2026-11-30T17:00:00Z');const replay=await call(committed);assert.equal(replay.status,200);assert.equal((await replay.json()).npcAck.replayed,true);assert.deepEqual(read(),saved);assert.equal((await call(pending)).status,409);assert.deepEqual(read(),saved);const menu=await(await call({viec:'ds'})).json();assert.equal(menu.mo,false);assert.deepEqual(menu.nv,saved);});
  await test('uncommitted quote from prior event year cannot reopen next November',async()=>{const p=await packet({viec:'mua',id:'hlc',n:1}),before=read();now=Date.parse('2027-11-15T00:00:00Z');assert.equal((await call(p)).status,409);assert.deepEqual(read(),before);const fresh=await packet({viec:'mua',id:'hlc',n:1});assert.equal((await call(fresh)).status,200);});
  await test('storage failure preserves assets and same operation remains usable',async()=>{const p=await packet({viec:'mua',id:'hlc',n:1}),before=read(),batch=DB.batch;DB.batch=async()=>{throw Error('fixture event save failed');};try{await assert.rejects(call(p),/fixture event save failed/);assert.deepEqual(read(),before);}finally{DB.batch=batch;}assert.equal((await call(p)).status,200);});
}finally{Date.now=wall;DB.raw.close();}
console.log(`${passed} event replay checks passed; ${failed} failed`);process.exitCode=failed?1:0;
