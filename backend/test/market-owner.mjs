import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {choTroi} from '../src/api/cho.js';
import {chayCoThu} from '../src/nguyentu.js';
import {marketSchema} from '../src/cho-schema.js';
import {GH} from '../src/gioihan.js';
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));
await marketSchema(DB);
DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'buyer','fixture','fixture'),(2,'seller','fixture','fixture')");
const equipment={u:1000000,k:'armor:1',n:1,d:[['life',50]],m:90,expires:2000000000000};
const initial=()=>({name:'Actor',gold:10000,bag:[structuredClone(equipment)],equip:{}});
const read=(uid=1)=>JSON.parse(DB.raw.prepare('SELECT data FROM characters WHERE user_id=? AND slot=0').get(uid).data);
const write=(hero,uid=1)=>DB.raw.prepare('UPDATE characters SET data=? WHERE user_id=?').run(JSON.stringify(hero),uid);
const listing=(uid=2)=>Number(DB.raw.prepare('INSERT INTO cho(user_id,ten,u,n,k,gia,item) VALUES(?,?,?,?,?,?,?)').run(uid,'seller',equipment.u,1,equipment.k,100,JSON.stringify(equipment)).lastInsertRowid);
const call=(body,uid=1)=>chayCoThu({env:{DB},nd:{id:uid,ten:uid===1?'buyer':'seller'},request:new Request('https://local.invalid/api/cho',{method:'POST',body:JSON.stringify({o:0,...body})})},choTroi);
let passed=0,failed=0;
async function test(name,fn){DB.raw.exec('DROP TRIGGER IF EXISTS fail_market;DELETE FROM cho;DELETE FROM characters');for(const uid of [1,2])DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(?,0,?)').run(uid,JSON.stringify(initial()));try{await fn();passed++;console.log('PASS '+name);}catch(e){failed++;console.error('FAIL '+name,e.stack);}}
async function afterRead(body,change){const prepare=DB.prepare;let first=true;DB.prepare=query=>{const st=prepare(query);if(!/^SELECT (?:id, )?data(?:, ver)? FROM characters WHERE/.test(query))return st;return {...st,bind:(...args)=>{const bound=st.bind(...args);return {...bound,first:async()=>{const row=await bound.first();if(first){first=false;change();}return row;}};}};};try{return await call(body);}finally{DB.prepare=prepare;}}
const listingCount=()=>DB.raw.prepare('SELECT COUNT(*) n FROM cho').get().n;
for(const action of ['dinhGia','thuHoi','mua'])for(const version of [0,5])await test(`${action} rejects replacement CID/version${version}`,async()=>{
  const id=action==='dinhGia'?undefined:listing(action==='thuHoi'?1:2);
  const replacement={...initial(),name:'Replacement',gold:777,bag:[{...equipment,d:[['life',5000]],m:150}]};const before=DB.raw.prepare('SELECT * FROM cho').all();
  const response=await afterRead({viec:action,u:equipment.u,n:1,gia:100,id},()=>{DB.raw.exec('DELETE FROM characters WHERE user_id=1');DB.raw.prepare('INSERT INTO characters(user_id,slot,data,ver) VALUES(1,0,?,?)').run(JSON.stringify(replacement),version);});
  assert.equal(response.status,409);assert.deepEqual(read(),replacement);assert.deepEqual(DB.raw.prepare('SELECT * FROM cho').all(),before);assert.equal(read(2).gold,10000);
});
await test('listing retry cannot sell a replacement item with the same local UID',async()=>{const changed={...equipment,d:[['life',5000]],m:150};const response=await afterRead({viec:'dinhGia',u:equipment.u,n:1,gia:100},()=>{const h=read();h.bag=[changed];write(h);});assert.equal(response.status,409);assert.deepEqual(read().bag,[changed]);assert.equal(listingCount(),0);});
await test('listing retry rejects changed stack count rather than another selection',async()=>{const h=read();h.bag=[{u:equipment.u,k:'potion:1',n:3}];write(h);const response=await afterRead({viec:'dinhGia',u:equipment.u,n:1,gia:100},()=>{const current=read();current.bag[0].n=2;write(current);});assert.equal(response.status,409);assert.equal(read().bag[0].n,2);assert.equal(listingCount(),0);});
await test('same CID retry preserves concurrent gold and selected equipment',async()=>{const response=await afterRead({viec:'dinhGia',u:equipment.u,n:1,gia:100},()=>{const h=read();h.gold=777;write(h);});assert.equal(response.status,200);assert.equal(read().gold,777);assert.equal(read().bag.length,0);assert.deepEqual(JSON.parse(DB.raw.prepare('SELECT item FROM cho').get().item),equipment);});
await test('listing and withdrawing preserve all attributes and allocate fresh local UID',async()=>{assert.equal((await call({viec:'dinhGia',u:equipment.u,n:1,gia:100})).status,200);const id=DB.raw.prepare('SELECT id FROM cho').get().id,h=read();h.bag=[{u:equipment.u,k:'potion:1',n:1}];write(h);assert.equal((await call({viec:'thuHoi',id})).status,200);const item=read().bag.find(x=>x.k==='armor:1');assert.deepEqual(item.d,equipment.d);assert.equal(item.expires,equipment.expires);assert.notEqual(item.u,equipment.u);assert.equal(listingCount(),0);});
await test('purchase transfers attributes and conserves seller gold plus configured tax',async()=>{const id=listing(),before=read(2).gold;assert.equal((await call({viec:'mua',id})).status,200);const h=read(),cost=100+Math.floor(100*GH.choTroi.thue/100);assert.equal(h.gold,10000-cost);assert.equal(read(2).gold,before+100);assert.equal(listingCount(),0);assert.equal(h.bag.length,2);assert.equal(new Set(h.bag.map(x=>x.u)).size,2);assert.ok(h.bag.every(x=>JSON.stringify(x.d)===JSON.stringify(equipment.d)));});
await test('listing storage failure preserves original bag',async()=>{DB.raw.exec("CREATE TRIGGER fail_market BEFORE INSERT ON cho BEGIN SELECT RAISE(ABORT,'market insert failure');END");const before=read();await assert.rejects(()=>call({viec:'dinhGia',u:equipment.u,n:1,gia:100}),/market insert failure/);assert.deepEqual(read(),before);assert.equal(listingCount(),0);});
await test('withdrawal character failure preserves escrow listing',async()=>{const id=listing(1),before=read();DB.raw.exec("CREATE TRIGGER fail_market BEFORE UPDATE ON characters BEGIN SELECT RAISE(ABORT,'market hero failure');END");await assert.rejects(()=>call({viec:'thuHoi',id}),/market hero failure/);assert.deepEqual(read(),before);assert.equal(listingCount(),1);});
await test('seller credit failure rolls back buyer debit, item and listing deletion',async()=>{const id=listing(),before=read();DB.raw.exec("CREATE TRIGGER fail_market BEFORE UPDATE ON characters WHEN OLD.user_id=2 BEGIN SELECT RAISE(ABORT,'seller credit failure');END");await assert.rejects(()=>call({viec:'mua',id}),/seller credit failure/);assert.deepEqual(read(),before);assert.equal(read(2).gold,10000);assert.equal(listingCount(),1);});
await test('concurrent purchases settle exactly once',async()=>{const id=listing(),results=await Promise.all([call({viec:'mua',id}),call({viec:'mua',id})]);assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);assert.equal(read().bag.length,2);assert.equal(read(2).gold,10100);assert.equal(read().gold,10000-100-Math.floor(100*GH.choTroi.thue/100));assert.equal(listingCount(),0);});
console.log(`${passed} market ownership checks passed; ${failed} failed`);DB.raw.close();process.exitCode=failed?1:0;
