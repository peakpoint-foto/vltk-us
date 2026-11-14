// Host legacy handler with actual local workerd D1. Not HTTP/edge verification.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {chayCoThu,XungDot} from '../src/nguyentu.js';
const runtimePath=process.env.AUDIT_MINIFLARE||'C:/Users/Admin/AppData/Local/npm-cache/_npx/d77349f55c2be1c0/node_modules/miniflare/dist/src/index.js';
const {Miniflare,convertV4MiniflareOptions}=await import(pathToFileURL(runtimePath));
const runtime=new Miniflare(convertV4MiniflareOptions({name:'legacy-cid-audit',modules:true,script:'export default {fetch(){return new Response("local");}}',d1Databases:{DB:'local-legacy'},compatibilityDate:'2026-11-01'}));
try{
 const actual=await runtime.getD1Database('DB');let hook=null,passed=0;
 const DB={batch:c=>actual.batch(c),exec:q=>actual.exec(q),prepare:q=>{const st=actual.prepare(q);if(!/^SELECT (?:id, )?data(?:, ver)? FROM characters WHERE/.test(q))return st;return{bind:(...args)=>{const b=st.bind(...args);return{first:async()=>{const row=await b.first();if(hook){const change=hook;hook=null;await change();}return row;}};}};}};
 await DB.exec('CREATE TABLE characters(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER NOT NULL,slot INTEGER NOT NULL,data TEXT NOT NULL,ver INTEGER NOT NULL DEFAULT 0,sua_luc TEXT,UNIQUE(user_id,slot));');
 const hero=()=>({name:'Original',gold:1000,claims:0,bag:[{u:1,k:'fixture',n:1}]});
 const reset=async()=>{hook=null;await DB.exec('DELETE FROM characters');await DB.prepare('INSERT INTO characters(id,user_id,slot,data) VALUES(1,1,0,?)').bind(JSON.stringify(hero())).run();};
 const read=async()=>JSON.parse((await actual.prepare('SELECT data FROM characters WHERE user_id=1 AND slot=0').first()).data);
 const legacy=async c=>{const row=await c.env.DB.prepare('SELECT data FROM characters WHERE user_id = ? AND slot = ?').bind(1,0).first();if(!row)return new Response('',{status:409});const h=JSON.parse(row.data);h.gold+=7;h.claims++;await c.env.DB.prepare("UPDATE characters SET data = ?, sua_luc = datetime('now') WHERE user_id = ? AND slot = ?").bind(JSON.stringify(h),1,0).run();return new Response('',{status:200});};
 const call=(h=legacy)=>chayCoThu({env:{DB},request:new Request('https://local.invalid')},h),pass=s=>{passed++;console.log('PASS real D1 '+s);};
 for(const ver of [0,7]){await reset();const replacement={...hero(),name:'Replacement',gold:98765};hook=async()=>{await DB.exec('DELETE FROM characters');await DB.prepare('INSERT INTO characters(id,user_id,slot,data,ver) VALUES(2,1,0,?,?)').bind(JSON.stringify(replacement),ver).run();};await assert.rejects(call(),XungDot);assert.deepEqual(await read(),replacement);pass('legacy replacement version'+ver+' blocked');}
 await reset();hook=async()=>{const h=hero();h.gold=777;await DB.prepare('UPDATE characters SET data=?,ver=ver+1 WHERE id=1').bind(JSON.stringify(h)).run();};assert.equal((await call()).status,200);assert.equal((await read()).gold,784);assert.equal((await read()).claims,1);pass('same CID conflict preserves concurrent assets');
 await reset();const results=await Promise.all([call(),call()]);assert.ok(results.every(r=>r.status===200));assert.equal((await read()).gold,1014);assert.equal((await read()).claims,2);pass('competing requests retain both intended additions');
 await reset();let changed=false;const replacement={...hero(),name:'Replacement'};await assert.rejects(call(async c=>{await c.env.DB.prepare('SELECT data FROM characters WHERE user_id = ? AND slot = ?').bind(1,0).first();if(!changed){changed=true;await DB.exec('DELETE FROM characters');await DB.prepare('INSERT INTO characters(id,user_id,slot,data) VALUES(2,1,0,?)').bind(JSON.stringify(replacement)).run();}return legacy(c);}),XungDot);assert.deepEqual(await read(),replacement);pass('same-attempt reread cannot change pinned CID');
 console.log(`${passed} real D1 central CAS checks passed`);
}finally{await runtime.dispose();}
