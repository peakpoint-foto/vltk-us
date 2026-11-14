import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {chayCoThu} from '../src/nguyentu.js';
import {phucDuyen} from '../src/api/phucduyen.js';
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));
DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'fuyuan-owner','fixture','fixture')");
const hero=()=>({name:'Original',lvl:50,gold:1000,bag:[{u:1,k:'fixture',n:1}],pd:{diem:3},srv:{fy:{s:7200,da:0,ng:0,ln:0}}});
const read=()=>JSON.parse(DB.raw.prepare('SELECT data FROM characters WHERE user_id=1 AND slot=0').get().data);
const call=(body={viec:'nhan'})=>chayCoThu({env:{DB},nd:{id:1},request:new Request('https://local.invalid',{method:'POST',body:JSON.stringify({o:0,...body})})},phucDuyen);
let passed=0,failed=0;
async function test(name,fn){DB.raw.exec('DROP TRIGGER IF EXISTS fail_fy;DELETE FROM characters');DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').run(JSON.stringify(hero()));try{await fn();passed++;console.log('PASS '+name);}catch(e){failed++;console.log('FAIL '+name+': '+e.message);}}
async function race(change){const prepare=DB.prepare;let changed=false;DB.prepare=query=>{const st=prepare(query);if(!/^SELECT (?:id, )?data(?:, ver)? FROM characters WHERE/.test(query))return st;return{...st,bind:(...args)=>{const bound=st.bind(...args);return{...bound,first:async()=>{const row=await bound.first();if(!changed){changed=true;change();}return row;}};}};};try{return await call();}finally{DB.prepare=prepare;}}
for(const ver of [0,7])await test('replacement CID version'+ver+' cannot receive old request or lose assets',async()=>{const replacement={...hero(),name:'Replacement',gold:98765,bag:[{u:77,k:'replacement',n:3}]};const response=await race(()=>{DB.raw.exec('DELETE FROM characters');DB.raw.prepare('INSERT INTO characters(user_id,slot,data,ver) VALUES(1,0,?,?)').run(JSON.stringify(replacement),ver);});assert.equal(response.status,409);assert.deepEqual(read(),replacement);});
await test('same CID retry preserves concurrent money and items',async()=>{const r=await race(()=>{const h=read();h.gold=777;h.bag.push({u:2,k:'concurrent',n:1});DB.raw.prepare('UPDATE characters SET data=? WHERE user_id=1 AND slot=0').run(JSON.stringify(h));});assert.equal(r.status,200);const h=read();assert.equal(h.gold,777);assert.equal(h.bag.length,2);assert.equal(h.pd.diem,5);assert.equal(h.srv.fy.da,7200);assert.equal(h.srv.fy.ln,1);});
await test('concurrent claims consume one time balance once',async()=>{const responses=await Promise.all([call(),call()]);assert.deepEqual(responses.map(r=>r.status).sort(),[200,409]);assert.equal(read().pd.diem,5);assert.equal(read().srv.fy.da,7200);});
await test('write failure preserves time balance points money and items',async()=>{DB.raw.exec("CREATE TRIGGER fail_fy BEFORE UPDATE ON characters BEGIN SELECT RAISE(ABORT,'fixture fuyuan failure');END");const before=read();await assert.rejects(call(),/fixture fuyuan failure/);assert.deepEqual(read(),before);});
await test('read-only menu and shop do not consume or persist time',async()=>{const before=read();for(const viec of ['mo','xem','about','shop'])assert.equal((await call({viec})).status,200);assert.deepEqual(read(),before);});
console.log(`${passed} fuyuan identity checks passed; ${failed} failed`);DB.raw.close();process.exitCode=failed?1:0;
