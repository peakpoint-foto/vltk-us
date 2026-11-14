import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {chayCoThu} from '../src/nguyentu.js';
import {npcCongTrang} from '../src/api/npccongtrang.js';
import {dat} from '../src/luoi.js';
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'tinsu-replay','fixture','fixture')");
const env={DB,SESSION_KEY:'isolated-tinsu-replay'},row=()=>DB.raw.prepare('SELECT id,data,ver FROM characters WHERE user_id=1 AND slot=0').get(),read=()=>JSON.parse(row().data),save=h=>DB.raw.prepare('UPDATE characters SET data=? WHERE id=?').run(JSON.stringify(h),row().id);
function seed(){DB.raw.exec('DELETE FROM characters');DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').run(JSON.stringify({name:'TinSu',lvl:100,gold:1000,tinSu:100000,bag:[],equip:{},skills:{},attr:{},viTri:{z:78,x:100,y:100}}));}
const call=b=>chayCoThu({env,nd:{id:1,ten:'tinsu-replay'},request:new Request('https://fixture',{method:'POST',body:JSON.stringify({o:0,npc:'tin-su',...b})})},npcCongTrang);
async function packet(body){const menu=await call({viec:'ds'});assert.equal(menu.status,200);const q=(await menu.json()).npcOp??{cid:row().id,token:'baseline-no-quote'};return {o:0,npc:'tin-su',...body,cid:q.cid,npcToken:q.token};}
function add(k,n){const h=read();assert.ok(dat(h.bag,{u:1000000+h.bag.length,k,n}));save(h);}
let passed=0,failed=0;async function test(name,fn){try{seed();await fn();passed++;console.log('PASS '+name);}catch(e){failed++;console.log('FAIL '+name+': '+e.message);}}
for(const [name,prepare,body] of [
  ['purchase',()=>{},{viec:'mua',id:'nhatthach',n:2}],
  ['item exchange',()=>add('ms:26',4),{viec:'doi-vat',k:'ms:26',n:1}],
  ['Ban Co craft',()=>{add('ms:9104',40);add('ms:9103',20);},{viec:'ban-co'}],
])await test(name+' exact replay preserves assets with committed ACK',async()=>{prepare();const p=await packet(body),a=await call(p);assert.equal(a.status,200);const saved=read(),b=await call(p);assert.equal(b.status,200);assert.deepEqual(read(),saved);assert.equal((await a.json()).npcAck.replayed,false);assert.equal((await b.json()).npcAck.replayed,true);});
await test('sell-all replay cannot consume newly received matching items',async()=>{add('ms:26',2);const p=await packet({viec:'doi-vat',k:'ms:26'});assert.equal((await call(p)).status,200);add('ms:26',3);const saved=read(),r=await call(p);assert.equal(r.status,200);assert.deepEqual(read(),saved);assert.deepEqual((await r.json()).nv,saved);});
await test('menu quote binds CID; missing/forged identity and changed intent cannot write',async()=>{const menu=await(await call({viec:'ds'})).json();assert.equal(menu.npcOp.cid,row().id);assert.deepEqual(menu.nv,read());const p=await packet({viec:'mua',id:'nhatthach',n:1});for(const bad of [{viec:'mua',id:'nhatthach',n:1},{...p,cid:p.cid+1},{...p,npcToken:p.npcToken+'x'}]){const before=read();assert.equal((await call(bad)).status,409);assert.deepEqual(read(),before);}assert.equal((await call(p)).status,200);const saved=read();assert.equal((await call({...p,n:2})).status,409);assert.deepEqual(read(),saved);});
await test('failed save preserves points and same quote can retry',async()=>{const p=await packet({viec:'mua',id:'nhatthach',n:1}),before=read(),batch=DB.batch;DB.batch=async()=>{throw Error('fixture tinsu save failed');};try{await assert.rejects(call(p),/fixture tinsu save failed/);assert.deepEqual(read(),before);}finally{DB.batch=batch;}assert.equal((await call(p)).status,200);});
await test('concurrent exact request pays once; fresh quote permits another purchase',async()=>{const p=await packet({viec:'mua',id:'nhatthach',n:1}),r=await Promise.all([call(p),call(p)]);assert.ok(r.every(x=>x.status===200));assert.equal(read().tinSu,94000);const next=await packet({viec:'mua',id:'nhatthach',n:1});assert.equal((await call(next)).status,200);assert.equal(read().tinSu,88000);});
DB.raw.close();console.log(`${passed} Tin Su replay checks passed; ${failed} failed`);process.exitCode=failed?1:0;
