// Production handlers against local workerd D1. Room results are a fixture.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {phuQuy} from '../src/api/phuquy.js';
import {viemDe} from '../src/api/viemde.js';
import {chayCoThu} from '../src/nguyentu.js';
import {registerActivityFixture,activityFixtureIntent} from './activity-fixture-intents.mjs';
import VD from '../src/viem-de.json';
import {movementLanding} from '../src/movement-terrain.js';
const runtimePath=process.env.AUDIT_MINIFLARE||(process.env.AUDIT_TOOL_MODULES?process.env.AUDIT_TOOL_MODULES+'/miniflare/dist/src/index.js':'C:/Users/Admin/AppData/Local/npm-cache/_npx/d77349f55c2be1c0/node_modules/miniflare/dist/src/index.js');
const {Miniflare,convertV4MiniflareOptions}=await import(pathToFileURL(runtimePath));
const runtime=new Miniflare(convertV4MiniflareOptions({name:'activity-audit',modules:true,script:'export default {fetch(){return new Response("local");}}',d1Databases:{DB:'local-activities'},compatibilityDate:'2026-11-01'}));
try{
  const DB=await runtime.getD1Database('DB');
  await DB.exec("CREATE TABLE characters(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER NOT NULL,slot INTEGER NOT NULL,data TEXT NOT NULL,ver INTEGER NOT NULL DEFAULT 0,sua_luc TEXT,UNIQUE(user_id,slot)); CREATE TABLE chan_nt(x INTEGER NOT NULL);");
  const env={REALM_COMPAT:'1',DB,PHONG:{idFromName:n=>n,get:()=>({fetch:async()=>Response.json({co:1,xong:1,giet:12,tong:12})})}};
  let initial={name:'RuntimeActor',lvl:100,exp:0,gold:1000,bag:[],viTri:movementLanding(VD.bai,...VD.vao),vd:{dang:{phong:'vd-853-u1',run:'fixture-run',bd:Date.now(),han:1800}}};
  await DB.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').bind(JSON.stringify(initial)).run();
  initial=await registerActivityFixture(DB,1);
  const read=async()=>JSON.parse((await DB.prepare('SELECT data FROM characters WHERE user_id=1').first()).data);
  const call=async(handler,body)=>{if(handler===viemDe)body=await activityFixtureIntent(DB,1,body,'vd');const r=await chayCoThu({env,nd:{id:1},request:new Request('https://local.invalid',{method:'POST',body:JSON.stringify({o:0,...body})})},handler);return{status:r.status,...await r.json()};};
  await call(phuQuy,{viec:'mo'}); // Runtime schema creates the activity tables.
  await DB.exec("CREATE TRIGGER fail_stats BEFORE INSERT ON phu_quy BEGIN SELECT RAISE(ABORT,'runtime stats failure'); END;");
  await assert.rejects(()=>call(phuQuy,{viec:'choi',n:10}),/runtime stats failure/);assert.equal((await read()).gold,1000);
  await DB.exec('DROP TRIGGER fail_stats');
  const turns=await Promise.all([call(phuQuy,{viec:'choi',n:10}),call(phuQuy,{viec:'choi',n:10})]);assert.ok(turns.every(r=>r.status===200));
  assert.equal((await read()).gold,800+1000*turns.filter(r=>r.ketQua.trung).length);assert.equal((await DB.prepare('SELECT luot FROM phu_quy').first()).luot,2);
  console.log('PASS local workerd D1 statistics abort rolls back gold; competing paid turns preserve both debits/counters');
  await DB.prepare('UPDATE characters SET data=?,ver=ver+1').bind(JSON.stringify(initial)).run();
  await DB.exec("CREATE TRIGGER fail_history BEFORE INSERT ON viem_de BEGIN SELECT RAISE(ABORT,'runtime history failure'); END;");
  await assert.rejects(()=>call(viemDe,{viec:'ra'}),/runtime history failure/);assert.deepEqual(await read(),initial);
  await DB.exec('DROP TRIGGER fail_history');
  const exits=await Promise.all([call(viemDe,{viec:'ra'}),call(viemDe,{viec:'ra'})]);assert.ok(exits.every(r=>r.status===200));assert.equal((await read()).gold,31000);assert.equal((await DB.prepare('SELECT count(*) n FROM viem_de').first()).n,1);
  console.log('PASS local workerd D1 history abort preserves active entry; competing exits credit once');
}finally{await runtime.dispose();}
