import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeDB} from './d1shim.mjs';
import worker from '../src/index.js';
import {Phong} from '../src/phong/index.js';
import {PrivateFarmStore} from '../src/private-farm-store.js';
async function harness(){
 const db=makeDB(fileURLToPath(new URL('../schema.sql',import.meta.url))),rooms=new Map(),env={DB:db,SESSION_KEY:'k',SESSION_TTL:'604800',TEST_MODE:'1',PRIVATE_FARM_V2:'1',ASSETS:{fetch:async()=>new Response('',{status:404})}};let cookie='';
 env.PHONG={idFromName:n=>n,get:id=>({fetch:async req=>{if(!id.startsWith('private-farm-v2:'))return new Response(JSON.stringify({ai:[],tin:[],tinId:0,online:1}));if(!rooms.has(id)){const storage={rows:new Map(),mode:'',async list({prefix}){return structuredClone(new Map([...this.rows].filter(([k])=>k.startsWith(prefix))));},async transaction(fn){const next=structuredClone(this.rows);await fn({put:async(k,v)=>next.set(k,structuredClone(v)),delete:async k=>next.delete(k),setAlarm:async()=>{},deleteAlarm:async()=>{}});if(this.mode==='reject')throw Error('storage-rejected');this.rows=next;if(this.mode==='commit')throw Error('response-lost');}};rooms.set(id,{storage,ph:new Phong({id,storage},env)});}return rooms.get(id).ph.fetch(req);}})};
 async function call(path,body){const r=await worker.fetch(new Request('https://test/api/'+path,{method:'POST',headers:{'content-type':'application/json',Cookie:cookie},body:JSON.stringify(body)}),env);if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];return{status:r.status,j:await r.json()};}
 await call('dang-ky',{ten:'cast_gateway_test',mk:'secret123'});await call('nv/0',{hero:{name:'KiemThu',series:0,sex:'m'}});
 const uid=(await db.prepare('SELECT id FROM users WHERE ten=?').bind('cast_gateway_test').first()).id,row=await db.prepare('SELECT id,data FROM characters WHERE user_id=? AND slot=0').bind(uid).first(),owner={uid,slot:0,characterId:row.id,zone:145};
 const hero={...JSON.parse(row.data),lvl:100,equip:{},skills:{10:1,20:1,75:1},srv:{vt:{z:145,x:100,y:100,c:0,t:Date.now()},mau:{hp:100,mp:1000,t:Date.now()}},viTri:{z:145,x:100,y:100}},save=h=>db.prepare('UPDATE characters SET data=? WHERE user_id=? AND slot=0').bind(JSON.stringify(h),uid).run(),read=async()=>JSON.parse((await db.prepare('SELECT data FROM characters WHERE user_id=? AND slot=0').bind(uid).first()).data);await save(hero);
 const entered=await call('private-farm',{o:0,viec:'vao'}),stream=entered.j.pve.stream;
 const spawned=await call('private-farm',{o:0,viec:'lenh',packet:{stream,seq:1,spawn:[{i:0,x:110,y:100},{i:1,x:112,y:100}]}});assert.equal(spawned.status,200);
 const storage=rooms.get(`private-farm-v2:${uid}:0:${row.id}`).storage,farm=new PrivateFarmStore(storage,owner),command=packet=>call('private-farm',{o:0,viec:'lenh',packet});
 return{db,env,owner,stream,call,command,storage,farm,save,read,actors:spawned.j.pve.actors};
}
const h=await harness(),packet={stream:h.stream,seq:2,casts:[10],hits:h.actors.map(a=>({id:a.spawn.id,cast:0}))};
const hit=await h.command(packet);assert.equal(hit.status,200,'the authenticated gateway must register a paid cast and bind same-packet hits');
const binding=hit.j.pve.casts[0];assert.ok(binding.id);assert.equal(binding.skill,10);assert.equal(binding.seq,2);assert.equal(binding.index,0);
assert.equal((await h.read()).srv.mau.mp,998);for(let i=0;i<2;i++)assert.equal(hit.j.pve.actors[i].hp,h.actors[i].hp-binding.damage);
const stable=structuredClone(h.storage.rows),paidBefore=await h.read();assert.equal((await h.command(packet)).status,200);assert.deepEqual(h.storage.rows,stable);assert.deepEqual(await h.read(),paidBefore);
assert.equal((await h.command({...packet,hits:[{id:h.actors[0].spawn.id,cast:0}]})).status,409);assert.deepEqual(await h.read(),paidBefore);
const delayed=await h.command({stream:h.stream,seq:3,hits:[{id:h.actors[0].spawn.id,cast:binding.id}]});assert.equal(delayed.status,200);assert.equal((await h.read()).srv.mau.mp,998,'delayed hits consume their existing cast without another payment');
assert.deepEqual((await new PrivateFarmStore(h.storage,h.owner).peek()).casts,delayed.j.pve.casts,'cold reads retain exact paid IDs and damage');
for(const bad of [{id:h.actors[0].spawn.id,cast:crypto.randomUUID()},{id:h.actors[0].spawn.id,cast:0},{id:h.actors[0].spawn.id,cast:binding.id,skill:10}])assert.ok([400,409].includes((await h.command({stream:h.stream,seq:4,hits:[bad]})).status));
assert.equal((await h.command({stream:h.stream,seq:4,hits:[{id:h.actors[0].spawn.id,skill:10}]})).status,409,'a learned numeric skill alone is no longer damage authority');
const finished=await h.command({stream:h.stream,seq:4,finish:[binding.id]});assert.equal(finished.status,200);assert.equal(finished.j.pve.casts.length,0);
assert.equal((await h.command({stream:h.stream,seq:5,hits:[{id:h.actors[0].spawn.id,cast:binding.id}]})).status,409);
const newStream=await h.call('private-farm',{o:0,viec:'vao'});assert.equal(newStream.status,200);assert.equal(newStream.j.pve.casts.length,0);
// Lost/rejected DO storage after successful D1 payment must reuse the original receipt.
for(const mode of ['reject','commit']){
 const q=await harness(),p={stream:q.stream,seq:2,casts:[10],hits:[{id:q.actors[0].spawn.id,cast:0}]};q.storage.mode=mode;
 assert.equal((await q.command(p)).status,503);const paid=await q.read();assert.equal(paid.srv.mau.mp,998);const originalId=paid.srv.privateCastPayments.packets[0].casts[0].id;
 q.storage.mode='';const retried=await q.command(p);assert.equal(retried.status,200);assert.equal(retried.j.pve.casts[0].id,originalId);assert.equal((await q.read()).srv.mau.mp,998);assert.equal(retried.j.pve.actors[0].hp,q.actors[0].hp-retried.j.pve.casts[0].damage);
}
// Wrong streams/sequences and invalid hit indexes fail BEFORE D1 payment.
for(const alter of [p=>p.stream=crypto.randomUUID(),p=>p.seq=4,p=>p.hits[0].cast=1,p=>p.casts=[99999]]){
 const q=await harness(),p={stream:q.stream,seq:2,casts:[10],hits:[{id:q.actors[0].spawn.id,cast:0}]};alter(p);assert.notEqual((await q.command(p)).status,200);assert.equal((await q.read()).srv.mau.mp,1000);assert.equal((await q.read()).srv.privateCastPayments,undefined);
}
const passive=await harness();assert.equal((await passive.command({stream:passive.stream,seq:2,casts:[75],hits:[{id:passive.actors[0].spawn.id,cast:0}]})).status,409);assert.equal((await passive.read()).srv.mau.mp,1000);
const cooldown=await harness(),coolPacket={stream:cooldown.stream,seq:2,casts:[20]};assert.equal((await cooldown.command(coolPacket)).status,200);const cdMp=(await cooldown.read()).srv.mau.mp;
const cdEnter=await cooldown.call('private-farm',{o:0,viec:'vao'});assert.equal((await cooldown.command({stream:cdEnter.j.pve.stream,seq:1,casts:[20]})).status,409);assert.equal((await cooldown.read()).srv.mau.mp,cdMp);
console.log('Private gateway paid-cast binding: real D1 debit once for AOE/delayed hits, durable UUID and damage, strict index/ID/legacy-skill rejection, replay, coldload, finish, reenter cooldown, prepayment denial and ambiguous DO persistence checked. Native event lifetime/pulse/spatial and authoritative pulse mana remain activation gates.');
