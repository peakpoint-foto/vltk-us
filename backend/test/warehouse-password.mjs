import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {doVat} from '../src/api/do.js';
import {chayCoThu} from '../src/nguyentu.js';
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url))),env={DB};
DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'warehouse','fixture','fixture')");
const read=()=>JSON.parse(DB.raw.prepare('SELECT data FROM characters WHERE user_id=1').get().data);
const write=h=>DB.raw.prepare('UPDATE characters SET data=? WHERE user_id=1').run(JSON.stringify(h));
const password=()=>DB.raw.prepare('SELECT * FROM ruong_mk WHERE user_id=1').get();
const call=async(body)=>{const r=await chayCoThu({env,nd:{id:1,ten:'warehouse'},request:new Request('https://fixture',{method:'POST',body:JSON.stringify({o:0,...body})})},doVat);return{status:r.status,...await r.json()};};
const setup=()=>call({act:'datMk',moi:'2468'});
const lock=async()=>{assert.equal((await setup()).status,200);assert.equal((await call({act:'khoa'})).status,200);};
const failSave=()=>DB.raw.exec("CREATE TRIGGER fail_character BEFORE UPDATE OF data ON characters BEGIN SELECT RAISE(ABORT,'character aborted'); END;");
let passed=0,failed=0;
async function test(name,fn){DB.raw.exec('DELETE FROM characters;DELETE FROM ruong_mk');DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').run(JSON.stringify({name:'Actor',gold:1000,bag:[],equip:{},ruongMo:1,viTri:{z:78,x:1,y:1}}));try{await fn();passed++;console.log('PASS '+name);}catch(e){failed++;console.error('FAIL '+name,e.message);}finally{DB.raw.exec('DROP TRIGGER IF EXISTS fail_character;DROP TRIGGER IF EXISTS fail_password');}}
await test('missing password row cannot unlock a character marked locked',async()=>{const h=read();h.coMk=1;h.khoa=1;write(h);assert.equal((await call({act:'moKhoa',mk:'1'})).status,409);assert.equal(read().khoa,1);});
await test('failed character save rolls back password creation',async()=>{failSave();await assert.rejects(setup,/character aborted/);assert.equal(password(),undefined);assert.equal(read().coMk,undefined);});
await test('failed character save cannot publish a changed password',async()=>{await lock();const original=password();failSave();await assert.rejects(()=>call({act:'doiMk',mk:'2468',moi:'1357'}),/character aborted/);assert.deepEqual(password(),original);assert.equal(read().khoa,1);});
await test('five simultaneous wrong passwords count independently and enforce lockout',async()=>{await lock();const results=await Promise.all(Array.from({length:5},()=>call({act:'moKhoa',mk:'999'})));assert.ok(results.every(r=>r.status===409));assert.ok(Number(password().cho_den)>Date.now());assert.equal((await call({act:'moKhoa',mk:'2468'})).status,409);assert.equal(read().khoa,1);});
await test('failed timed password deletion preserves hash and character lock',async()=>{await lock();const original=password(),h=read(),today=new Date(Date.now()+7*3600e3);h.xoaMk=1;h.xoaMkNgay=today.getUTCFullYear()*10000+(today.getUTCMonth()+1)*100+today.getUTCDate();write(h);failSave();await assert.rejects(()=>call({act:'xoaMk',viec:'xacNhan'}),/character aborted/);assert.deepEqual(password(),original);assert.equal(read().khoa,1);assert.equal(read().coMk,1);});
await test('failed password insert rolls back character password flag',async()=>{const original=read();DB.raw.exec("CREATE TRIGGER fail_password BEFORE INSERT ON ruong_mk BEGIN SELECT RAISE(ABORT,'password aborted'); END;");await assert.rejects(setup,/password aborted/);assert.deepEqual(read(),original);assert.equal(password(),undefined);});
await test('failed password delete cannot unlock the character',async()=>{await lock();const h=read(),today=new Date(Date.now()+7*3600e3);h.xoaMk=1;h.xoaMkNgay=today.getUTCFullYear()*10000+(today.getUTCMonth()+1)*100+today.getUTCDate();write(h);DB.raw.exec("CREATE TRIGGER fail_password BEFORE DELETE ON ruong_mk BEGIN SELECT RAISE(ABORT,'password aborted'); END;");await assert.rejects(()=>call({act:'xoaMk',viec:'xacNhan'}),/password aborted/);assert.deepEqual(read(),h);assert.ok(password().bam);});
await test('concurrent initial passwords publish exactly one coherent password',async()=>{const pins=['2468','1357'],results=await Promise.all(pins.map(moi=>call({act:'datMk',moi})));assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);assert.equal(read().coMk,1);assert.equal((await call({act:'khoa'})).status,200);const winner=results.findIndex(r=>r.status===200);assert.equal((await call({act:'moKhoa',mk:pins[1-winner]})).status,409);assert.equal(read().khoa,1);assert.equal((await call({act:'moKhoa',mk:pins[winner]})).status,200);assert.equal(read().khoa,0);});
await test('external password change after verification invalidates stale unlock',async()=>{await lock();const batch=DB.batch;let change=true;DB.batch=async commands=>{if(change){change=false;DB.raw.exec("UPDATE ruong_mk SET bam='revoked-credential'");}return batch(commands);};try{assert.equal((await call({act:'moKhoa',mk:'2468'})).status,409);assert.equal(read().khoa,1);assert.equal(password().bam,'revoked-credential');assert.equal(password().sai,1);}finally{DB.batch=batch;}});
await test('invalid password formats count toward the same lockout',async()=>{await lock();for(const mk of ['',null,{},'000','x'])assert.equal((await call({act:'moKhoa',mk})).status,409);assert.ok(Number(password().cho_den)>Date.now());assert.equal(read().khoa,1);});
await test('timed deletion retries when a missing password is restored before commit',async()=>{
  await lock();const saved=password(),h=read(),today=new Date(Date.now()+7*3600e3);h.xoaMk=1;h.xoaMkNgay=today.getUTCFullYear()*10000+(today.getUTCMonth()+1)*100+today.getUTCDate();write(h);DB.raw.exec('DELETE FROM ruong_mk');
  const batch=DB.batch;let restore=true;DB.batch=async commands=>{if(restore){restore=false;DB.raw.prepare('INSERT INTO ruong_mk(user_id,slot,muoi,bam,sai,cho_den,luc) VALUES(?,?,?,?,?,?,?)').run(saved.user_id,saved.slot,saved.muoi,saved.bam,saved.sai,saved.cho_den,saved.luc);}return batch(commands);};
  try{assert.equal((await call({act:'xoaMk',viec:'xacNhan'})).status,200);assert.equal(read().coMk,0);assert.equal(read().khoa,0);assert.equal(password(),undefined);}finally{DB.batch=batch;}
});
console.log(`${passed} warehouse password checks passed; ${failed} failed`);process.exitCode=failed?1:0;
