// node --import ./register.mjs durable-ground.mjs
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { makeDB } from './d1shim.mjs';
import { doVat } from '../src/api/do.js';
import { nhip } from '../src/api/nhip.js';
import { chayCoThu } from '../src/nguyentu.js';
import { Phong } from '../src/phong/index.js';
import { maQua } from '../src/api/maqua.js';
const DB=makeDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));
const env={REALM_COMPAT:'1',DB,PHONG:{idFromName:n=>n,get:()=>({fetch:(url,init)=>room.fetch(new Request(url,init))})}};
let room=new Phong({},env);
for(const id of [1,2,3]) {
  await DB.prepare('INSERT INTO users(id,ten,muoi,bam) VALUES(?,?,?,?)').bind(id,'ground'+id,'fixture','fixture').run();
  await DB.prepare('INSERT INTO characters(user_id,slot,data) VALUES(?,0,?)').bind(id,JSON.stringify({name:'ground'+id,lvl:1,bag:[],gold:0,equip:{},viTri:{z:2,x:10,y:10}})).run();
}
const read=id=>JSON.parse(DB.raw.prepare('SELECT data FROM characters WHERE user_id=?').get(id).data);
const save=(id,h)=>DB.raw.prepare('UPDATE characters SET data=? WHERE user_id=?').run(JSON.stringify(h),id);
const call=async(fn,id,body)=>{
  const r=await chayCoThu({env,nd:{id,ten:'ground'+id},request:new Request('https://local.invalid',{method:'POST',body:JSON.stringify({o:0,...body})})},fn);
  return {status:r.status,...await r.json()};
};
const pulse=(id,g)=>call(nhip,id,{s:{z:2,x:10,y:10},nhat:[g]});
const drop=async(item)=>{
  save(1,{...read(1),bag:[item]});
  const r=await call(doVat,1,{act:'vut',u:item.u,z:2,x:10,y:10});
  assert.equal(r.status,200);return r.vut.g;
};
let passed=0;
async function test(name,fn){try{await fn();passed++;console.log('PASS '+name);}catch(e){console.error('FAIL '+name,e);process.exitCode=1;}}
await test('fresh room sees durable equipment with attributes',async()=>{
  const g=await drop({u:1000000,n:1,k:'armor:1',d:[['life',50]],m:90});
  room=new Phong({},env);
  const snap=await (await room.fetch(new Request('https://room/nhip',{method:'POST',body:JSON.stringify({zone:2,ten:'ground2'})}))).json();
  assert.ok(snap.dc.ds.some(x=>x.g===g));
  assert.equal((await pulse(2,g)).status,200);
  assert.deepEqual(read(2).bag[0].d,[['life',50]]);assert.equal(read(2).bag[0].m,90);
});
await test('two characters racing receive exactly one item total',async()=>{
  save(2,{...read(2),bag:[]});save(3,{...read(3),bag:[]});
  const g=await drop({u:1000000,n:1,k:'ms:206'});
  await Promise.all([pulse(2,g),pulse(3,g)]);
  assert.equal([...read(2).bag,...read(3).bag].reduce((s,x)=>s+x.n,0),1);
  assert.equal(DB.raw.prepare('SELECT count(*) n FROM ground_items WHERE id=?').get(g).n,0);
});
await test('full grid rejects new item but accepts matching stack',async()=>{
  const bag=Array.from({length:60},(_,i)=>({u:1000000+i,k:i===0?'ms:206':'fixture:'+i,n:1,x:i%6,y:Math.floor(i/6)}));
  save(2,{...read(2),bag});
  const g=await drop({u:2000000,n:1,k:'ms:1502'});const full=await pulse(2,g);
  assert.ok(full.nhat.day.includes(g));
  assert.equal(DB.raw.prepare('SELECT count(*) n FROM ground_items WHERE id=?').get(g).n,1);
  const g2=await drop({u:2000001,n:1,k:'ms:206'});await pulse(2,g2);
  assert.equal(read(2).bag.find(x=>x.k==='ms:206').n,2);
  assert.equal(DB.raw.prepare('SELECT count(*) n FROM ground_items WHERE id=?').get(g2).n,0);
});
await test('numeric string count normalizes without multiplying items',async()=>{
  save(2,{...read(2),bag:[{u:1000000,k:'ms:206',n:'1',x:0,y:0}]});
  const g=await drop({u:2000000,n:1,k:'ms:206'});await pulse(2,g);
  assert.equal(read(2).bag[0].n,2);
});
await test('ground insert failure rolls back debit',async()=>{
  DB.raw.exec("CREATE TRIGGER fail_ground_insert BEFORE INSERT ON ground_items BEGIN SELECT RAISE(ABORT,'injected failure'); END;");
  try {await assert.rejects(()=>drop({u:1000000,n:1,k:'ms:206'}),/injected failure/);assert.equal(read(1).bag[0].n,1);}
  finally {DB.raw.exec('DROP TRIGGER fail_ground_insert');}
});
await test('ground delete failure rolls back credit',async()=>{
  save(2,{...read(2),bag:[]});const g=await drop({u:1000000,n:1,k:'ms:206'});
  DB.raw.exec("CREATE TRIGGER fail_ground_delete BEFORE DELETE ON ground_items BEGIN SELECT RAISE(ABORT,'injected failure'); END;");
  try {await assert.rejects(()=>pulse(2,g),/injected failure/);assert.equal(read(2).bag.length,0);assert.equal(DB.raw.prepare('SELECT count(*) n FROM ground_items WHERE id=?').get(g).n,1);}
  finally {DB.raw.exec('DROP TRIGGER fail_ground_delete');}
});
await test('expiry cleanup keeps live rows',async()=>{
  const g=await drop({u:1000000,n:1,k:'ms:206'});
  DB.raw.prepare('UPDATE ground_items SET expires=0 WHERE id<>?').run(g);
  const realNow=Date.now,afterInterval=realNow()+1000;
  try {Date.now=()=>afterInterval;await pulse(2,'nonexistent');}
  finally {Date.now=realNow;}
  assert.equal(DB.raw.prepare('SELECT count(*) n FROM ground_items WHERE expires=0').get().n,0);
  assert.equal(DB.raw.prepare('SELECT count(*) n FROM ground_items WHERE id=?').get(g).n,1);
});
await test('expired rows awaiting cleanup cannot be shown or picked up',async()=>{
  const realNow=Date.now,now=realNow()+2000;
  try {
    Date.now=()=>now;
    await pulse(2,'nonexistent');
    const item={g:'expired-unpruned',k:'ms:206',n:1,z:2,x:10,y:10};
    DB.raw.prepare('INSERT INTO ground_items(id,zone,item,expires) VALUES(?,?,?,?)').run(item.g,2,JSON.stringify(item),now);
    const before=structuredClone(read(2).bag);
    const result=await pulse(2,item.g);
    assert.equal(result.status,200);assert.deepEqual(read(2).bag,before);
    assert.equal(DB.raw.prepare('SELECT count(*) n FROM ground_items WHERE id=?').get(item.g).n,1,'row remains within reserved cleanup interval');
    const snapshot=await (await room.fetch(new Request('https://room/nhip',{method:'POST',body:JSON.stringify({zone:2,ten:'ground2'})}))).json();
    assert.ok(!snapshot.dc.ds.some(entry=>entry.g===item.g));
  } finally {Date.now=realNow;}
});
await test('two accounts racing last gift quota award exactly once',async()=>{
  save(2,{...read(2),bag:[],gold:0});save(3,{...read(3),bag:[],gold:0});
  DB.raw.prepare("INSERT INTO ma_qua(ma,toi_da,da_dung,tien,xu) VALUES('RACE_LAST',1,0,500,0)").run();
  const results=await Promise.all([call(maQua,2,{ma:'RACE_LAST'}),call(maQua,3,{ma:'RACE_LAST'})]);
  assert.deepEqual(results.map(x=>x.status).sort(),[200,409]);
  assert.equal(read(2).gold+read(3).gold,500);
  assert.equal(DB.raw.prepare("SELECT da_dung FROM ma_qua WHERE ma='RACE_LAST'").get().da_dung,1);
  assert.equal(DB.raw.prepare("SELECT count(*) n FROM ma_qua_dung WHERE ma='RACE_LAST'").get().n,1);
});
await test('same account concurrent gift replay awards once',async()=>{
  save(2,{...read(2),gold:0});
  DB.raw.prepare("INSERT INTO ma_qua(ma,toi_da,da_dung,tien,xu) VALUES('RACE_SELF',10,0,500,0)").run();
  const results=await Promise.all([call(maQua,2,{ma:'RACE_SELF'}),call(maQua,2,{ma:'RACE_SELF'})]);
  assert.deepEqual(results.map(x=>x.status).sort(),[200,409]);
  assert.equal(read(2).gold,500);
  assert.equal(DB.raw.prepare("SELECT da_dung FROM ma_qua WHERE ma='RACE_SELF'").get().da_dung,1);
});
console.log(`${passed} transaction regression checks passed`);
process.exit(process.exitCode||0);
