import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {chayCoThu,envNT,XungDot} from '../src/nguyentu.js';
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));
DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'legacy-owner','fixture','fixture')");
const hero=()=>({name:'Original',gold:1000,bag:[{u:1,k:'fixture',n:1}],claims:0});
const read=()=>JSON.parse(DB.raw.prepare('SELECT data FROM characters WHERE user_id=1 AND slot=0').get().data);
const SELECT='SELECT data FROM characters WHERE user_id = ? AND slot = ?';
const UPDATE="UPDATE characters SET data = ?, sua_luc = datetime('now') WHERE user_id = ? AND slot = ?";
const call=(handler)=>chayCoThu({env:{DB},request:new Request('https://local.invalid',{method:'POST',body:'{}'})},handler);
const legacy=async c=>{const row=await c.env.DB.prepare(SELECT).bind(1,0).first();if(!row)return new Response('',{status:409});const h=JSON.parse(row.data);h.claims++;h.gold+=7;await c.env.DB.prepare(UPDATE).bind(JSON.stringify(h),1,0).run();return new Response('',{status:200});};
let passed=0,failed=0;
async function test(name,fn){DB.raw.exec('DELETE FROM characters');DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').run(JSON.stringify(hero()));try{await fn();passed++;console.log('PASS '+name);}catch(e){failed++;console.log('FAIL '+name+': '+e.message);}}
async function race(handler,change){const prepare=DB.prepare;let changed=false;DB.prepare=q=>{const st=prepare(q);if(!/^SELECT (?:id, )?data(?:, ver)? FROM characters WHERE/.test(q))return st;return{...st,bind:(...args)=>{const b=st.bind(...args);return{...b,first:async()=>{const row=await b.first();if(!changed){changed=true;change();}return row;}};}};};try{return await call(handler);}finally{DB.prepare=prepare;}}
for(const ver of [0,7])await test('central legacy writer rejects replacement CID version'+ver,async()=>{const replacement={...hero(),name:'Replacement',gold:98765};await assert.rejects(race(legacy,()=>{DB.raw.exec('DELETE FROM characters');DB.raw.prepare('INSERT INTO characters(user_id,slot,data,ver) VALUES(1,0,?,?)').run(JSON.stringify(replacement),ver);}),XungDot);assert.deepEqual(read(),replacement);});
await test('same CID retry preserves concurrent assets and applies mutation once',async()=>{let attempts=0;const r=await race(async c=>{attempts++;return legacy(c);},()=>{const h=read();h.gold=777;h.bag.push({u:2,k:'concurrent',n:2});DB.raw.prepare('UPDATE characters SET data=? WHERE user_id=1 AND slot=0').run(JSON.stringify(h));});assert.equal(r.status,200);assert.equal(attempts,2);assert.equal(read().gold,784);assert.equal(read().claims,1);assert.equal(read().bag.length,2);});
await test('competing legacy requests preserve both legitimate additions',async()=>{const results=await Promise.all([call(legacy),call(legacy)]);assert.ok(results.every(r=>r.status===200));assert.equal(read().gold,1014);assert.equal(read().claims,2);});
await test('reread in the same attempt cannot retarget the request to a replacement',async()=>{const replacement={...hero(),name:'Replacement',gold:98765};let replaced=false;await assert.rejects(call(async c=>{await c.env.DB.prepare(SELECT).bind(1,0).first();if(!replaced){replaced=true;DB.raw.exec('DELETE FROM characters');DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').run(JSON.stringify(replacement));}return legacy(c);}),XungDot);assert.deepEqual(read(),replacement);});
await test('version metadata stays numeric and sequential writes use refreshed version',async()=>{const env=envNT({DB});await env.DB.prepare(SELECT).bind(1,0).first();assert.equal(typeof env.DB._ver.get('1:0'),'number');for(let i=1;i<=2;i++){const h=read();h.claims=i;await env.DB.prepare(UPDATE).bind(JSON.stringify(h),1,0).run();}assert.equal(read().claims,2);});
await test('request intent map is shared with explicit ownership handlers',async()=>{let pin;await call(async c=>{const row=await c.env.DB.prepare(SELECT).bind(1,0).first();pin=c.characterIntent.get('1:0');assert.equal(pin,row.id);return new Response('ok');});assert.equal(pin,DB.raw.prepare('SELECT id FROM characters').get().id);});
console.log(`${passed} central CAS identity checks passed; ${failed} failed`);DB.raw.close();process.exitCode=failed?1:0;
