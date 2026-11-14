import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {chayCoThu} from '../src/nguyentu.js';
import {npcVang} from '../src/api/npcvang.js';
import {issueNpcOperation} from '../src/npc-operation.js';
import {dat} from '../src/luoi.js';
import V from '../src/do-vang.json';
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'gold-replay','fixture','fixture')");
const env={DB,SESSION_KEY:'isolated-gold-replay-fixture'},read=()=>JSON.parse(row().data),row=()=>DB.raw.prepare('SELECT id,data,ver FROM characters WHERE user_id=1 AND slot=0').get(),save=h=>DB.raw.prepare('UPDATE characters SET data=? WHERE id=?').run(JSON.stringify(h),row().id);
function seed(){DB.raw.exec('DELETE FROM characters');DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').run(JSON.stringify({name:'Gold',lvl:200,gold:3e9,xu:100000,vinhDu:100000,bag:[],equip:{},skills:{},attr:{},viTri:{z:78,x:100,y:100}}));}
const call=body=>chayCoThu({env,nd:{id:1,ten:'gold-replay'},request:new Request('https://fixture',{method:'POST',body:JSON.stringify({o:0,...body})})},npcVang);
async function packet(body){const q=await issueNpcOperation(row(),'vang:'+body.npc,env.SESSION_KEY,read());return {o:0,...body,cid:q.cid,npcToken:q.token};}
function add(k,n=1){const h=read();let left=n;while(left){const take=Math.min(left,99);assert.ok(dat(h.bag,{u:1000000+h.bag.length,k,n:take}));left-=take;}save(h);}
let passed=0,failed=0;async function test(name,fn){try{seed();await fn();passed++;console.log('PASS '+name);}catch(e){failed++;console.log('FAIL '+name+': '+e.message);}}
const shop={npc:'tien-dong',viec:'mua',bo:0,id:V.shopDong.bo[0].mon[0]};
for(const [name,prepare,body] of [
  ['coin shop',()=>{},shop],
  ['honour exchange',()=>{},{npc:'vo-danh',viec:'mua',id:'kt'}],
  ['speaker exchange',()=>add(V.vat_k.loa,2),{npc:'vo-danh',viec:'loa'}],
  ['craft',()=>{add(V.vat_k.manhHK,20);add(V.vat_k.ht10,10);},{npc:'truyen-thuyet',viec:'che',id:V.hkmp[0].mon[0]}],
  ['Vo Danh upgrade',()=>{add('hk:'+V.hkmp[0].mon[0]);add(V.vat_k.manhHK,50);add(V.vat_k.ktThach,100);},{npc:'truyen-thuyet',viec:'nang',u:1000000,id:V.vodanh[0].nhanh[0].mon[0]}],
  ['Can Khon upgrade',()=>{add('hk:'+V.vodanh[0].nhanh[0].mon[0]);add(V.vat_k.lienHoa,3);add(V.vat_k.nhatThach);},{npc:'vo-song',viec:'nang',u:1000000,buoc:'cankhon'}],
])await test(name+' exact lost-ACK replay returns receipt without another mutation',async()=>{
  prepare();const p=await packet(body),first=await call(p);assert.equal(first.status,200,await first.clone().text());const saved=read(),replay=await call(p);assert.equal(replay.status,200,await replay.clone().text());assert.deepEqual(read(),saved);assert.equal((await first.json()).npcAck.replayed,false);assert.equal((await replay.json()).npcAck.replayed,true);
});
await test('all four menus issue family-bound operations with canonical hero',async()=>{for(const npc of ['tien-dong','vo-danh','truyen-thuyet','vo-song']){const r=await call({npc,viec:'ds'});assert.equal(r.status,200);const j=await r.json();assert.equal(j.npcOp.cid,row().id);assert.deepEqual(j.nv,read());}});
await test('missing, forged, foreign CID or cross-NPC token cannot spend assets',async()=>{
  const p=await packet(shop);for(const bad of [{...shop},{...p,npcToken:p.npcToken+'x'},{...p,cid:String(p.cid)},{...p,cid:p.cid+1},{...p,npc:'vo-danh',id:'kt'}]){const before=read();assert.equal((await call(bad)).status,409);assert.deepEqual(read(),before);}
});
await test('changed intent and retired receipt cannot reopen a committed operation',async()=>{
  const p=await packet({npc:'vo-danh',viec:'mua',id:'kt'});assert.equal((await call(p)).status,200);let before=read();assert.equal((await call({...p,viec:'loa'})).status,409);assert.deepEqual(read(),before);
  for(let i=0;i<9;i++){const next=await packet({npc:'vo-danh',viec:'mua',id:'kt'});assert.equal((await call(next)).status,200);}before=read();assert.equal((await call(p)).status,409);assert.deepEqual(read(),before);
});
await test('replay after map and gold change returns current canonical hero',async()=>{
  const p=await packet(shop);assert.equal((await call(p)).status,200);const h=read();h.gold+=77;h.viTri.z=19;save(h);const r=await call(p);assert.equal(r.status,200);assert.deepEqual((await r.json()).nv,h);assert.deepEqual(read(),h);
});
await test('CAS retry reuses the first roll after unrelated gold update',async()=>{
  const p=await packet(shop),batch=DB.batch,rng=Math.random;let first,changed=false;Math.random=()=>.01;
  DB.batch=async commands=>{const update=commands.find(c=>/^UPDATE characters SET data/.test(c._sql));if(update&&!changed){changed=true;first=JSON.parse(update._args[0]).bag.find(b=>b.k==='hk:'+shop.id).d;const h=read();h.gold+=77;save(h);Math.random=()=>.99;}return batch(commands);};
  try{assert.equal((await call(p)).status,200);assert.ok(changed);assert.deepEqual(read().bag.find(b=>b.k==='hk:'+shop.id).d,first);assert.equal(read().gold,3e9+77);assert.equal(read().xu,100000-V.shopDong.bo[0].gia);}finally{DB.batch=batch;Math.random=rng;}
});
await test('failed save leaves quote reusable with no consumed receipt or currency',async()=>{
  const p=await packet(shop),before=read(),batch=DB.batch;DB.batch=async()=>{throw Error('fixture write failed');};try{await assert.rejects(call(p),/fixture write failed/);assert.deepEqual(read(),before);}finally{DB.batch=batch;}assert.equal((await call(p)).status,200);
});
await test('inherited NPC names cannot issue quotes or corrupt the shared receipt state',async()=>{
  for(const npc of ['__proto__','constructor','toString','hasOwnProperty']){const before=read(),menu=await call({npc,viec:'ds'});assert.equal(menu.status,400);assert.equal((await menu.json()).npcOp,undefined);assert.equal((await call({npc,viec:'nang',buoc:'cankhon',u:1})).status,400);assert.deepEqual(read(),before);}assert.equal((await call({npc:'vo-song',viec:'ds'})).status,200);
});
DB.raw.close();console.log(`${passed} gold replay checks passed; ${failed} failed`);process.exitCode=failed?1:0;
