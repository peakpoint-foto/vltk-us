import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { makeStrictDB } from './strict-db.mjs';
import { giaoDich } from '../src/api/giaodich.js';
import { chayCoThu } from '../src/nguyentu.js';
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url))),env={DB};
for(const id of [1,2]) {
  DB.raw.prepare('INSERT INTO users(id,ten,muoi,bam) VALUES(?,?,?,?)').run(id,'ui'+id,'fixture','fixture');
  DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(?,0,?)').run(id,JSON.stringify({name:'ui'+id,gold:1000,bag:id===1?[{u:1000000,k:'armor:1',n:1,d:[['life',50]],m:90,x:0,y:0}]:[],equip:{}}));
}
const views=new Map();
async function call(uid,body) {
  const seen=views.get(uid);
  const r=await chayCoThu({env,nd:{id:uid,ten:'ui'+uid},request:new Request('https://local.invalid',{method:'POST',body:JSON.stringify({o:0,id:seen?.id,rev:seen?.rev,...body})})},giaoDich);
  const data=await r.json();if(data.gd)views.set(uid,data.gd);return {status:r.status,...data};
}
const read=id=>JSON.parse(DB.raw.prepare('SELECT data FROM characters WHERE user_id=?').get(id).data);
assert.equal((await call(1,{viec:'mo',on:1})).gd.mo,true);
const invite=await call(1,{viec:'xin',ten:'ui2'});assert.equal(invite.status,200);assert.ok(invite.gd.p);
const pending=await call(2,{viec:'xem'});assert.equal(pending.gd.p,null);assert.equal(pending.gd.xin[0].id,invite.gd.id);
assert.ok((await call(2,{viec:'nhan'})).gd.p);
const staged=await call(1,{viec:'dat',ds:[{u:1000000,x:0,y:0,k:'spoof',n:999}]});
assert.equal(staged.status,200);assert.equal(read(1).bag.length,0);
const escrow=staged.gd.p.ds[0];assert.ok(escrow.u<0);assert.equal(escrow.it.k,'armor:1');assert.equal(escrow.it.n,1);assert.deepEqual(escrow.it.d,[['life',50]]);
const other=await call(2,{viec:'xem'});assert.equal(other.gd.p.doi.ds[0].it.k,'armor:1');
const rejected=await call(1,{viec:'dat',ds:[{u:escrow.u,x:0,y:0},{u:escrow.u,x:1,y:0}]});assert.equal(rejected.status,409);
assert.equal(read(1).bag.length,0);assert.equal(JSON.parse(DB.raw.prepare('SELECT a_do FROM giao_dich').get().a_do).length,1);
const returned=await call(1,{viec:'dat',ds:[]});assert.equal(returned.status,200);assert.equal(read(1).bag.length,1);assert.deepEqual(read(1).bag[0].d,[['life',50]]);
const beforeInvalid=DB.raw.prepare('SELECT data FROM characters WHERE user_id=1').get().data;
assert.equal((await call(1,{viec:'dat',ds:[null]})).status,409);
assert.equal((await call(1,{viec:'dat',ds:[{u:read(1).bag[0].u,x:8,y:0}]})).status,409);
assert.equal(DB.raw.prepare('SELECT data FROM characters WHERE user_id=1').get().data,beforeInvalid);
const h=read(1);h.bag[0].kbh=true;DB.raw.prepare('UPDATE characters SET data=? WHERE user_id=1').run(JSON.stringify(h));
assert.equal((await call(1,{viec:'dat',ds:[{u:h.bag[0].u,x:0,y:0}]})).status,409);
assert.equal((await call(1,{viec:'dat',u:h.bag[0].u,n:1})).status,409);
delete h.bag[0].kbh;DB.raw.prepare('UPDATE characters SET data=? WHERE user_id=1').run(JSON.stringify(h));
await call(1,{viec:'dat',ds:[{u:read(1).bag[0].u,x:0,y:0}]});
await call(1,{viec:'tien',n:100});assert.equal(read(1).gold,900);
await call(1,{viec:'khoa'});await call(2,{viec:'xem'});await call(2,{viec:'khoa'});
await call(1,{viec:'xn'});const done=await call(2,{viec:'xn'});assert.equal(done.status,200);
assert.equal(read(1).gold,900);assert.equal(read(2).gold,1100);assert.deepEqual(read(2).bag[0].d,[['life',50]]);
assert.equal(done.gd,null);assert.equal((await call(1,{viec:'xem'})).gd.p,null);
console.log('PASS two-player UI contract: toggle, invite, accept, stage, view, reject duplicates, withdraw, money, lock, confirm, settle');
