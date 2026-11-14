import assert from 'node:assert/strict';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {chayCoThu,XungDot} from '../src/nguyentu.js';
import {tuLam} from '../src/api/tulam.js';
let runtime,actual;
if(process.env.AUDIT_REAL_D1==='1'){
 const {Miniflare,convertV4MiniflareOptions}=await import(pathToFileURL(process.env.AUDIT_MINIFLARE||'C:/Users/Admin/AppData/Local/npm-cache/_npx/d77349f55c2be1c0/node_modules/miniflare/dist/src/index.js'));
 runtime=new Miniflare(convertV4MiniflareOptions({name:'tulam-unlock-audit',modules:true,script:'export default{fetch(){return new Response("local")}}',d1Databases:{DB:'local-unlock'},compatibilityDate:'2026-11-01'}));actual=await runtime.getD1Database('DB');
 await actual.exec('CREATE TABLE users(id INTEGER PRIMARY KEY,ten TEXT,muoi TEXT,bam TEXT);CREATE TABLE characters(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER NOT NULL,slot INTEGER NOT NULL,data TEXT NOT NULL,ver INTEGER NOT NULL DEFAULT 0,sua_luc TEXT,UNIQUE(user_id,slot));CREATE TABLE chan_nt(x INTEGER NOT NULL);');
 await actual.prepare('CREATE TRIGGER characters_ver AFTER UPDATE OF data ON characters WHEN NEW.ver=OLD.ver BEGIN UPDATE characters SET ver=OLD.ver+1 WHERE id=NEW.id;END').run();
}else actual=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));
let hook=null;
const DB={exec:q=>actual.exec(q),batch:c=>actual.batch(c),prepare:q=>{const st=actual.prepare(q);if(!/^SELECT (?:id, )?data(?:, ver)? FROM characters WHERE/.test(q))return st;return{bind:(...args)=>{const b=st.bind(...args);return{first:async()=>{const row=await b.first();if(hook){const change=hook;hook=null;await change();}return row;}};}};}};
const DDL='CREATE TABLE IF NOT EXISTS tu_lam(user_id INTEGER NOT NULL,slot INTEGER NOT NULL,ngay TEXT NOT NULL,loai TEXT NOT NULL,gia INTEGER NOT NULL,luc TEXT,PRIMARY KEY(user_id,slot,loai,ngay))';
const hero=()=>({name:'Original',lvl:60,xu:100,gold:1000,bag:[{u:1,k:'fixture',n:1}]});
const read=async()=>JSON.parse((await actual.prepare('SELECT data FROM characters WHERE user_id=1 AND slot=0').first()).data);
const count=async()=>Number((await actual.prepare('SELECT COUNT(*) AS n FROM tu_lam').first()).n);
const call=async(loai='dt',viec='mo')=>{try{return await chayCoThu({env:{DB},nd:{id:1},request:new Request('https://local.invalid',{method:'POST',body:JSON.stringify({o:0,viec,loai})})},tuLam);}catch(e){if(e instanceof XungDot)return new Response('',{status:409});throw e;}};
let passed=0,failed=0;
try{
 await actual.prepare("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'unlock-owner','fixture','fixture')").run();
 async function test(name,fn){hook=null;await actual.exec('DROP TRIGGER IF EXISTS fail_unlock;DROP TRIGGER IF EXISTS ignore_unlock;DELETE FROM characters;'+DDL+';DELETE FROM tu_lam');await actual.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').bind(JSON.stringify(hero())).run();try{await fn();passed++;console.log('PASS '+name);}catch(e){failed++;console.log('FAIL '+name+': '+e.message);}}
 for(const type of ['dt','st'])for(const ver of [0,7])await test(type+' replacement CID version'+ver+' preserves currency/history',async()=>{const replacement={...hero(),name:'Replacement',xu:999};hook=async()=>{await actual.exec('DELETE FROM characters');await actual.prepare('INSERT INTO characters(user_id,slot,data,ver) VALUES(1,0,?,?)').bind(JSON.stringify(replacement),ver).run();};assert.equal((await call(type)).status,409);assert.deepEqual(await read(),replacement);assert.equal(await count(),0);});
 await test('history failure rolls back Xu and unlock flag',async()=>{const before=await read();await actual.prepare("CREATE TRIGGER fail_unlock BEFORE INSERT ON tu_lam BEGIN SELECT RAISE(ABORT,'fixture history failure');END").run();await assert.rejects(call(),/fixture history failure/);assert.deepEqual(await read(),before);assert.equal(await count(),0);});
 await test('ignored history cannot publish debit',async()=>{await actual.prepare("CREATE TRIGGER ignore_unlock BEFORE INSERT ON tu_lam BEGIN SELECT RAISE(IGNORE);END").run();const before=await read();assert.equal((await call()).status,409);assert.deepEqual(await read(),before);assert.equal(await count(),0);});
 await test('character failure cannot create unlock history',async()=>{const before=await read();await actual.prepare("CREATE TRIGGER fail_unlock BEFORE UPDATE ON characters BEGIN SELECT RAISE(ABORT,'fixture hero failure');END").run();await assert.rejects(call(),/fixture hero failure/);assert.deepEqual(await read(),before);assert.equal(await count(),0);});
 await test('same CID retry preserves concurrent money and charges once',async()=>{hook=async()=>{const h=hero();h.gold=777;await actual.prepare('UPDATE characters SET data=? WHERE user_id=1 AND slot=0').bind(JSON.stringify(h)).run();};assert.equal((await call()).status,200);assert.equal((await read()).gold,777);assert.equal((await read()).xu,90);assert.equal(await count(),1);});
 await test('competing unlocks spend one fee',async()=>{const r=await Promise.all([call(),call()]);assert.ok(r.every(x=>x.status===200));assert.equal((await read()).xu,90);assert.equal(await count(),1);});
 await test('two unlock types retain fees and repeat without spending again',async()=>{assert.equal((await call('dt')).status,200);assert.equal((await call('st')).status,200);assert.equal((await call('dt')).status,200);assert.equal((await call('st')).status,200);assert.equal((await read()).xu,85);assert.equal(await count(),2);assert.deepEqual((await read()).bag,hero().bag);});
 await test('insufficient Xu leaves all state untouched',async()=>{const h=hero();h.xu=4;await actual.prepare('UPDATE characters SET data=? WHERE user_id=1 AND slot=0').bind(JSON.stringify(h)).run();assert.equal((await call('st')).status,409);assert.deepEqual(await read(),h);assert.equal(await count(),0);});
 await test('fresh database first unlock declares history and succeeds',async()=>{await actual.exec('DROP TABLE tu_lam');assert.equal((await call()).status,200);assert.equal((await read()).xu,90);assert.equal(await count(),1);});
 console.log(`${passed} ${runtime?'real D1':'strict SQLite'} paid unlock checks passed; ${failed} failed`);process.exitCode=failed?1:0;
}finally{if(runtime)await runtime.dispose();else actual.raw.close();}
