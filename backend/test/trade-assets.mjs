// Local handler regressions; strict SQLite, not a live D1/HTTP validation.
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { makeStrictDB as makeDB } from './strict-db.mjs';
import { giaoDich } from '../src/api/giaodich.js';
import { chayCoThu } from '../src/nguyentu.js';
import { nhanVat } from '../src/api/nv.js';
const DB=makeDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));
const env={DB};
for(const id of [1,2,3]) await DB.prepare('INSERT INTO users(id,ten,muoi,bam) VALUES(?,?,?,?)').bind(id,'trade'+id,'fixture','fixture').run();
const read=id=>JSON.parse(DB.raw.prepare('SELECT data FROM characters WHERE user_id=?').get(id).data);
const put=(id,bag=[])=>DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(?,0,?)').run(id,JSON.stringify({name:'trade'+id,gold:10000,bag,equip:{}}));
const call=async(id,body)=>{
  const current=DB.raw.prepare('SELECT * FROM giao_dich WHERE a_user=? OR b_user=? ORDER BY id DESC LIMIT 1').get(id,id);
  body={id:current?.id,rev:current?.rev ?? 0,...body};
  const r=await chayCoThu({env,nd:{id,ten:'trade'+id},request:new Request('https://local.invalid',{method:'POST',body:JSON.stringify({o:0,...body})})},giaoDich);
  return {status:r.status,...await r.json()};
};
const open=()=>call(1,{viec:'mo',ten:'trade2'});
const finish=async()=>{await call(1,{viec:'khoa'});await call(2,{viec:'khoa'});await call(1,{viec:'xn'});return call(2,{viec:'xn'});};
let passed=0,failed=0;
async function test(name,fn){DB.raw.exec('DELETE FROM giao_dich; DELETE FROM characters;');put(1);put(2);try{await fn();passed++;console.log('PASS '+name);}catch(e){failed++;console.error('FAIL '+name,e);}}
await test('confirmation without both locks preserves escrow',async()=>{
  await open();await call(1,{viec:'tien',n:100});
  assert.equal((await call(1,{viec:'xn'})).status,409);
  assert.equal((await call(2,{viec:'xn'})).status,409);
  assert.equal(read(1).gold,9900);assert.equal(read(2).gold,10000);
});
await test('trade preserves attributes and receiver-local ID uniqueness',async()=>{
  DB.raw.exec('DELETE FROM characters');
  put(1,[{u:1000000,n:1,k:'armor:1',d:[['life',50]],m:90}]);
  put(2,[{u:1000000,n:1,k:'ms:206'}]);
  await open();await call(1,{viec:'dat',u:1000000,n:1});assert.equal((await finish()).status,200);
  assert.equal(read(2).bag.length,2);assert.equal(new Set(read(2).bag.map(x=>x.u)).size,2);
  assert.deepEqual(read(2).bag.find(x=>x.k==='armor:1').d,[['life',50]]);
});
await test('full receiver retains escrow and gold, cancellation returns exact item',async()=>{
  DB.raw.exec('DELETE FROM characters');
  put(1,[{u:1000000,n:1,k:'armor:1',d:[['life',50]],m:90}]);
  put(2,Array.from({length:60},(_,i)=>({u:i+1,n:1,k:'fixture:'+i,x:i%6,y:Math.floor(i/6)})));
  await open();await call(1,{viec:'dat',u:1000000,n:1});await call(1,{viec:'tien',n:100});
  assert.equal((await finish()).status,409);assert.equal(read(2).gold,10000);
  assert.equal(DB.raw.prepare('SELECT count(*) n FROM giao_dich').get().n,1);
  assert.equal((await call(1,{viec:'huy'})).status,200);
  assert.equal(read(1).gold,10000);assert.deepEqual(read(1).bag[0].d,[['life',50]]);
});
await test('missing refund character cannot destroy escrow',async()=>{
  await open();await call(1,{viec:'tien',n:100});
  DB.raw.exec('DELETE FROM characters WHERE user_id=1');
  assert.equal((await call(2,{viec:'huy'})).status,409);
  assert.equal(DB.raw.prepare('SELECT a_tien FROM giao_dich').get().a_tien,100);
});
await test('offer change clears both locks and confirmations',async()=>{
  await open();await call(1,{viec:'khoa'});await call(2,{viec:'khoa'});await call(1,{viec:'xn'});
  await call(2,{viec:'tien',n:200});
  const g=DB.raw.prepare('SELECT * FROM giao_dich').get();
  assert.deepEqual([g.a_khoa,g.b_khoa,g.a_xn,g.b_xn],[0,0,0,0]);
  assert.equal((await call(1,{viec:'xn'})).status,409);
});
await test('unlock honors client on=0 and clears confirmations',async()=>{
  await open();await call(1,{viec:'khoa'});await call(2,{viec:'khoa'});await call(1,{viec:'xn'});
  await call(1,{viec:'khoa',on:0});
  const g=DB.raw.prepare('SELECT * FROM giao_dich').get();assert.equal(g.a_khoa,0);assert.equal(g.a_xn,0);assert.equal(g.b_xn,0);
});
await test('fractional item counts and nonfinite money are rejected',async()=>{
  await open();assert.equal((await call(1,{viec:'dat',u:1,n:0.5})).status,400);
  assert.equal((await call(1,{viec:'dat',u:1,n:1.5})).status,400);
  assert.equal((await call(1,{viec:'tien',n:'Infinity'})).status,400);
});
await test('escrow refunds original slot and rejects funding from a different slot',async()=>{
  DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,1,?)').run(JSON.stringify({name:'slot1',gold:1000,bag:[],equip:{}}));
  await call(1,{viec:'mo',ten:'trade2',o:1});await call(1,{viec:'tien',n:100,o:1});
  assert.equal((await call(1,{viec:'tien',n:200,o:0})).status,409);
  assert.equal((await call(2,{viec:'huy'})).status,200);
  const h=JSON.parse(DB.raw.prepare('SELECT data FROM characters WHERE user_id=1 AND slot=1').get().data);
  assert.equal(h.gold,1000);assert.equal(read(1).gold,10000);
});
await test('DELETE character with active escrow is blocked atomically',async()=>{
  await open();await call(1,{viec:'tien',n:100});
  const r=await chayCoThu({env,nd:{id:1,ten:'trade1'},p:'/api/nv/0',goc:'nv/0',phuong:'DELETE',request:new Request('https://local.invalid/api/nv/0',{method:'DELETE'})},nhanVat);
  assert.equal(r.status,409);assert.equal(read(1).gold,9900);
});
await test('concurrent invitations share at most one account trade',async()=>{
  put(3);
  const r=await Promise.all([open(),call(3,{viec:'mo',ten:'trade2'})]);
  assert.deepEqual(r.map(x=>x.status).sort(),[200,409]);
  assert.equal(DB.raw.prepare('SELECT count(*) n FROM giao_dich').get().n,1);
});
await test('stale confirmation after an offer changes is rejected',async()=>{
  await open();const previous=DB.raw.prepare('SELECT * FROM giao_dich').get();
  await call(1,{viec:'tien',n:500});await call(1,{viec:'khoa'});await call(2,{viec:'khoa'});
  assert.equal((await call(1,{viec:'xn',id:previous.id,rev:previous.rev??0})).status,409);
  assert.equal(DB.raw.prepare('SELECT a_xn FROM giao_dich').get().a_xn,0);
});
await test('old cancel cannot cancel a replacement trade',async()=>{
  await open();const previous=DB.raw.prepare('SELECT id FROM giao_dich').get().id;
  await call(1,{viec:'huy'});await open();
  assert.equal((await call(1,{viec:'huy',id:previous})).status,409);
  assert.equal(DB.raw.prepare('SELECT count(*) n FROM giao_dich').get().n,1);
});
await test('withdrawing confirmation invalidates replayed positive consent',async()=>{
  await open();await call(1,{viec:'tien',n:500});await call(1,{viec:'khoa'});await call(2,{viec:'khoa'});
  const old=DB.raw.prepare('SELECT id,rev FROM giao_dich').get();
  await call(1,{viec:'xn'});assert.equal((await call(1,{viec:'xn',on:0})).status,200);
  assert.equal((await call(1,{viec:'xn',...old})).status,409);
  await call(2,{viec:'xn'});
  assert.equal(read(2).gold,10000);assert.equal(DB.raw.prepare('SELECT a_xn FROM giao_dich').get().a_xn,0);
});
console.log(`${passed} trade checks passed; ${failed} failed`);process.exit(failed?1:0);
