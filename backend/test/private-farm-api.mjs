import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeDB} from './d1shim.mjs';
import worker from '../src/index.js';
import {Phong} from '../src/phong/index.js';
import {privateFarmRoomName} from '../src/private-farm-access.js';
const db=makeDB(fileURLToPath(new URL('../schema.sql',import.meta.url))),rooms=new Map(),env={DB:db,SESSION_KEY:'k',SESSION_TTL:'604800',TEST_MODE:'1',ASSETS:{fetch:async()=>new Response('',{status:404})}};let cookie='';
const store=()=>({rows:new Map(),async list({prefix}={}){return structuredClone(new Map([...this.rows].filter(([k])=>!prefix||k.startsWith(prefix))));},async transaction(fn){const next=structuredClone(this.rows);await fn({put:async(k,v)=>next.set(k,structuredClone(v)),delete:async k=>next.delete(k)});this.rows=next;}});
let beforeRoom=null,afterRoom=null;
env.PHONG={idFromName:n=>n,get:id=>({fetch:async request=>{
 if(!id.startsWith('private-farm-v1:'))return new Response(JSON.stringify({ai:[],tin:[],tinId:0,online:1}));
 if(!rooms.has(id)){const storage=store();rooms.set(id,{storage,room:new Phong({id,storage},env)});}
 if(beforeRoom){const f=beforeRoom;beforeRoom=null;await f();}
 const result=await rooms.get(id).room.fetch(request);
 if(afterRoom){const f=afterRoom;afterRoom=null;await f();}return result;
}})};
async function call(path,body,auth=true){const r=await worker.fetch(new Request('https://test/api/'+path,{method:'POST',headers:{'content-type':'application/json',Cookie:auth?cookie:''},body:JSON.stringify(body)}),env);if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];return{status:r.status,j:await r.json()};}
await call('dang-ky',{ten:'private_api_test',mk:'secret123'});await call('nv/0',{hero:{name:'KiemThu',series:0,sex:'m'}});
const uid=(await db.prepare('SELECT id FROM users WHERE ten=?').bind('private_api_test').first()).id;
const row=await db.prepare('SELECT id,data FROM characters WHERE user_id=? AND slot=0').bind(uid).first(),base={...JSON.parse(row.data),lvl:40,srv:{vt:{z:145,x:100,y:100,c:0,t:Date.now()}}};
const save=h=>db.prepare('UPDATE characters SET data=? WHERE user_id=? AND slot=0').bind(JSON.stringify(h),uid).run();await save(base);
assert.equal((await call('private-farm',{o:0,viec:'vao'},false)).status,401);
assert.equal((await call('private-farm',{o:0,viec:'vao'})).status,501);assert.equal(rooms.size,0,'disabled transport creates no room');
env.PRIVATE_FARM_V2='1';
for(const patch of [{srv:{}},{srv:{vt:{...base.srv.vt,z:53}}},{lvl:1},{srv:{vt:{...base.srv.vt,c:1}}},{srv:{vt:{...base.srv.vt,t:1}}},{srv:{...base.srv,chet:{luc:1}}}]){await save({...base,...patch});assert.equal((await call('private-farm',{o:0,viec:'vao'})).status,409);assert.equal(rooms.size,0);}
await save(base);
for(const body of [{o:3,viec:'vao'},{o:0,viec:'vao',zone:341},{o:0,viec:'vao',owner:{uid:999}},{o:0,viec:'kill'}])assert.equal((await call('private-farm',body)).status,400);
const entered=await call('private-farm',{o:0,viec:'vao'});assert.equal(entered.status,200);const pve=entered.j.pve;assert.equal(pve.owner.characterId,row.id);assert.equal(pve.owner.zone,145);assert.equal(pve.capacity,40);assert.equal(rooms.size,1);
const name=privateFarmRoomName({uid,slot:0,characterId:row.id,zone:145});assert.ok(rooms.has(name));
const packet={stream:pve.stream,seq:1,spawn:[{i:0,x:110,y:100}]},spawned=await call('private-farm',{o:0,viec:'lenh',packet});assert.equal(spawned.status,200);assert.equal(spawned.j.pve.actors.length,1);
assert.deepEqual((await call('private-farm',{o:0,viec:'lenh',packet})).j.pve,spawned.j.pve);
assert.equal((await call('private-farm',{o:0,viec:'lenh',packet:{...packet,spawn:[]}})).status,409);
const record=spawned.j.pve.actors[0].spawn;assert.equal(record.characterId,row.id);assert.ok([...rooms.get(name).storage.rows.keys()].every(k=>k.startsWith('pve:')),'private route never initializes public QC');
const wrongRoom=new Phong({id:'zone-145',storage:store()},env);
const raw=body=>new Request('https://phong/private-farm',{method:'POST',body:JSON.stringify(body)});
assert.equal((await wrongRoom.fetch(raw({owner:pve.owner,viec:'vao'}))).status,403);
// D1 is checked again inside the private object and after a successful external phase.
beforeRoom=()=>save({...base,srv:{vt:{...base.srv.vt,z:140}}});assert.equal((await call('private-farm',{o:0,viec:'xem'})).status,409);
await save(base);afterRoom=()=>db.prepare('UPDATE characters SET id=id+100 WHERE id=?').bind(row.id).run();assert.equal((await call('private-farm',{o:0,viec:'xem'})).status,409);
await db.prepare('UPDATE characters SET id=? WHERE user_id=? AND slot=0').bind(row.id,uid).run();await save(base);
await call('nhip',{o:0,s:{zone:145,x:100,y:100,c:1,hp:100,mp:100}});assert.equal((await call('private-farm',{o:0,viec:'vao'})).status,409,'server pulse records shared/private mode');
await call('nhip',{o:0,s:{zone:145,x:100,y:100,c:0,hp:100,mp:100}});assert.equal((await call('private-farm',{o:0,viec:'vao'})).status,200);
console.log('Inactive private transport: feature/auth/owner/CID/map/mode/level/alive/freshness, exact namespace, real Worker+DO persistence/replay and stale identity races checked');
