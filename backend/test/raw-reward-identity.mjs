import assert from 'node:assert/strict';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {chayCoThu,XungDot} from '../src/nguyentu.js';
import {damBaoBang} from '../src/schema.js';
import {maQua} from '../src/api/maqua.js';
import {diemDanh} from '../src/api/diemdanh.js';
import {ruongTb} from '../src/api/ruongtb.js';
import {chestSchema} from '../src/chest-schema.js';
import RUONG from '../src/ruong.json';
let runtime,actual;
if(process.env.AUDIT_REAL_D1==='1'){
 const {Miniflare,convertV4MiniflareOptions}=await import(pathToFileURL(process.env.AUDIT_MINIFLARE||'C:/Users/Admin/AppData/Local/npm-cache/_npx/d77349f55c2be1c0/node_modules/miniflare/dist/src/index.js'));
 runtime=new Miniflare(convertV4MiniflareOptions({name:'raw-rewards-audit',modules:true,script:'export default{fetch(){return new Response("local")}}',d1Databases:{DB:'raw-rewards'},compatibilityDate:'2026-11-01'}));actual=await runtime.getD1Database('DB');
 await actual.exec("CREATE TABLE users(id INTEGER PRIMARY KEY,ten TEXT,muoi TEXT,bam TEXT);CREATE TABLE characters(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER NOT NULL,slot INTEGER NOT NULL,data TEXT NOT NULL,ver INTEGER NOT NULL DEFAULT 0,sua_luc TEXT,UNIQUE(user_id,slot));CREATE TABLE chan_nt(x INTEGER NOT NULL);");
 await actual.prepare('CREATE TRIGGER characters_ver AFTER UPDATE OF data ON characters WHEN NEW.ver=OLD.ver BEGIN UPDATE characters SET ver=OLD.ver+1 WHERE id=NEW.id;END').run();
}else actual=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));
let afterRead=null,beforeBatch=null;const drafts=new WeakMap();
const DB={exec:q=>actual.exec(q),batch:async commands=>{if(beforeBatch){const fn=beforeBatch;beforeBatch=null;await fn(commands);}return actual.batch(commands);},prepare:q=>{const st=actual.prepare(q);if(/^UPDATE characters SET data/.test(q))return{bind:(...args)=>{const b=st.bind(...args);drafts.set(b,{query:q,args});return b;}};if(!/^SELECT (?:id, )?data(?:, ver)? FROM characters WHERE/.test(q))return st;return{bind:(...args)=>{const b=st.bind(...args);return{first:async()=>{const row=await b.first();if(afterRead){const fn=afterRead;afterRead=null;await fn();}return row;}};}};}};
const z=Number(Object.keys(RUONG.cho)[0]),at=RUONG.cho[z][0],env={DB};
const base=()=>({name:'Original',lvl:200,exp:0,gold:1000,xu:0,bag:[],equip:{},skills:{},attr:{},viTri:{z,x:at[0],y:at[1]}});
const read=async()=>JSON.parse((await actual.prepare('SELECT data FROM characters WHERE user_id=1 AND slot=0').first()).data);
const rows=async q=>(await actual.prepare(q).all()).results;
const kinds=[['gift',maQua,{ma:'OWNERTEST'},'ma_qua_dung'],['check-in',diemDanh,{viec:'nhan'},'diem_danh'],['chest',ruongTb,{id:z*100},'ruong_tb']];
const call=async(fn,body)=>{try{return await chayCoThu({env,nd:{id:1,ten:'rewardowner'},request:new Request('https://local.invalid',{method:'POST',body:JSON.stringify({o:0,...body})})},fn);}catch(e){if(e instanceof XungDot)return new Response('',{status:409});throw e;}};
let passed=0,failed=0;
try{
 await damBaoBang(env);await chestSchema(DB);await actual.prepare("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'rewardowner','fixture','fixture')").run();
 async function test(name,fn){afterRead=beforeBatch=null;await actual.exec('DROP TRIGGER IF EXISTS fail_reward;DELETE FROM characters;DELETE FROM ma_qua;DELETE FROM ma_qua_ct;DELETE FROM ma_qua_dung;DELETE FROM diem_danh;DELETE FROM ruong_tb');await actual.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').bind(JSON.stringify(base())).run();await actual.prepare("INSERT INTO ma_qua(ma,toi_da,da_dung,tien,xu) VALUES('OWNERTEST',100,0,123,7)").run();try{await fn();passed++;console.log('PASS '+name);}catch(e){failed++;console.log('FAIL '+name+': '+e.message);}}
 for(const [label,fn,body,marker] of kinds){
  for(const ver of [0,7])await test(label+' replacement CID version'+ver+' preserves assets and markers',async()=>{const replacement={...base(),name:'Replacement',gold:98765};afterRead=async()=>{await actual.exec('DELETE FROM characters');await actual.prepare('INSERT INTO characters(user_id,slot,data,ver) VALUES(1,0,?,?)').bind(JSON.stringify(replacement),ver).run();};assert.equal((await call(fn,body)).status,409);assert.deepEqual(await read(),replacement);assert.equal((await rows('SELECT * FROM '+marker)).length,0);assert.equal((await actual.prepare('SELECT da_dung FROM ma_qua').first()).da_dung,0);});
  await test(label+' competing claims credit once',async()=>{const r=await Promise.all([call(fn,body),call(fn,body)]);assert.deepEqual(r.map(x=>x.status).sort(),[200,409]);assert.equal((await rows('SELECT * FROM '+marker)).length,1);});
  await test(label+' hero failure leaves marker and quota untouched',async()=>{await actual.prepare("CREATE TRIGGER fail_reward BEFORE UPDATE ON characters BEGIN SELECT RAISE(ABORT,'fixture hero failure');END").run();const before=await read();await assert.rejects(call(fn,body),/fixture hero failure/);assert.deepEqual(await read(),before);assert.equal((await rows('SELECT * FROM '+marker)).length,0);assert.equal((await actual.prepare('SELECT da_dung FROM ma_qua').first()).da_dung,0);});
  await test(label+' marker failure rolls back all rewards',async()=>{await actual.prepare("CREATE TRIGGER fail_reward BEFORE INSERT ON "+marker+" BEGIN SELECT RAISE(ABORT,'fixture marker failure');END").run();const before=await read();await assert.rejects(call(fn,body),/fixture marker failure/);assert.deepEqual(await read(),before);assert.equal((await actual.prepare('SELECT da_dung FROM ma_qua').first()).da_dung,0);});
  await test(label+' same CID conflict preserves concurrent assets',async()=>{afterRead=async()=>{const h=base();h.gold=777;h.bag=[{u:99,k:'potion:1',n:1,x:0,y:0}];await actual.prepare('UPDATE characters SET data=? WHERE user_id=1 AND slot=0').bind(JSON.stringify(h)).run();};assert.equal((await call(fn,body)).status,200);assert.ok((await read()).gold>777);assert.ok((await read()).bag.some(b=>b.u===99));assert.equal((await rows('SELECT * FROM '+marker)).length,1);});
 }
 await test('chest retry retains accepted money and item draw on fresh inventory',async()=>{const random=Math.random;let phase=0,first;Math.random=()=>phase?0.99:0;beforeBatch=async commands=>{const update=commands.map(c=>drafts.get(c)).find(c=>c&&/^UPDATE characters SET data/.test(c.query));assert.ok(update,'captured real character draft');first=JSON.parse(update.args[0]);const h=base();h.gold=777;h.bag=[{u:1000000,k:'potion:1',n:1,x:0,y:0}];await actual.prepare('UPDATE characters SET data=? WHERE user_id=1 AND slot=0').bind(JSON.stringify(h)).run();phase=1;};try{assert.equal((await call(ruongTb,{id:z*100})).status,200);const h=await read();assert.equal(h.gold-777,first.gold-1000);const received=h.bag.filter(b=>b.u!==1000000);assert.equal(received.length,1);assert.equal(received[0].k,first.bag[0].k);assert.ok(received[0].u>1000000);assert.notEqual(received[0].u,first.bag[0].u);assert.ok(h.bag.some(b=>b.u===1000000));}finally{Math.random=random;}});
 console.log(`${passed} ${runtime?'real D1':'strict SQLite'} raw reward checks passed; ${failed} failed`);process.exitCode=failed?1:0;
}finally{if(runtime)await runtime.dispose();else actual.raw.close();}
