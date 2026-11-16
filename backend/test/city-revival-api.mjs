import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeDB} from './d1shim.mjs';
import {docJson} from '../../tools/chuan-hoa/lib.mjs';
import worker from '../src/index.js';
const db=makeDB(fileURLToPath(new URL('../schema.sql',import.meta.url))),env={REALM_COMPAT:'1',DB:db,SESSION_KEY:'k',SESSION_TTL:'604800',TEST_MODE:'1',ASSETS:{fetch:async()=>new Response('',{status:404})}};let cookie='';
async function call(path,body,method='POST'){const r=await worker.fetch(new Request('https://test'+path,{method,headers:{'content-type':'application/json',Cookie:cookie},body:JSON.stringify(body)}),env);if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];return {status:r.status,j:await r.json()};}
await call('/api/dang-ky',{ten:'city_revival',mk:'secret123'});await call('/api/nv/0',{hero:{name:'CityRevival',series:0,sex:'m'}});
const uid=(await db.prepare('SELECT id FROM users WHERE ten=?').bind('city_revival').first()).id;
const read=async()=>JSON.parse((await db.prepare('SELECT data FROM characters WHERE user_id=? AND slot=0').bind(uid).first()).data),fresh=await read();
const save=h=>db.prepare('UPDATE characters SET data=? WHERE user_id=? AND slot=0').bind(JSON.stringify(h),uid).run();
const data=docJson('assets/data/vat-ban-do.json'),full=docJson('assets/web/map/full/index.json');let count=0;
for(const[map,rows]of Object.entries(data.maps))for(const n of rows){
 const region=full.maps['c'+map].client.region,vt={z:+map,x:(n.x-region[0]*512)*.75,y:(n.y-region[1]*1024)/2*.75,t:Date.now()};
 const h={...structuredClone(fresh),viTri:{z:53,x:0,y:0},srv:{vt},gold:999,bag:[{u:1,k:'potion:1',n:2}]};await save(h);
 const opened=await call('/api/mo-kho',{o:0,script:n.script,map:999,id:999});assert.equal(opened.status,200);
 assert.deepEqual(opened.j.nv.revival,{map:+map,id:n.nativeRevPos});assert.equal(opened.j.openStore,true);
 const done=await read();assert.deepEqual(done.revival,{map:+map,id:n.nativeRevPos});assert.equal(done.gold,999);assert.deepEqual(done.bag,h.bag);assert.deepEqual(done.srv,h.srv);
 for(const patch of [{...vt,x:vt.x+221},{...vt,y:vt.y+111},{...vt,z:999}]){const invalid={...h,srv:{vt:patch},viTri:{...vt}};await save(invalid);assert.equal((await call('/api/mo-kho',{o:0,script:n.script})).status,409);assert.deepEqual(await read(),invalid);}
 await save({...h,srv:{vt:{...vt,x:vt.x+220}}});assert.equal((await call('/api/mo-kho',{o:0,script:n.script})).status,200);
 count++;
}
assert.equal(count,32);
assert.equal((await call('/api/mo-kho',{o:-1,script:'bad'})).status,400);
assert.equal((await call('/api/mo-kho',{o:0,script:'bad'})).status,409);
const fake=data.maps[1][0],region=full.maps.c1.client.region;
await save(fresh);await call('/api/nv/0',{hero:{...fresh,viTri:{z:1,x:(fake.x-region[0]*512)*.75,y:(fake.y-region[1]*1024)/2*.75}}},'PUT');
assert.equal((await call('/api/mo-kho',{o:0,script:fake.script})).status,409,'client-writable fallback position cannot register a revival point');
assert.equal((await read()).revival,undefined);
const vt={z:1,x:(fake.x-region[0]*512)*.75,y:(fake.y-region[1]*1024)/2*.75,t:Date.now()};
for(const srv of [{vt,chet:{luc:Date.now()}},{vt,mau:{t:Date.now(),hp:0}}]){const h={...fresh,srv};await save(h);assert.equal((await call('/api/mo-kho',{o:0,script:fake.script})).status,409);assert.deepEqual(await read(),h);}
const valid={...fresh,srv:{vt},revival:{map:37,id:23}};await save(valid);
await db.prepare("CREATE TRIGGER city_revival_test_abort BEFORE UPDATE OF data ON characters BEGIN SELECT RAISE(ABORT,'test-revival-write-failed'); END").run();
assert.equal((await call('/api/mo-kho',{o:0,script:fake.script})).status,500);assert.deepEqual(await read(),valid);
await db.prepare('DROP TRIGGER city_revival_test_abort').run();
await save({...fresh,revival:{map:37,id:23}});
await call('/api/nv/0',{hero:{...fresh,revival:{map:1,id:0}}},'PUT');assert.deepEqual((await read()).revival,{map:37,id:23},'PUT cannot forge a saved native revival point');
console.log('32 city crate endpoints save native map/id only near server-held position; limits and PUT ownership checked');
