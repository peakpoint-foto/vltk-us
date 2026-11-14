import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeDB} from './d1shim.mjs';
import worker from '../src/index.js';
import {Phong} from '../src/phong/index.js';
import {PrivateFarmStore} from '../src/private-farm-store.js';
import {tinhChiso} from '../src/chiso.js';
async function harness(){
 const db=makeDB(fileURLToPath(new URL('../schema.sql',import.meta.url))),rooms=new Map(),env={DB:db,SESSION_KEY:'k',SESSION_TTL:'604800',TEST_MODE:'1',PRIVATE_FARM_V2:'1',ASSETS:{fetch:async()=>new Response('',{status:404})}};let cookie='',onRoom=null;
 env.PHONG={idFromName:n=>n,get:id=>({fetch:async req=>{if(!id.startsWith('private-farm-v2:'))return new Response(JSON.stringify({ai:[],tin:[],tinId:0,online:1}));if(!rooms.has(id)){const storage={rows:new Map(),async list({prefix}){return structuredClone(new Map([...this.rows].filter(([k])=>k.startsWith(prefix))));},async transaction(fn){const next=structuredClone(this.rows);await fn({put:async(k,v)=>next.set(k,structuredClone(v)),delete:async k=>next.delete(k),setAlarm:async()=>{},deleteAlarm:async()=>{}});this.rows=next;}};rooms.set(id,{storage,ph:new Phong({id,storage},env)});}if(onRoom){const f=onRoom;onRoom=null;f();}return rooms.get(id).ph.fetch(req);}})};
 async function call(path,body){const r=await worker.fetch(new Request('https://test/api/'+path,{method:'POST',headers:{'content-type':'application/json',Cookie:cookie},body:JSON.stringify(body)}),env);if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];return{status:r.status,j:await r.json()};}
 await call('dang-ky',{ten:'admission_fixture',mk:'secret123'});await call('nv/0',{hero:{name:'KiemThu',series:0,sex:'m'}});const uid=(await db.prepare('SELECT id FROM users WHERE ten=?').bind('admission_fixture').first()).id,row=await db.prepare('SELECT id,data FROM characters WHERE user_id=? AND slot=0').bind(uid).first(),owner={uid,slot:0,characterId:row.id,zone:145};
 const hero={...JSON.parse(row.data),lvl:40,exp:0,gold:0,bag:[],equip:{},skills:{},srv:{vt:{z:145,x:100,y:100,c:0,t:Date.now()},mau:{hp:100}},viTri:{z:145,x:100,y:100}},save=h=>db.prepare('UPDATE characters SET data=? WHERE user_id=? AND slot=0').bind(JSON.stringify(h),uid).run(),read=async()=>JSON.parse((await db.prepare('SELECT data FROM characters WHERE user_id=? AND slot=0').bind(uid).first()).data);await save(hero);
 const entered=await call('private-farm',{o:0,viec:'vao'});assert.equal(entered.status,200);const stream=entered.j.pve.stream;const spawned=await call('private-farm',{o:0,viec:'lenh',packet:{stream,seq:1,spawn:[{i:0,x:110,y:100}]}});assert.equal(spawned.status,200);const actor=spawned.j.pve.actors[0],storage=rooms.get(`private-farm-v2:${uid}:0:${row.id}`).storage,farm=new PrivateFarmStore(storage,owner),hit={o:0,viec:'lenh',packet:{stream,seq:2,hits:[{id:actor.spawn.id,skill:0}]}};
 return{db,env,owner,hero,save,read,call,stream,actor,storage,farm,hit,observe:f=>{onRoom=f;}};
}
const h=await harness(),damage=Math.max(1,Math.round(tinhChiso(await h.read()).dmg.reduce((n,v)=>n+v,0)/2)),hit=await h.call('private-farm',h.hit);assert.equal(hit.status,200,'gateway must supply its fresh saved-hero authority inside the store queue');assert.equal(hit.j.pve.actors[0].hp,h.actor.hp-damage);assert.equal((await h.farm.read()).budget.tokens,15);
assert.deepEqual((await h.call('private-farm',h.hit)).j,hit.j,'accepted hit replay does not spend damage/tokens again');
for(const patch of [{damage:999999},{crit:1},{level:200}])assert.equal((await h.call('private-farm',{...h.hit,packet:{...h.hit.packet,seq:3,hits:[{...h.hit.packet.hits[0],...patch}]}})).status,400);
assert.equal((await h.call('private-farm',{...h.hit,authority:{hero:{lvl:200}}})).status,400);assert.equal((await h.call('private-farm',{...h.hit,packet:{...h.hit.packet,seq:3,hits:[{id:h.actor.spawn.id,skill:99999}]}})).status,403);
// A caller that passed Worker admission must still revalidate after waiting for the DO queue.
async function queuedChange(change,expected=409,request='hit'){
 const q=await harness();let release,notify,reached;const held=new Promise(r=>release=r),entered=new Promise(r=>notify=r),arrived=new Promise(r=>reached=r);
 const blocking=q.farm.work(async()=>{notify();await held;},{write:false});await entered;const before=structuredClone(q.storage.rows);q.observe(reached);
 const pending=q.call('private-farm',request==='peek'?{o:0,viec:'xem'}:q.hit);await arrived;await change(q);release();await blocking;const result=await pending;assert.equal(result.status,expected);assert.deepEqual(q.storage.rows,before,'denied queued action changes no HP/budget/ack/credit/grants');return q;
}
await queuedChange(async q=>q.save({...await q.read(),srv:{...(await q.read()).srv,vt:{...(await q.read()).srv.vt,c:1}}}));
await queuedChange(async q=>q.save({...await q.read(),srv:{...(await q.read()).srv,chet:{luc:1},mau:{hp:0}}}));
await queuedChange(async q=>q.db.prepare('UPDATE characters SET id=id+100 WHERE user_id=? AND slot=0').bind(q.owner.uid).run());
await queuedChange(async q=>{delete q.env.PRIVATE_FARM_V2;},501);await queuedChange(async q=>q.save({...await q.read(),srv:{...(await q.read()).srv,vt:{...(await q.read()).srv.vt,c:1}}}),409,'peek');
// Fresh stats are read after queue wait, not cached before it.
const stats=await harness();let release,notify,reached;const hold=new Promise(r=>release=r),waiting=new Promise(r=>notify=r),arrived=new Promise(r=>reached=r),block=stats.farm.work(async()=>{notify();await hold;},{write:false});await waiting;stats.observe(reached);const pending=stats.call('private-farm',stats.hit);await arrived;const stronger={...await stats.read(),start:{str:100}};await stats.save(stronger);release();await block;const result=await pending,actual=Math.max(1,Math.round(tinhChiso(stronger).dmg.reduce((n,v)=>n+v,0)/2));assert.equal(result.status,200);assert.equal(result.j.pve.actors[0].hp,stats.actor.hp-actual);
// Owner/mode/life changes during async packet processing must fail confirmation BEFORE commit.
for(const change of [q=>q.save({...q.saved,srv:{...q.saved.srv,vt:{...q.saved.srv.vt,c:1}}}),q=>q.save({...q.saved,srv:{...q.saved.srv,chet:{luc:1},mau:{hp:0}}}),q=>q.db.prepare('UPDATE characters SET id=id+100 WHERE user_id=? AND slot=0').bind(q.owner.uid).run()]){
 const q=await harness();q.saved=await q.read();q.storage.rows.get('pve:v2:zone:145:actor:0').hp=1;const before=structuredClone(q.storage.rows),digest=crypto.subtle.digest.bind(crypto.subtle);let once=true;
 crypto.subtle.digest=async(...args)=>{const output=await digest(...args);if(once){once=false;await change(q);}return output;};try{assert.equal((await q.call('private-farm',q.hit)).status,409);assert.deepEqual(q.storage.rows,before);}finally{crypto.subtle.digest=digest;}
}
const marker=await harness(),saved=await marker.read();await marker.save({...saved,srv:{...saved.srv,privateFarmBossV2:{v:999}}});const privatePh=new Phong({id:`private-farm-v2:${marker.owner.uid}:0:${marker.owner.characterId}`,storage:marker.storage},marker.env);assert.equal((await privatePh.fetch(new Request('https://phong/private-farm',{method:'POST',body:JSON.stringify({owner:marker.owner,viec:'xem'})}))).status,409,'unknown markers never authorize gateway gameplay');
// Actual API HP0 -> durable death -> existing publication -> persisted pulse claim.
const kill=await harness();kill.storage.rows.get('pve:v2:zone:145:actor:0').hp=1;const died=await kill.call('private-farm',kill.hit);assert.equal(died.status,200);assert.equal(died.j.pve.actors.length,0);const earned=(await kill.farm.read()).deaths[0];assert.ok(earned);await kill.farm.publish(kill.db);const pulse=await kill.call('nhip',{o:0,s:{z:145,x:100,y:100,c:0},hp:100,mp:100});assert.equal(pulse.status,200);assert.equal(pulse.j.pveKq.kn,earned.kn);assert.equal((await kill.read()).exp,earned.kn);
// Admission is paired even on internal readonly operations.
await assert.rejects(kill.farm.peek({admit:async()=>({})}),/admission-pair/);
console.log('Queued private gateway: authenticated saved-hero hits, replay, strict intent, current owner/mode/life/flag/markers at queue entry and before commit, fresh stats, denied-action rollback and real API death/publish/claim checked; spatial/cast/mana/client still gated');
