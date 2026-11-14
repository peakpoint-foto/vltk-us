import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {chayCoThu} from '../src/nguyentu.js';
import {npcHang} from '../src/api/npchang.js';
import {dat} from '../src/luoi.js';
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'hang-replay','fixture','fixture')");
const env={DB,SESSION_KEY:'isolated-hang-replay'},row=()=>DB.raw.prepare('SELECT id,data,ver FROM characters WHERE user_id=1 AND slot=0').get(),read=()=>JSON.parse(row().data),points=()=>DB.raw.prepare('SELECT diem FROM tong_kim WHERE user_id=1 AND slot=0').get().diem;
function seed(){DB.raw.exec('DELETE FROM characters');DB.raw.exec('DELETE FROM tong_kim');DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').run(JSON.stringify({name:'Hang',lvl:100,gold:3000000,bag:[],pd:{diem:30000},equip:{},skills:{},attr:{},viTri:{z:78,x:100,y:100}}));DB.raw.exec('INSERT INTO tong_kim(user_id,slot,diem) VALUES(1,0,3000)');}
const save=h=>DB.raw.prepare('UPDATE characters SET data=? WHERE id=?').run(JSON.stringify(h),row().id),call=b=>chayCoThu({env,nd:{id:1,ten:'hang-replay'},request:new Request('https://fixture',{method:'POST',body:JSON.stringify({o:0,...b})})},npcHang);
async function packet(body){const menu=await call({npc:body.npc,viec:'ds'});assert.equal(menu.status,200);const q=(await menu.json()).npcOp??{cid:row().id,token:'baseline-no-quote'};return {o:0,...body,cid:q.cid,npcToken:q.token};}
function add(k,n){const h=read();while(n){const take=Math.min(n,99);assert.ok(dat(h.bag,{u:1000000+h.bag.length,k,n:take}));n-=take;}save(h);}
const state=()=>({hero:read(),tk:points()});
let passed=0,failed=0;async function test(name,fn){try{seed();await fn();passed++;console.log('PASS '+name);}catch(e){failed++;console.log('FAIL '+name+': '+e.message);}}
for(const [name,prepare,body] of [
  ['buy',()=>{},{npc:'thao-duoc',viec:'mua',k:'ms:9001',n:1}],
  ['sell',()=>add('ms:9002',3),{npc:'thao-duoc',viec:'ban',k:'ms:9002',n:1}],
  ['craft',()=>{add('ms:9003',400);add('ms:9004',600);add('ms:9005',200);},{npc:'tuy-tien',viec:'ghep',id:'bau-ruou'}],
  ['Tong Kim',()=>{},{npc:'duoc-su',viec:'doi',ra:'ms:9007'}],
  ['Phuc Duyen',()=>{},{npc:'nong-dan',viec:'doi',ra:'ms:9008'}],
])await test(name+' exact replay preserves all assets and returns ACK',async()=>{prepare();const p=await packet(body),a=await call(p);assert.equal(a.status,200,await a.clone().text());const saved=state(),b=await call(p);assert.equal(b.status,200,await b.clone().text());assert.deepEqual(state(),saved);assert.equal((await a.json()).npcAck.replayed,false);assert.equal((await b.json()).npcAck.replayed,true);});
await test('all menus issue family-bound quote and canonical hero; inherited names fail',async()=>{for(const npc of ['thao-duoc','tuy-tien','duoc-su','nong-dan']){const r=await call({npc,viec:'ds'});assert.equal(r.status,200);const j=await r.json();assert.equal(j.npcOp.cid,row().id);assert.deepEqual(j.nv,read());}for(const npc of ['__proto__','constructor','toString'])assert.equal((await call({npc,viec:'ds'})).status,400);});
await test('malformed slots, missing identity, foreign CID and cross-NPC quote never write',async()=>{const p=await packet({npc:'thao-duoc',viec:'mua',k:'ms:9001',n:1});for(const o of [.5,4294967296,'0']){const before=state();assert.equal((await call({...p,o})).status,400);assert.deepEqual(state(),before);}for(const bad of [{npc:'thao-duoc',viec:'mua',k:'ms:9001'},{...p,cid:p.cid+1},{...p,npc:'nong-dan',viec:'doi',ra:'ms:9008'}]){const before=state();assert.equal((await call(bad)).status,409);assert.deepEqual(state(),before);}});
await test('Tong Kim SQL failure rolls back hero, item and receipt as one transaction',async()=>{const p=await packet({npc:'duoc-su',viec:'doi',ra:'ms:9007'}),before=state();DB.raw.exec("CREATE TRIGGER fail_tk BEFORE UPDATE ON tong_kim BEGIN SELECT RAISE(ABORT,'fixture point failure'); END");try{await assert.rejects(call(p),/fixture point failure/);assert.deepEqual(state(),before);}finally{DB.raw.exec('DROP TRIGGER fail_tk');}assert.equal((await call(p)).status,200);});
await test('concurrent external point spend cannot leave item or consumed receipt',async()=>{const p=await packet({npc:'duoc-su',viec:'doi',ra:'ms:9007'}),before=read(),batch=DB.batch;let changed=false;DB.batch=async commands=>{if(!changed&&commands.some(c=>/^UPDATE tong_kim/.test(c._sql))){changed=true;DB.raw.exec('UPDATE tong_kim SET diem=0');}return batch(commands);};try{assert.equal((await call(p)).status,409);assert.ok(changed);assert.deepEqual(read(),before);assert.equal(points(),0);}finally{DB.batch=batch;}});
await test('large valid Tong Kim balance is not truncated to signed32',async()=>{DB.raw.exec('UPDATE tong_kim SET diem=3000000000');const p=await packet({npc:'duoc-su',viec:'doi',ra:'ms:9007'});assert.equal((await call(p)).status,200);assert.equal(points(),2999999500);});
await test('old committed request replays after map and gold change but changed intent fails',async()=>{const p=await packet({npc:'thao-duoc',viec:'mua',k:'ms:9001',n:1});assert.equal((await call(p)).status,200);const h=read();h.viTri.z=19;h.gold+=77;save(h);const replay=await call(p);assert.equal(replay.status,200);assert.deepEqual((await replay.json()).nv,h);const before=state();assert.equal((await call({...p,n:2})).status,409);assert.deepEqual(state(),before);});
DB.raw.close();console.log(`${passed} goods replay checks passed; ${failed} failed`);process.exitCode=failed?1:0;
