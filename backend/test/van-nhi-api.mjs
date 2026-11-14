import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {makeDB} from './d1shim.mjs';
const {default:worker}=await import('../src/index.js');
const db=makeDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));
const env={DB:db,SESSION_KEY:'k',SESSION_TTL:'604800',TEST_MODE:'1',ASSETS:{fetch:async()=>new Response('',{status:404})}};
let cookie='';
async function call(url,body){
 const response=await worker.fetch(new Request('https://t'+url,{method:'POST',headers:{'Content-Type':'application/json',Cookie:cookie},body:JSON.stringify(body)}),env);
 if(response.headers.get('Set-Cookie'))cookie=response.headers.get('Set-Cookie').split(';')[0];
 return {status:response.status,data:await response.json()};
}
await call('/api/dang-ky',{ten:'vannhi_source',mk:'secret123'});
await call('/api/nv/0',{hero:{name:'VannhiTest',series:0,sex:'m'}});
const uid=(await db.prepare('SELECT id FROM users WHERE ten = ?').bind('vannhi_source').first()).id;
const read=async()=>JSON.parse((await db.prepare('SELECT data FROM characters WHERE user_id = ? AND slot = 0').bind(uid).first()).data);
const fresh=await read();
const save=h=>db.prepare('UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0').bind(JSON.stringify(h),uid).run();
for(const sex of ['m','f']){
 const h={...structuredClone(fresh),sex,viTri:{z:100},taskPc:{1003:10},bag:[{k:'qk:506',u:1,n:1,x:0,y:0}]};
 await save(h);
 const open=await call('/api/van-nhi',{o:0});
 assert.equal(open.status,200);
 assert.equal(open.data.lines.length,sex==='m'?10:8);
 assert.equal((await read()).taskPc[1003],10);
 const results=await Promise.all([call('/api/van-nhi',{o:0,viec:'giaoThu',buoc:10}),call('/api/van-nhi',{o:0,viec:'giaoThu',buoc:10})]);
 assert.equal(results.filter(r=>r.status===200).length,1);
 const done=await read();
 assert.equal(done.taskPc[1003],20);
 assert.equal(done.bag.length,0);
 assert.equal(done.exp,h.exp);
 assert.equal((await call('/api/van-nhi',{o:0,viec:'giaoThu',buoc:10})).status,409);
}
await save({...fresh,viTri:{z:100},srv:{vt:{z:80}},taskPc:{1003:10}});
assert.equal((await call('/api/van-nhi',{o:0})).status,409);
console.log('OK VânNhi API2sex/mởgiữ10/callback20/xóa506/race/replay/saimap');

const {sourceThaiCongCong}=await import('../../tools/chuan-hoa/thai-cong-cong.mjs');
const catalog=JSON.parse(fs.readFileSync(new URL('../src/thai-cong-cong.json',import.meta.url)));
assert.deepEqual(catalog,sourceThaiCongCong());
for(const stage of [10,20,40]){
 const h={...structuredClone(fresh),viTri:{z:176},taskPc:{1003:stage},bag:[]};
 await save(h);
 const open=await call('/api/van-nhi',{o:0,npc:'thai-cong-cong'});
 assert.equal(open.status,200);
 assert.equal(open.data.lines.length,stage===40?3:8);
 assert.equal((await read()).taskPc[1003],stage);
 const result=await call('/api/van-nhi',{o:0,npc:'thai-cong-cong',viec:'tiepTuc',buoc:stage});
 assert.equal(result.status,200);
 const done=await read();
 assert.equal(done.taskPc[1003],stage===40?50:30);
 assert.deepEqual(done.bag,[]);
 assert.equal(done.exp,h.exp);
 assert.equal((await call('/api/van-nhi',{o:0,npc:'thai-cong-cong',viec:'tiepTuc',buoc:stage})).status,409);
}
await save({...fresh,viTri:{z:100},taskPc:{1003:20}});
assert.equal((await call('/api/van-nhi',{o:0,npc:'thai-cong-cong'})).status,409);
console.log('OK TháiCôngCông nguồn/stage10,20->30/40->50/callback/replay/khônginventitem');
