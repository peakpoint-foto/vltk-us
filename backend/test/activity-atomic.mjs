import {vdJoin,vdPacket} from './vd-fixture-packets.mjs';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {phuQuy} from '../src/api/phuquy.js';
import {viemDe} from '../src/api/viemde.js';
import {chayCoThu} from '../src/nguyentu.js';
import {VIEMDE} from '../src/phong/viemde.js';
import {activitySchema} from '../src/activity-schema.js';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {registerActivityFixture,activityFixtureIntent} from './activity-fixture-intents.mjs';
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));
DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'activity','fixture','fixture')");
let roomFailure=false,roomResult={co:1,xong:1,giet:12,tong:12};
const env={REALM_COMPAT:'1',DB,PHONG:{idFromName:n=>n,get:()=>({fetch:async()=>{if(roomFailure)throw Error('fixture room unavailable');return Response.json(roomResult);}})}};
const read=()=>JSON.parse(DB.raw.prepare('SELECT data FROM characters WHERE user_id=1 AND slot=0').get().data);
const call=async(fn,body,uid=1)=>{if(fn===viemDe)body=await activityFixtureIntent(DB,uid,body,'vd');const r=await chayCoThu({env,nd:{id:uid,ten:'activity'},request:new Request('https://local.invalid',{method:'POST',body:JSON.stringify({o:0,...body})})},fn);return{status:r.status,...await r.json()};};
let passed=0,failed=0;
async function test(name,fn){DB.raw.exec('DELETE FROM characters;DELETE FROM phu_quy;DELETE FROM viem_de;');DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').run(JSON.stringify({name:'Actor',lvl:100,exp:0,gold:1000,bag:[],vd:{dang:{phong:'vd-853-u1',bd:Date.now(),han:1800}},viTri:{z:853,x:1,y:1}}));await registerActivityFixture(DB,1);roomFailure=false;roomResult={co:1,xong:1,giet:12,tong:12};try{await fn();passed++;console.log('PASS '+name);}catch(e){failed++;console.error('FAIL '+name,e.message);}finally{DB.raw.exec('DROP TRIGGER IF EXISTS fail_stats;DROP TRIGGER IF EXISTS fail_history;DROP TRIGGER IF EXISTS fail_hero;');}}
await test('Phu Quy stats failure rolls back charged gold',async()=>{
  DB.raw.exec("CREATE TRIGGER fail_stats BEFORE INSERT ON phu_quy BEGIN SELECT RAISE(ABORT,'stats aborted'); END;");
  await assert.rejects(()=>call(phuQuy,{viec:'choi',n:10}),/stats aborted/);assert.equal(read().gold,1000);assert.equal(DB.raw.prepare('SELECT count(*) n FROM phu_quy').get().n,0);
});
await test('Phu Quy concurrent paid turns preserve every debit and counter',async()=>{
  const results=await Promise.all([call(phuQuy,{viec:'choi',n:10}),call(phuQuy,{viec:'choi',n:10})]);assert.ok(results.every(r=>r.status===200));
  const wins=results.filter(r=>r.ketQua.trung).length;assert.equal(read().gold,800+wins*1000);const st=DB.raw.prepare('SELECT * FROM phu_quy').get();assert.equal(st.luot,2);assert.equal(st.thang,wins);assert.equal(st.thua,2-wins);
});
await test('Viem De history failure rolls back reward and active entry',async()=>{
  DB.raw.exec("CREATE TRIGGER fail_history BEFORE INSERT ON viem_de BEGIN SELECT RAISE(ABORT,'history aborted'); END;");
  await assert.rejects(()=>call(viemDe,{viec:'ra'}),/history aborted/);assert.equal(read().gold,1000);assert.ok(read().vd.dang);assert.equal(DB.raw.prepare('SELECT count(*) n FROM viem_de').get().n,0);
  DB.raw.exec('DROP TRIGGER fail_history');assert.equal((await call(viemDe,{viec:'ra'})).status,200);assert.equal(read().gold,31000);assert.equal(DB.raw.prepare('SELECT count(*) n FROM viem_de').get().n,1);
});
await test('Viem De room communication failure retains unclaimed entry',async()=>{roomFailure=true;assert.equal((await call(viemDe,{viec:'ra'})).status,503);assert.ok(read().vd.dang);assert.equal(read().gold,1000);assert.equal(DB.raw.prepare('SELECT count(*) n FROM viem_de').get().n,0);});
await test('Viem De missing room cannot silently forfeit reward',async()=>{roomResult={co:0};assert.equal((await call(viemDe,{viec:'ra'})).status,409);assert.ok(read().vd.dang);assert.equal(DB.raw.prepare('SELECT count(*) n FROM viem_de').get().n,0);const h=read();h.srv.chet={id:crypto.randomUUID(),luc:Date.now()};h.srv.mau={hp:0,mp:0,t:Date.now()};DB.raw.prepare('UPDATE characters SET data=?').run(JSON.stringify(h));assert.equal((await call(viemDe,{viec:'chet'})).status,200);assert.equal(read().gold,1000);});
await test('Viem De repeated entry cannot reset an active run',async()=>{const before=read();assert.equal((await call(viemDe,{viec:'vao'})).status,409);assert.deepEqual(read(),before);});
await test('Viem De simultaneous exit settles once',async()=>{const results=await Promise.all([call(viemDe,{viec:'ra'}),call(viemDe,{viec:'ra'})]);assert.ok(results.every(r=>r.status===200));assert.equal(read().gold,31000);assert.equal(DB.raw.prepare('SELECT count(*) n FROM viem_de').get().n,1);assert.equal(read().vd.dang,null);});
await test('malformed room result never closes or credits an entry',async()=>{for(const result of [{co:1},{co:1,xong:0,giet:13,tong:12},{co:1,xong:1,giet:0,tong:0}]){roomResult=result;assert.equal((await call(viemDe,{viec:'ra'})).status,503);assert.ok(read().vd.dang);assert.equal(read().gold,1000);}});
await test('in-flight paid turn cannot overwrite a replacement character, including retry',async()=>{
  const prepare=DB.prepare;let replace=true;
  DB.prepare=query=>{const st=prepare(query);if(query!=='SELECT id, data, ver FROM characters WHERE user_id = ? AND slot = ?')return st;return {bind:(...args)=>{const bound=st.bind(...args);return {...bound,first:async()=>{const row=await bound.first();if(replace){replace=false;DB.raw.exec('DELETE FROM characters');DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').run(JSON.stringify({name:'Replacement',gold:777,lvl:100}));}return row;}};}};};
  try{assert.equal((await call(phuQuy,{viec:'choi',n:10})).status,409);assert.equal(read().gold,777);assert.equal(read().name,'Replacement');assert.equal(DB.raw.prepare('SELECT count(*) n FROM phu_quy').get().n,0);}finally{DB.prepare=prepare;}
});
await test('new Viem De run cannot collect completed old room before admission',async()=>{
  const original=env.PHONG;
  const ph={...VIEMDE,env,socks:new Set(),phongVD:new Map(),taoDotVD(room){room.q=[];room.hp=new Map();}};
  const sock={uid:1,o:0,ten:'Actor',ws:{send(){}}};ph.socks.add(sock);await ph.vaoPhongVD(sock,vdJoin(sock));sock.phong.giet=12;sock.phong.ket={xong:1};sock.phong.ketLuc=Date.now();
  env.PHONG={idFromName:n=>n,get:()=>({fetch:async(url,init)=>Response.json(ph.ketQuaVD(JSON.parse(init.body)))})};
  try{assert.equal((await call(viemDe,{viec:'ra'})).status,200);assert.equal((await call(viemDe,{viec:'vao'})).status,200);assert.equal((await call(viemDe,{viec:'ra'})).status,409);assert.equal(read().gold,31000);assert.equal(DB.raw.prepare('SELECT count(*) n FROM viem_de').get().n,1);}finally{env.PHONG=original;}
});
await test('teammate can claim old completed room after another member starts the next',async()=>{
  const hero=read();hero.vd.dang.phong='vd-853-d9';DB.raw.prepare('UPDATE characters SET data=? WHERE user_id=1').run(JSON.stringify(hero));
  DB.raw.exec("INSERT OR IGNORE INTO users(id,ten,muoi,bam) VALUES(2,'teammate','fixture','fixture');INSERT INTO doi_thanh_vien(user_id,doi_id,ten) VALUES(1,9,'Actor')");
  DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(2,0,?)').run(JSON.stringify({...hero,name:'Teammate'}));
  await registerActivityFixture(DB,2);
  const original=env.PHONG,ph={...VIEMDE,env,socks:new Set(),phongVD:new Map(),taoDotVD(room){room.q=[];room.hp=new Map();}};
  const a={uid:1,o:0,ten:'Actor',ws:{send(){}}},b={uid:2,o:0,ten:'Teammate',ws:{send(){}}};ph.socks.add(a);ph.socks.add(b);await ph.vaoPhongVD(a,vdJoin(a));await ph.vaoPhongVD(b,vdJoin(b));
  const old=a.phong;old.giet=12;old.ket={xong:1};old.ketLuc=Date.now();
  env.PHONG={idFromName:n=>n,get:()=>({fetch:async(url,init)=>Response.json(ph.ketQuaVD(JSON.parse(init.body)))})};
  try{assert.equal((await call(viemDe,{viec:'ra'})).status,200);assert.equal((await call(viemDe,{viec:'vao'})).status,200);a.vdThu=0;await ph.vaoPhongVD(a,vdJoin(a));assert.notEqual(a.phong,old);b.vdThu=0;await ph.vaoPhongVD(b,vdJoin(b));assert.equal(b.phong,old,'reconnect must preserve original member run');assert.equal((await call(viemDe,{viec:'ra'},2)).status,200);assert.equal(JSON.parse(DB.raw.prepare('SELECT data FROM characters WHERE user_id=2').get().data).gold,31000);}finally{env.PHONG=original;DB.raw.exec('DELETE FROM doi_thanh_vien');}
});
await test('exit retry cannot silently settle a replacement run on the same character',async()=>{
  const original=env.PHONG;let replace=true;
  env.PHONG={idFromName:n=>n,get:()=>({fetch:async()=>{if(replace){replace=false;const hero=read();hero.vd.dang.run='new-run';DB.raw.prepare('UPDATE characters SET data=?').run(JSON.stringify(hero));}return Response.json({co:1,xong:1,giet:12,tong:12});}})};
  try{assert.equal((await call(viemDe,{viec:'ra'})).status,409);assert.equal(read().gold,1000);assert.equal(read().vd.dang.run,'new-run');assert.equal(DB.raw.prepare('SELECT count(*) n FROM viem_de').get().n,0);}finally{env.PHONG=original;}
});
await test('reconnect resumes the same unfinished room after its last player left',async()=>{
  const ph={...VIEMDE,env,socks:new Set(),phongVD:new Map(),taoDotVD(room){room.q=[];room.hp=new Map();room.dangChay=null;}};
  const sock={uid:1,o:0,ten:'Actor',ws:{send(){}}};ph.socks.add(sock);await ph.vaoPhongVD(sock,vdJoin(sock));const room=sock.phong;room.giet=4;ph.roiPhongVD(sock);
  const set=globalThis.setInterval;let resumed=0;globalThis.setInterval=()=>{resumed++;return 987;};
  try{sock.vdThu=0;await ph.vaoPhongVD(sock,vdJoin(sock));assert.equal(sock.phong,room);assert.equal(ph.phongVD.get(room.khoa),room);assert.equal(room.giet,4);assert.equal(resumed,1);}finally{globalThis.setInterval=set;}
});
await test('old completed room cleanup cannot remove a newer room with the same key',async()=>{
  const ph={...VIEMDE,phongVD:new Map()},old={khoa:'shared',tv:new Map([['Actor',1]]),ket:{xong:1},ketLuc:Date.now()-61000},next={};ph.phongVD.set('shared',next);ph.tickVD(old);assert.equal(ph.phongVD.get('shared'),next);
});
await test('runtime activity schema creates declared tables without SQL healing',async()=>{
  const sqlite=new DatabaseSync(':memory:');const adapter={prepare:q=>({run:async()=>sqlite.prepare(q).run()})};
  try{await activitySchema(adapter);assert.ok(sqlite.prepare("SELECT name FROM sqlite_master WHERE name='phu_quy_owner'").get());assert.ok(sqlite.prepare("SELECT name FROM sqlite_master WHERE name='viem_de_daily'").get());}finally{sqlite.close();}
});
await test('upgrade rejects duplicate legacy statistics without deleting evidence',async()=>{
  const sqlite=new DatabaseSync(':memory:');try{sqlite.exec('CREATE TABLE phu_quy(user_id INTEGER,slot INTEGER,luot INTEGER,thang INTEGER,thua INTEGER,luc TEXT);INSERT INTO phu_quy VALUES(1,0,2,1,1,NULL),(1,0,3,1,2,NULL)');assert.throws(()=>sqlite.exec(readFileSync(new URL('../staging-migrations/0011_activity_atomic.sql',import.meta.url),'utf8')),/UNIQUE/);assert.equal(sqlite.prepare('SELECT SUM(luot) n FROM phu_quy').get().n,5);}finally{sqlite.close();}
});
console.log(`${passed} activity checks passed; ${failed} failed`);process.exitCode=failed?1:0;
