// Host handler plus actual local workerd D1; not authenticated HTTP or edge proof.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {chayCoThu} from '../src/nguyentu.js';
import {tayTuy} from '../src/api/taytuy.js';
const runtimePath=process.env.AUDIT_MINIFLARE||(process.env.AUDIT_TOOL_MODULES?process.env.AUDIT_TOOL_MODULES+'/miniflare/dist/src/index.js':'C:/Users/Admin/AppData/Local/npm-cache/_npx/d77349f55c2be1c0/node_modules/miniflare/dist/src/index.js');
const {Miniflare,convertV4MiniflareOptions}=await import(pathToFileURL(runtimePath));
const runtime=new Miniflare(convertV4MiniflareOptions({name:'reset-atomic-audit',modules:true,script:'export default {fetch(){return new Response("local");}}',d1Databases:{DB:'local-reset'},compatibilityDate:'2026-11-01'}));
try{
 const actual=await runtime.getD1Database('DB');let hook=null,passed=0;
 const DB={batch:c=>actual.batch(c),exec:q=>actual.exec(q),prepare:q=>{const st=actual.prepare(q);if(!/^SELECT (?:id, )?data(?:, ver)? FROM characters WHERE/.test(q))return st;return{bind:(...args)=>{const b=st.bind(...args);return{first:async()=>{const row=await b.first();if(hook){const change=hook;hook=null;await change();}return row;}};}};}};
 await DB.exec('CREATE TABLE characters(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER NOT NULL,slot INTEGER NOT NULL,data TEXT NOT NULL,ver INTEGER NOT NULL DEFAULT 0,sua_luc TEXT,UNIQUE(user_id,slot)); CREATE TABLE chan_nt(x INTEGER NOT NULL);');
 const DDL='CREATE TABLE tay_tuy(user_id INTEGER NOT NULL,slot INTEGER NOT NULL,so_lan INTEGER NOT NULL DEFAULT 0,luc TEXT,PRIMARY KEY(user_id,slot))';
 const hero=()=>({name:'Original',lvl:60,gold:1000,bag:[{u:1,k:'fixture',n:1}],viTri:{z:242,x:7272,y:4224},attr:{str:4,dex:3,vit:2,eng:1},pts:5,skills:{709:3},skPts:2});
 const reset=async()=>{hook=null;await DB.exec('DROP TRIGGER IF EXISTS fail_reset;DROP TRIGGER IF EXISTS ignore_reset;DROP TABLE IF EXISTS tay_tuy;DELETE FROM characters');await DB.prepare('INSERT INTO characters(id,user_id,slot,data) VALUES(1,1,0,?)').bind(JSON.stringify(hero())).run();};
 const read=async()=>JSON.parse((await actual.prepare('SELECT data FROM characters WHERE user_id=1 AND slot=0').first()).data);
 const count=async()=>{if(!await actual.prepare("SELECT name FROM sqlite_master WHERE name='tay_tuy'").first())return 0;return(await actual.prepare('SELECT so_lan FROM tay_tuy WHERE user_id=1 AND slot=0').first())?.so_lan??0;};
 const call=(viec='tayAttr')=>chayCoThu({env:{DB},nd:{id:1},request:new Request('https://local.invalid',{method:'POST',body:JSON.stringify({o:0,viec})})},tayTuy);
 const pass=name=>{passed++;console.log('PASS real D1 '+name);};
 await reset();assert.equal((await call()).status,200);assert.equal((await read()).pts,15);assert.equal(await count(),1);pass('first reset declares history and commits points/count');
 for(const viec of ['tayAttr','vao','roi2'])for(const ver of [0,7]){await reset();const replacement={...hero(),name:'Replacement',gold:98765,pts:99};hook=async()=>{await DB.exec('DELETE FROM characters');await DB.prepare('INSERT INTO characters(id,user_id,slot,data,ver) VALUES(2,1,0,?,?)').bind(JSON.stringify(replacement),ver).run();};assert.equal((await call(viec)).status,409);assert.deepEqual(await read(),replacement);assert.equal(await count(),0);pass(viec+' replacement version'+ver);}
 await reset();hook=async()=>{const h=hero();h.gold=777;await DB.prepare('UPDATE characters SET data=?,ver=ver+1 WHERE id=1').bind(JSON.stringify(h)).run();};assert.equal((await call()).status,200);assert.equal((await read()).gold,777);assert.equal(await count(),1);pass('same CID conflict counts only committed reset');
 await reset();await DB.exec("CREATE TRIGGER fail_reset BEFORE UPDATE ON characters BEGIN SELECT RAISE(ABORT,'runtime hero failure');END;");await assert.rejects(call(),/runtime hero failure/);assert.deepEqual(await read(),hero());assert.equal(await count(),0);pass('hero failure leaves no history count');
 await reset();await DB.exec(DDL);await DB.exec("CREATE TRIGGER fail_reset BEFORE INSERT ON tay_tuy BEGIN SELECT RAISE(ABORT,'runtime counter failure');END;");await assert.rejects(call(),/runtime counter failure/);assert.deepEqual(await read(),hero());assert.equal(await count(),0);pass('counter failure rolls back points');
 await reset();await DB.exec(DDL);await DB.exec("CREATE TRIGGER ignore_reset BEFORE INSERT ON tay_tuy BEGIN SELECT RAISE(IGNORE);END;");await assert.rejects(call());assert.deepEqual(await read(),hero());assert.equal(await count(),0);pass('ignored counter cannot publish points');
 await reset();const both=await Promise.all([call(),call()]);assert.ok(both.every(r=>r.status===200));assert.equal((await read()).pts,15);assert.equal(await count(),2);pass('concurrent resets conserve points and count two commits');
 await reset();assert.equal((await call('vao')).status,200);assert.equal((await read()).viTri.z,242);assert.equal((await call('roi2')).status,200);assert.equal((await read()).viTri.z,53);assert.equal(await count(),0);pass('travel writes retain normal destination contract');
 console.log(`${passed} real D1 reset checks passed`);
}finally{await runtime.dispose();}
