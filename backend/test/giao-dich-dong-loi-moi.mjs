import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeDB} from './d1shim.mjs';
import worker from '../src/index.js';
const db=makeDB(fileURLToPath(new URL('../schema.sql',import.meta.url))),env={REALM_COMPAT:'1',DB:db,SESSION_KEY:'k',SESSION_TTL:'604800',TEST_MODE:'1',ASSETS:{fetch:async()=>new Response('',{status:404})}};
const jar={};
async function call(who,path,body){const r=await worker.fetch(new Request('https://test'+path,{method:'POST',headers:{'content-type':'application/json',Cookie:jar[who]||''},body:JSON.stringify(body)}),env);if(r.headers.get('set-cookie'))jar[who]=r.headers.get('set-cookie').split(';')[0];return {status:r.status,j:await r.json().catch(()=>null)};}
for(const w of ['a','b','c','d']){await call(w,'/api/dang-ky',{ten:'gd_'+w,mk:'secret123'});await call(w,'/api/nv/0',{hero:{name:'GD'+w.toUpperCase(),series:0,sex:'m'}});}
const rows=()=>db.prepare('SELECT count(*) n FROM giao_dich').first().then(r=>r.n);
const invite=(who,ten)=>call(who,'/api/giao-dich',{o:0,viec:'mo',ten});
const cancel=async who=>{const g=await db.prepare('SELECT id FROM giao_dich').first();if(g)await call(who,'/api/giao-dich',{o:0,viec:'huy',id:g.id});};
// b explicitly closes invitations through the real toggle
assert.equal((await call('b','/api/giao-dich',{o:0,viec:'mo',on:0})).status,200);
let r=await invite('a','gd_b');
assert.equal(r.status,409,'closed player cannot be invited');assert.match(String(r.j?.loi??r.j?.error??r.j?.message??JSON.stringify(r.j)),/đóng lời mời/);assert.equal(await rows(),0,'no giao_dich row is created');
// by character name too
r=await invite('a','GDB');assert.equal(r.status,409);assert.equal(await rows(),0);
// c never touched the toggle: legacy default stays invitable
r=await invite('a','gd_c');assert.equal(r.status,200,JSON.stringify(r.j));assert.equal(await rows(),1);await cancel('a');assert.equal(await rows(),0);
// b re-opens, then can be invited
assert.equal((await call('b','/api/giao-dich',{o:0,viec:'mo',on:1})).status,200);
r=await invite('a','gd_b');assert.equal(r.status,200,JSON.stringify(r.j));assert.equal(await rows(),1);
console.log('giao-dich-dong-loi-moi checks passed');
