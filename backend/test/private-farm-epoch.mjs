import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeDB} from './d1shim.mjs';
import worker from '../src/index.js';
import {Phong} from '../src/phong/index.js';
import {PrivateFarmStore} from '../src/private-farm-store.js';
import {tinhChiso} from '../src/chiso.js';
async function harness(){
 const db=makeDB(fileURLToPath(new URL('../schema.sql',import.meta.url))),rooms=new Map(),env={DB:db,SESSION_KEY:'k',SESSION_TTL:'604800',TEST_MODE:'1',PRIVATE_FARM_V2:'1',ASSETS:{fetch:async()=>new Response('',{status:404})}};let cookie='',onRoom=null;
 env.PHONG={idFromName:n=>n,get:id=>({fetch:async req=>{if(!id.startsWith('private-farm-v2:'))return new Response(JSON.stringify({ai:[],tin:[],tinId:0,online:1}));if(!rooms.has(id)){const storage={rows:new Map(),mode:'',async list({prefix}){return structuredClone(new Map([...this.rows].filter(([k])=>k.startsWith(prefix))));},async transaction(fn){const next=structuredClone(this.rows);await fn({put:async(k,v)=>next.set(k,structuredClone(v)),delete:async k=>next.delete(k),setAlarm:async()=>{},deleteAlarm:async()=>{}});if(this.mode==='reject')throw Error('storage-rejected');this.rows=next;if(this.mode==='commit')throw Error('response-lost');}};rooms.set(id,{storage,ph:new Phong({id,storage},env)});}if(onRoom){const f=onRoom;onRoom=null;f();}return rooms.get(id).ph.fetch(req);}})};
 async function call(path,body){const r=await worker.fetch(new Request('https://test/api/'+path,{method:'POST',headers:{'content-type':'application/json',Cookie:cookie},body:JSON.stringify(body)}),env);if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];return{status:r.status,j:await r.json()};}
 await call('dang-ky',{ten:'admission_fixture',mk:'secret123'});await call('nv/0',{hero:{name:'KiemThu',series:0,sex:'m'}});const uid=(await db.prepare('SELECT id FROM users WHERE ten=?').bind('admission_fixture').first()).id,row=await db.prepare('SELECT id,data FROM characters WHERE user_id=? AND slot=0').bind(uid).first(),owner={uid,slot:0,characterId:row.id,zone:145};
 const hero={...JSON.parse(row.data),lvl:40,exp:0,gold:0,bag:[],equip:{},skills:{},srv:{vt:{z:145,x:100,y:100,c:0,t:Date.now()},mau:{hp:100}},viTri:{z:145,x:100,y:100}},save=h=>db.prepare('UPDATE characters SET data=? WHERE user_id=? AND slot=0').bind(JSON.stringify(h),uid).run(),read=async()=>JSON.parse((await db.prepare('SELECT data FROM characters WHERE user_id=? AND slot=0').bind(uid).first()).data);await save(hero);
 const entered=await call('private-farm',{o:0,viec:'vao'});assert.equal(entered.status,200);const stream=entered.j.pve.stream;const spawned=await call('private-farm',{o:0,viec:'lenh',packet:{stream,seq:1,spawn:[{i:0,x:110,y:100}]}});assert.equal(spawned.status,200);const actor=spawned.j.pve.actors[0],storage=rooms.get(`private-farm-v2:${uid}:0:${row.id}`).storage,farm=new PrivateFarmStore(storage,owner),hit={o:0,viec:'lenh',packet:{stream,seq:2,hits:[{id:actor.spawn.id,skill:0}]}};
 return{db,env,owner,hero,save,read,call,stream,actor,storage,farm,hit,observe:f=>{onRoom=f;}};
}

const h=await harness(),opened=await h.call('private-position',{o:0});assert.equal(opened.status,200);
assert.equal((await h.call('private-farm',h.hit)).status,409,'adopting position authority invalidates old unbound stream');
const entry=await h.call('private-farm',{o:0,viec:'vao'});assert.equal(entry.status,200);const bound=entry.j.pve.stream;
const ticket=opened.j.position;let seq=0;const pulse=z=>h.call('nhip',{o:0,s:{z,x:100,y:100,c:0},position:{cid:ticket.cid,stream:ticket.stream,seq:++seq}});
assert.equal((await pulse(145)).status,200);assert.equal((await h.call('private-farm',{o:0,viec:'lenh',packet:{stream:bound,seq:1,hits:[{id:h.actor.spawn.id,skill:0}]}})).status,200,'same-zone pulse does not cancel stream');
const injured=(await h.farm.read()).actors[0].hp;assert.ok(injured<h.actor.hp);const before=structuredClone(h.storage.rows);
assert.equal((await pulse(53)).status,200);assert.equal((await pulse(145)).status,200);
assert.equal((await h.call('private-farm',{o:0,viec:'lenh',packet:{stream:bound,seq:2,hits:[{id:h.actor.spawn.id,skill:0}]}})).status,409,'A to B to A cannot revive prior stream');assert.deepEqual(h.storage.rows,before,'old stream changes no actor, budget, ACK or outbox');
const fresh=await h.call('private-farm',{o:0,viec:'vao'});assert.equal(fresh.status,200);assert.notEqual(fresh.j.pve.stream,bound);assert.equal(fresh.j.pve.actors[0].spawn.id,h.actor.spawn.id);assert.equal(fresh.j.pve.actors[0].hp,injured,'reentry keeps wounded actor instead of reroll/refill');
const rebind=await h.call('private-position',{o:0});assert.equal(rebind.status,200);assert.equal((await h.call('private-farm',{o:0,viec:'xem'})).status,409,'writer nonce replacement also requires fresh farm stream');
console.log('Private epoch: adoption/leave-return/rebind cancel prior streams, same-zone pulse retains them; reentry preserves actor UUID and woundedHP');
