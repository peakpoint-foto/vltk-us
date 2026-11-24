import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeDB} from './d1shim.mjs';
import worker from '../src/index.js';
const CHO_MOI_NGUOI_BAN=10;
const db=makeDB(fileURLToPath(new URL('../schema.sql',import.meta.url))),env={REALM_COMPAT:'1',DB:db,SESSION_KEY:'k',SESSION_TTL:'604800',TEST_MODE:'1',ASSETS:{fetch:async()=>new Response('',{status:404})}};
const jar={};
async function call(who,body){const r=await worker.fetch(new Request('https://test/api/cho',{method:'POST',headers:{'content-type':'application/json',Cookie:jar[who]||''},body:JSON.stringify(body)}),env);return {status:r.status,j:await r.json().catch(()=>null)};}
async function reg(w){const r=await worker.fetch(new Request('https://test/api/dang-ky',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({ten:'cho_'+w,mk:'secret123'})}),env);jar[w]=r.headers.get('set-cookie').split(';')[0];await worker.fetch(new Request('https://test/api/nv/0',{method:'POST',headers:{'content-type':'application/json',Cookie:jar[w]},body:JSON.stringify({hero:{name:'Cho'+w.toUpperCase(),series:0,sex:'m'}})}),env);}
for(const w of ['a','b','c'])await reg(w);
const id=async w=>(await db.prepare('SELECT id FROM users WHERE ten=?').bind('cho_'+w).first()).id;
const [a,b]=[await id('a'),await id('b')];
// Danh sách công khai hiện tên NHÂN VẬT (không lộ tên đăng nhập): đặt tên nhân vật trùng nhãn dùng trong test.
for(const [uid,name] of [[a,'cho_a'],[b,'cho_b']]){
  const row=await db.prepare('SELECT data FROM characters WHERE user_id=? ORDER BY slot LIMIT 1').bind(uid).first();
  if(row)await db.prepare('UPDATE characters SET data=? WHERE user_id=? AND slot=(SELECT MIN(slot) FROM characters WHERE user_id=?)').bind(JSON.stringify({...JSON.parse(row.data),name}),uid,uid).run();
  else await db.prepare('INSERT INTO characters(user_id,slot,data) VALUES(?,0,?)').bind(uid,JSON.stringify({v:1,name,slot:0,lvl:20,exp:0,gold:0,xu:0,bag:[],equip:{},attr:{}})).run();
}
const add=(uid,ten,u,gia)=>db.prepare('INSERT INTO cho(user_id,ten,u,n,k,gia,item) VALUES(?,?,?,?,?,?,?)').bind(uid,ten,u,1,'srv:x',gia,null).run();
// one account floods the market with 60 listings at price 1; a fair seller lists at 5
for(let i=0;i<60;i++)await add(a,'cho_a',i+1,1);
await add(b,'cho_b',99,5);
let r=await call('c',{o:0,viec:'ds'});assert.equal(r.status,200);
const byUser=new Map();for(const x of r.j.ds)byUser.set(x.ten,(byUser.get(x.ten)||0)+1);
assert.ok(r.j.ds.some(x=>x.ten==='cho_b'),'a fair seller stays visible next to a flooder');
assert.ok(byUser.get('cho_a')<=CHO_MOI_NGUOI_BAN,'a single seller is limited in the public list: '+byUser.get('cho_a'));
assert.ok(r.j.ds.length<=50);
// ordering stays price-ascending
for(let i=1;i<r.j.ds.length;i++)assert.ok(r.j.ds[i-1].gia<=r.j.ds[i].gia);
// the seller still sees all of their own listings (up to the existing 50-row view)
r=await call('a',{o:0,viec:'toi'});assert.equal(r.j.ds.length,50);assert.ok(r.j.ds.every(x=>x.ten==='cho_a'));
// small market is unchanged
await db.prepare('DELETE FROM cho').run();await add(a,'cho_a',1,3);await add(b,'cho_b',2,2);
r=await call('c',{o:0,viec:'ds'});assert.deepEqual(r.j.ds.map(x=>x.ten),['cho_b','cho_a']);
console.log('cho-ds-moi-nguoi-ban checks passed');
