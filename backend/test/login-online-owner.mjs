import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {chayCoThu} from '../src/nguyentu.js';
import {thuongOnline} from '../src/api/thuongonline.js';
import {thuongDn} from '../src/api/thuongdn.js';
import {ymdVN} from '../src/gio.js';
import {GH} from '../src/gioihan.js';
import {XU,PHI_TIEP} from '../src/dangnhap.js';
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));
DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'rewards','fixture','fixture');CREATE TABLE IF NOT EXISTS thuong_dn(user_id INTEGER PRIMARY KEY,n INTEGER,da TEXT,luc TEXT)");
const hero=()=>({name:'Original',lvl:150,exp:0,xu:100,gold:1000,bag:[{k:'fixture',n:1}],srv:{onl:{ng:ymdVN(),s:3600,da:0,nhan:0}}});
const read=()=>JSON.parse(DB.raw.prepare('SELECT data FROM characters WHERE user_id=1 AND slot=0').get().data);
const call=(fn,body)=>chayCoThu({env:{DB},nd:{id:1},request:new Request('https://local.invalid',{method:'POST',body:JSON.stringify({o:0,...body})})},fn);
let passed=0,failed=0;
async function test(name,fn){DB.raw.exec('DROP TRIGGER IF EXISTS fail_reward;DELETE FROM characters;DELETE FROM thuong_dn');DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').run(JSON.stringify(hero()));try{await fn();passed++;console.log('PASS '+name);}catch(e){failed++;console.error('FAIL '+name,e.stack);}}
async function race(fn,body,change){
  // Replace immediately after the real character read, before either writer.
  const prepare=DB.prepare;let changed=false;
  DB.prepare=query=>{const st=prepare(query);if(!/^SELECT (?:id, )?data(?:, ver)? FROM characters WHERE/.test(query))return st;return {...st,bind:(...args)=>{const bound=st.bind(...args);return {...bound,first:async()=>{const row=await bound.first();if(!changed){changed=true;change();}return row;}};}};};
  try{return await call(fn,body);}finally{DB.prepare=prepare;}}
for(const [label,fn,body] of [['online',thuongOnline,{viec:'nhan'}],['login',thuongDn,{nhan:1}],['paid reset',thuongDn,{chon:'tra'}]]){
  for(const bump of [false,true]) await test(`${label} rejects replacement CID with ${bump?'different':'same'} version`,async()=>{
    if(label==='paid reset')DB.raw.exec("INSERT INTO thuong_dn VALUES(1,43,'',NULL)");
    const replacement={...hero(),name:'Replacement',gold:777,xu:888};
    const before=DB.raw.prepare('SELECT * FROM thuong_dn').get();
    const response=await race(fn,body,()=>{DB.raw.exec('DELETE FROM characters');DB.raw.prepare('INSERT INTO characters(user_id,slot,data,ver) VALUES(1,0,?,?)').run(JSON.stringify(replacement),bump?5:0);});
    assert.equal(response.status,409);assert.deepEqual(read(),replacement);assert.deepEqual(DB.raw.prepare('SELECT * FROM thuong_dn').get(),before);
  });
}
await test('same CID conflict preserves concurrent assets and grants online EXP once',async()=>{const response=await race(thuongOnline,{viec:'nhan'},()=>{const h=read();h.gold=777;DB.raw.prepare('UPDATE characters SET data=? WHERE user_id=1').run(JSON.stringify(h));});assert.equal(response.status,200);const h=read();assert.equal(h.gold,777);assert.equal(h.exp,GH.thuongOnl.exp);assert.equal(h.srv.onl.nhan,1);assert.equal(h.srv.onl.da,GH.thuongOnl.giay);});
await test('concurrent daily claims credit only once',async()=>{const results=await Promise.all([call(thuongDn,{nhan:1}),call(thuongDn,{nhan:1})]);assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);assert.equal(read().xu,100+XU[0]);assert.equal(DB.raw.prepare('SELECT n FROM thuong_dn').get().n,2);});
await test('marker storage failure rolls back login currency',async()=>{DB.raw.exec("CREATE TRIGGER fail_reward BEFORE INSERT ON thuong_dn BEGIN SELECT RAISE(ABORT,'fixture marker failure');END");const before=read();await assert.rejects(()=>call(thuongDn,{nhan:1}),/fixture marker failure/);assert.deepEqual(read(),before);assert.equal(DB.raw.prepare('SELECT COUNT(*) n FROM thuong_dn').get().n,0);});
await test('paid reset debits once and keeps todays claim marker',async()=>{const today=new Date().toISOString().slice(0,10);DB.raw.prepare('INSERT INTO thuong_dn VALUES(1,43,?,NULL)').run(today);assert.equal((await call(thuongDn,{chon:'tra'})).status,200);assert.equal((await call(thuongDn,{chon:'tra'})).status,409);assert.equal((await call(thuongDn,{nhan:1})).status,409);assert.equal(read().xu,100-PHI_TIEP);assert.equal(DB.raw.prepare('SELECT da FROM thuong_dn').get().da,today);});
await test('same CID retry preserves concurrent gold while granting login currency',async()=>{const response=await race(thuongDn,{nhan:1},()=>{const h=read();h.gold=777;DB.raw.prepare('UPDATE characters SET data=? WHERE user_id=1').run(JSON.stringify(h));});assert.equal(response.status,200);assert.equal(read().gold,777);assert.equal(read().xu,100+XU[0]);});
await test('paid reset marker failure rolls back fee and progression',async()=>{DB.raw.exec("INSERT INTO thuong_dn VALUES(1,43,'',NULL);CREATE TRIGGER fail_reward BEFORE UPDATE ON thuong_dn BEGIN SELECT RAISE(ABORT,'fixture marker failure');END");const before=read();await assert.rejects(()=>call(thuongDn,{chon:'tra'}),/fixture marker failure/);assert.deepEqual(read(),before);assert.equal(DB.raw.prepare('SELECT n FROM thuong_dn').get().n,43);});
await test('online storage failure preserves accumulated seconds and EXP',async()=>{DB.raw.exec("CREATE TRIGGER fail_reward BEFORE UPDATE ON characters BEGIN SELECT RAISE(ABORT,'fixture character failure');END");const before=read();await assert.rejects(()=>call(thuongOnline,{viec:'nhan'}),/fixture character failure/);assert.deepEqual(read(),before);});
await test('concurrent online claims cannot spend the same accumulated hour twice',async()=>{const results=await Promise.all([call(thuongOnline,{viec:'nhan'}),call(thuongOnline,{viec:'nhan'})]);assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);assert.equal(read().exp,GH.thuongOnl.exp);assert.equal(read().srv.onl.nhan,1);});
console.log(`${passed} reward owner checks passed; ${failed} failed`);DB.raw.close();process.exitCode=failed?1:0;
