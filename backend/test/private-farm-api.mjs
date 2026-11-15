import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeDB} from './d1shim.mjs';
import worker from '../src/index.js';
import {Phong} from '../src/phong/index.js';
import {privateFarmRoomName,readPrivateCharacter,readPrivateBody} from '../src/private-farm-access.js';
import SOURCE from '../src/private-farm-source.json';
const db=makeDB(fileURLToPath(new URL('../schema.sql',import.meta.url))),rooms=new Map(),env={REALM_COMPAT:'1',DB:db,SESSION_KEY:'k',SESSION_TTL:'604800',TEST_MODE:'1',ASSETS:{fetch:async()=>new Response('',{status:404})}};let cookie='';
const store=()=>({rows:new Map(),async list({prefix}={}){return structuredClone(new Map([...this.rows].filter(([k])=>!prefix||k.startsWith(prefix))));},async transaction(fn){const next=structuredClone(this.rows);await fn({put:async(k,v)=>next.set(k,structuredClone(v)),delete:async k=>next.delete(k)});this.rows=next;}});
let beforeRoom=null,afterRoom=null;
env.PHONG={idFromName:n=>n,get:id=>({fetch:async request=>{
 if(!id.startsWith('private-farm-v2:'))return new Response(JSON.stringify({ai:[],tin:[],tinId:0,online:1}));
 if(!rooms.has(id)){const storage=store();rooms.set(id,{storage,room:new Phong({id,storage},env)});}
 if(beforeRoom){const f=beforeRoom;beforeRoom=null;await f();}
 const result=await rooms.get(id).room.fetch(request);
 if(afterRoom){const f=afterRoom;afterRoom=null;await f();}return result;
}})};
async function call(path,body,auth=true){const r=await worker.fetch(new Request('https://test/api/'+path,{method:'POST',headers:{'content-type':'application/json',Cookie:auth?cookie:''},body:JSON.stringify(body)}),env);if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];return{status:r.status,j:await r.json()};}
await call('dang-ky',{ten:'private_api_test',mk:'secret123'});await call('nv/0',{hero:{name:'KiemThu',series:0,sex:'m'}});
const uid=(await db.prepare('SELECT id FROM users WHERE ten=?').bind('private_api_test').first()).id;
const row=await db.prepare('SELECT id,data FROM characters WHERE user_id=? AND slot=0').bind(uid).first(),base={...JSON.parse(row.data),lvl:40,viTri:{z:145,x:100,y:100},srv:{vt:{z:145,x:100,y:100,c:0,t:Date.now()}}};
const save=h=>db.prepare('UPDATE characters SET data=? WHERE user_id=? AND slot=0').bind(JSON.stringify(h),uid).run();await save(base);
assert.equal((await call('private-farm',{o:0,viec:'vao'},false)).status,401);
assert.equal((await call('private-farm',{o:0,viec:'vao'})).status,501);assert.equal(rooms.size,0,'disabled transport creates no room');
env.PRIVATE_FARM_V2='1';
assert.equal(privateFarmRoomName({uid,slot:0,characterId:row.id,zone:145}),`private-farm-v2:${uid}:0:${row.id}`,'private authority must persist across map transitions');
for(const patch of [{srv:{}},{srv:{vt:{...base.srv.vt,z:53}}},{lvl:1},{srv:{vt:{...base.srv.vt,c:1}}},{srv:{vt:{...base.srv.vt,t:1}}},{srv:{vt:{...base.srv.vt,t:Date.now()+60000}}},{srv:{vt:{...base.srv.vt,c:undefined}}},{srv:{...base.srv,chet:{luc:1}}}]){await save({...base,...patch});assert.equal((await call('private-farm',{o:0,viec:'vao'})).status,409);assert.equal(rooms.size,0);}
await save(base);
for(const body of [{o:3,viec:'vao'},{o:0,viec:'vao',zone:341},{o:0,viec:'vao',owner:{uid:999}},{o:0,viec:'kill'}])assert.equal((await call('private-farm',body)).status,400);
const entered=await call('private-farm',{o:0,viec:'vao'});assert.equal(entered.status,200,JSON.stringify(entered.j));const pve=entered.j.pve;assert.equal(pve.owner.characterId,row.id);assert.equal(pve.owner.zone,145);assert.equal(pve.capacity,40);assert.equal(rooms.size,1);
const name=privateFarmRoomName({uid,slot:0,characterId:row.id,zone:145});assert.ok(rooms.has(name));
assert.equal(name,`private-farm-v2:${uid}:0:${row.id}`);
assert.equal(privateFarmRoomName({...pve.owner,zone:140}),name,'private maps share one character authority');
const packet={stream:pve.stream,seq:1,spawn:[{i:0,x:110,y:100}]},spawned=await call('private-farm',{o:0,viec:'lenh',packet});assert.equal(spawned.status,200);assert.equal(spawned.j.pve.actors.length,1);
assert.deepEqual((await call('private-farm',{o:0,viec:'lenh',packet})).j.pve,spawned.j.pve);
assert.equal((await call('private-farm',{o:0,viec:'lenh',packet:{...packet,spawn:[]}})).status,409);
const record=spawned.j.pve.actors[0].spawn;assert.equal(record.characterId,row.id);assert.ok([...rooms.get(name).storage.rows.keys()].every(k=>k.startsWith('pve:')),'private route never initializes public QC');
// Switching private maps keeps one DO but isolates both persisted actor pools.
await save({...base,viTri:{z:140,x:100,y:100},srv:{vt:{...base.srv.vt,z:140,t:Date.now()}}});
const map140=await call('private-farm',{o:0,viec:'vao'});assert.equal(map140.status,200);assert.equal(rooms.size,1);assert.equal(map140.j.pve.actors.length,0);
assert.equal((await call('private-farm',{o:0,viec:'lenh',packet})).status,409,'previous map stream cannot mutate the new map');
const spawned140=await call('private-farm',{o:0,viec:'lenh',packet:{stream:map140.j.pve.stream,seq:1,spawn:[{i:0,x:120,y:120}]}});assert.equal(spawned140.status,200);assert.notEqual(spawned140.j.pve.actors[0].spawn.id,record.id);
await save(base);assert.equal((await call('private-farm',{o:0,viec:'xem'})).j.pve.actors[0].spawn.id,record.id);
const persisted=rooms.get(name);persisted.room=new Phong({id:name,storage:persisted.storage},env);
assert.equal((await call('private-farm',{o:0,viec:'xem'})).j.pve.actors[0].spawn.id,record.id,'cold character room restores the original zone pool');
const wrongRoom=new Phong({id:'zone-145',storage:store()},env);
const raw=body=>new Request('https://phong/private-farm',{method:'POST',body:JSON.stringify(body)});
assert.equal((await wrongRoom.fetch(raw({owner:pve.owner,viec:'vao'}))).status,403);
// D1 is checked again inside the private object and after a successful external phase.
beforeRoom=()=>save({...base,srv:{vt:{...base.srv.vt,z:140}}});assert.equal((await call('private-farm',{o:0,viec:'xem'})).status,409);
await save(base);afterRoom=()=>db.prepare('UPDATE characters SET id=id+100 WHERE id=?').bind(row.id).run();assert.equal((await call('private-farm',{o:0,viec:'xem'})).status,409);
await db.prepare('UPDATE characters SET id=? WHERE user_id=? AND slot=0').bind(row.id,uid).run();await save(base);
await call('nhip',{o:0,s:{zone:145,x:100,y:100,c:1,hp:100,mp:100}});assert.equal((await call('private-farm',{o:0,viec:'vao'})).status,200,'pulse cannot replace committed private mode with client shared flag');
await call('nhip',{o:0,s:{zone:145,x:100,y:100,c:0,hp:100,mp:100}});assert.equal((await call('private-farm',{o:0,viec:'vao'})).status,200);
console.log('Inactive private transport: feature/auth/owner/CID/map/mode/level/alive/freshness, exact namespace, real Worker+DO persistence/replay and stale identity races checked');

