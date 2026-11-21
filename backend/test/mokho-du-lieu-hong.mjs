import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeDB} from './d1shim.mjs';
import worker from '../src/index.js';
const db=makeDB(fileURLToPath(new URL('../schema.sql',import.meta.url))),env={REALM_COMPAT:'1',DB:db,SESSION_KEY:'k',SESSION_TTL:'604800',TEST_MODE:'1',ASSETS:{fetch:async()=>new Response('',{status:404})}};let cookie='';
async function call(path,body,method='POST'){const r=await worker.fetch(new Request('https://test'+path,{method,headers:{'content-type':'application/json',Cookie:cookie},body:JSON.stringify(body)}),env);if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];return {status:r.status,j:await r.json()};}
await call('/api/dang-ky',{ten:'mokho_corrupt',mk:'secret123'});await call('/api/nv/0',{hero:{name:'MoKho',series:0,sex:'m'}});
const uid=(await db.prepare('SELECT id FROM users WHERE ten=?').bind('mokho_corrupt').first()).id;
const set=data=>db.prepare('UPDATE characters SET data=? WHERE user_id=? AND slot=0').bind(data,uid).run();
const original=(await db.prepare('SELECT data FROM characters WHERE user_id=? AND slot=0').bind(uid).first()).data;
for(const bad of ['{not json','null','"text"']){
  await set(bad);const r=await call('/api/mo-kho',{o:0,script:'x'});
  assert.equal(r.status,500,'corrupt data: '+bad);assert.equal(r.j.loi??r.j.error??r.j.message,'Dữ liệu nhân vật lỗi','specific message: '+bad);
  assert.equal((await db.prepare('SELECT data FROM characters WHERE user_id=? AND slot=0').bind(uid).first()).data,bad,'row untouched');
}
await set(original);assert.equal((await call('/api/mo-kho',{o:0,script:'x'})).status,409,'healthy row still reaches the site check');
console.log('mokho corrupt-data checks passed');
