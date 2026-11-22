// Host handler with real local workerd D1; not an HTTP/edge deployment test.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {chayCoThu} from '../src/nguyentu.js';
import {phucDuyen} from '../src/api/phucduyen.js';
const runtimePath=process.env.AUDIT_MINIFLARE||(process.env.AUDIT_TOOL_MODULES?process.env.AUDIT_TOOL_MODULES+'/miniflare/dist/src/index.js':'C:/Users/Admin/AppData/Local/npm-cache/_npx/d77349f55c2be1c0/node_modules/miniflare/dist/src/index.js');
const {Miniflare,convertV4MiniflareOptions}=await import(pathToFileURL(runtimePath));
const runtime=new Miniflare(convertV4MiniflareOptions({name:'fuyuan-owner-audit',modules:true,script:'export default {fetch(){return new Response("local");}}',d1Databases:{DB:'local-fuyuan'},compatibilityDate:'2026-11-01'}));
try{
 const actual=await runtime.getD1Database('DB');let hook=null;
 const DB={batch:commands=>actual.batch(commands),exec:q=>actual.exec(q),prepare:q=>{const st=actual.prepare(q);if(!/^SELECT (?:id, )?data(?:, ver)? FROM characters WHERE/.test(q))return st;return{bind:(...args)=>{const bound=st.bind(...args);return{first:async()=>{const row=await bound.first();if(hook){const change=hook;hook=null;await change();}return row;}};}};}};
 await DB.exec('CREATE TABLE characters(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER NOT NULL,slot INTEGER NOT NULL,data TEXT NOT NULL,ver INTEGER NOT NULL DEFAULT 0,sua_luc TEXT,UNIQUE(user_id,slot)); CREATE TABLE chan_nt(x INTEGER NOT NULL);');
 const hero=()=>({name:'Original',gold:1000,bag:[{u:1,k:'fixture',n:1}],pd:{diem:3},srv:{fy:{s:7200,da:0,ng:0,ln:0}}});
 const reset=async()=>{hook=null;await DB.exec('DROP TRIGGER IF EXISTS fail_fy;DELETE FROM characters');await DB.prepare('INSERT INTO characters(id,user_id,slot,data) VALUES(1,1,0,?)').bind(JSON.stringify(hero())).run();};
 const read=async()=>JSON.parse((await actual.prepare('SELECT data FROM characters WHERE user_id=1 AND slot=0').first()).data);
 const call=()=>chayCoThu({env:{DB},nd:{id:1},request:new Request('https://local.invalid',{method:'POST',body:JSON.stringify({o:0,viec:'nhan'})})},phucDuyen);
 for(const ver of [0,7]){await reset();const replacement={...hero(),name:'Replacement',gold:98765};hook=async()=>{await DB.exec('DELETE FROM characters');await DB.prepare('INSERT INTO characters(id,user_id,slot,data,ver) VALUES(2,1,0,?,?)').bind(JSON.stringify(replacement),ver).run();};assert.equal((await call()).status,409);assert.deepEqual(await read(),replacement);console.log('PASS real D1 replacement CID version'+ver+' preserves new assets');}
 await reset();hook=async()=>{const h=hero();h.gold=777;await DB.prepare('UPDATE characters SET data=?,ver=ver+1 WHERE id=1').bind(JSON.stringify(h)).run();};assert.equal((await call()).status,200);assert.equal((await read()).gold,777);assert.equal((await read()).pd.diem,5);console.log('PASS real D1 same CID retry retains concurrent assets');
 await reset();const results=await Promise.all([call(),call()]);assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);assert.equal((await read()).pd.diem,5);assert.equal((await read()).srv.fy.da,7200);console.log('PASS real D1 concurrent claims consume time once');
 await reset();const before=await read();await DB.exec("CREATE TRIGGER fail_fy BEFORE UPDATE ON characters BEGIN SELECT RAISE(ABORT,'runtime fuyuan failure');END;");await assert.rejects(call(),/runtime fuyuan failure/);assert.deepEqual(await read(),before);console.log('PASS real D1 failed batch preserves full character');
 console.log('5 real D1 fuyuan identity checks passed');
}finally{await runtime.dispose();}