for(const[z,policy]of Object.entries(SOURCE.maps)){
 const srv={vt:{...base.srv.vt,z:+z,t:Date.now()}};await save({...base,lvl:policy.entryLevel-1,viTri:{z:+z,x:100,y:100},srv});assert.equal((await call('private-farm',{o:0,viec:'xem'})).status,409);
 await save({...base,lvl:policy.entryLevel,viTri:{z:+z,x:100,y:100},srv});assert.equal((await call('private-farm',{o:0,viec:'xem'})).status,200,'entry level valid on native map'+z);
}
await save(base);await readPrivateCharacter(db,uid,0,base.srv.vt.t+15000);await assert.rejects(readPrivateCharacter(db,uid,0,base.srv.vt.t+15001));await readPrivateCharacter(db,uid,0,base.srv.vt.t-1000);await assert.rejects(readPrivateCharacter(db,uid,0,base.srv.vt.t-1001));
assert.equal((await call('private-farm',{o:0,viec:'vao',extra:'x'.repeat(40000)})).status,413);
let pulled=0,canceled=false;const stream=new ReadableStream({pull(controller){pulled++;controller.enqueue(new Uint8Array(20000));},cancel(){canceled=true;}});
await assert.rejects(readPrivateBody(new Request('https://test',{method:'POST',body:stream,duplex:'half'})),e=>e.status===413);assert.ok(canceled&&pulled<=3,'bounded reader cancels excessive input without buffering full body');

await assert.rejects(readPrivateBody(new Request('https://test',{method:'POST',body:new Uint8Array([0xff])})),e=>e.status===400);
const originalCookie=cookie,ownView=await call('private-farm',{o:0,viec:'xem'}),originalId=ownView.j.pve.actors[0].spawn.id;
await call('dang-ky',{ten:'private_api_other',mk:'secret123'});await call('nv/0',{hero:{name:'Other',series:1,sex:'m'}});
const otherUid=(await db.prepare('SELECT id FROM users WHERE ten=?').bind('private_api_other').first()).id,otherRow=await db.prepare('SELECT data FROM characters WHERE user_id=? AND slot=0').bind(otherUid).first();
await db.prepare('UPDATE characters SET data=? WHERE user_id=? AND slot=0').bind(JSON.stringify({...JSON.parse(otherRow.data),lvl:40,viTri:{z:145,x:100,y:100},srv:{vt:{z:145,x:100,y:100,c:0,t:Date.now()}}}),otherUid).run();
const other=await call('private-farm',{o:0,viec:'vao'});assert.equal(other.status,200);assert.equal(other.j.pve.owner.uid,otherUid);
assert.equal((await call('private-farm',{o:0,viec:'lenh',packet:{stream:ownView.j.pve.stream,seq:1,retire:[originalId]}})).status,409);
const otherRetire=await call('private-farm',{o:0,viec:'lenh',packet:{stream:other.j.pve.stream,seq:1,retire:[originalId]}});assert.equal(otherRetire.status,200);assert.equal(otherRetire.j.pve.actors.length,0);
cookie=originalCookie;assert.equal((await call('private-farm',{o:0,viec:'xem'})).j.pve.actors[0].spawn.id,originalId,'another authenticated account cannot retire the known private actor');
