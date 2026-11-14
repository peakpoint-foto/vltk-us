import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {chayCoThu} from '../src/nguyentu.js';
import {openPveWorld} from '../src/api/pve-world.js';
import {nativeAssets,nativeNamespace} from './pve-fixtures.mjs';
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));
DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'owner','fixture','fixture'),(2,'peer','fixture','fixture')");
const env={DB,ASSETS:nativeAssets,PVE_ACTOR_PREVIEW:'1'};
const base=()=>({name:'Owner',lvl:30,gold:123,exp:5,bag:[],skills:{},attr:{},equip:{},viTri:{z:19,x:100,y:100}});
const row=()=>DB.raw.prepare('SELECT id,data,ver FROM characters WHERE user_id=1 AND slot=0').get();
const read=()=>JSON.parse(row().data);
const update=hero=>DB.raw.prepare('UPDATE characters SET data=? WHERE id=?').run(JSON.stringify(hero),row().id);
const call=async(handler,body,uid=1)=>chayCoThu({env,nd:{id:uid,ten:uid===1?'owner':'peer'},request:new Request('https://fixture',{method:'POST',body:JSON.stringify(body)})},handler);
const stream=async(body,uid)=>call((await import('../src/api/pve-stream.js')).openPveStream,body,uid);
async function admitted(){const cid=row().id,response=await call(openPveWorld,{o:0,cid,zone:19});assert.equal(response.status,200,await response.clone().text());return {o:0,cid,zone:19,membership:read().srv.pve.epoch};}
let passed=0,failed=0;
const test=async(name,fn)=>{try{DB.raw.exec('DELETE FROM characters');DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').run(JSON.stringify(base()));env.PVE_ACTOR_PREVIEW='1';env.PVE_WORLDS=nativeNamespace(env);await fn();passed++;console.log('PASS '+name);}catch(e){failed++;console.log('FAIL '+name+': '+e.message);}};
await test('authenticated owner gets stable stream bound to current D1 membership without asset writes',async()=>{
  const body=await admitted(),before=row(),one=await stream(body);assert.equal(one.status,200,await one.clone().text());const a=(await one.json()).action,b=(await(await stream(body)).json()).action;assert.deepEqual(a,b);assert.equal(a.cid,body.cid);assert.equal(a.membership,body.membership);assert.equal(a.seq,0);assert.deepEqual(row(),before);
});
await test('unadmitted, missing visit, corrupt source or embedded actors cannot issue',async()=>{
  let response=await stream({o:0,cid:row().id,zone:19,membership:crypto.randomUUID()});assert.equal(response.status,409);
  const body=await admitted(),good=read();for(const corrupt of ['visit','source','actors']){update(structuredClone(good));if(corrupt==='visit')DB.raw.prepare('DELETE FROM pve_visits WHERE character_id=?').run(body.cid);else{const h=read();if(corrupt==='source')h.srv.pve.world.hpSource='0'.repeat(64);else h.srv.pve.actors=[];update(h);}assert.equal((await stream(body)).status,409);if(corrupt==='visit')DB.raw.prepare('INSERT INTO pve_visits(character_id,revision) VALUES(?,0)').run(body.cid);}
});
await test('raw identities and unexpected client context or stats are rejected',async()=>{
  const body=await admitted();for(const patch of [{cid:String(body.cid)},{o:'0'},{zone:'19'},{uid:1},{context:{}},{damage:999},{membership:crypto.randomUUID()}])assert.equal((await stream({...body,...patch})).status,Object.hasOwn(patch,'membership')?409:400);
  assert.equal((await stream(body,2)).status,409);assert.equal((await stream({...body,cid:body.cid+1})).status,409);
});
await test('disabled preview or missing namespace does not issue stream or mutate hero',async()=>{
  const body=await admitted(),before=row();env.PVE_ACTOR_PREVIEW='0';assert.equal((await stream(body)).status,404);env.PVE_ACTOR_PREVIEW='1';const ns=env.PVE_WORLDS;delete env.PVE_WORLDS;assert.equal((await stream(body)).status,503);env.PVE_WORLDS=ns;assert.deepEqual(row(),before);assert.equal(ns.worlds.get('field-19').host.qcDon.size,0);
});
await test('leave/reentry requires fresh membership and retires previous stream',async()=>{
  const old=await admitted(),first=(await(await stream(old)).json()).action;for(const zone of [319,19]){const h=read();h.viTri.z=zone;update(h);}assert.equal((await stream(old)).status,409);const fresh=await admitted();assert.notEqual(fresh.membership,old.membership);const next=(await(await stream(fresh)).json()).action;assert.notEqual(next.id,first.id);assert.equal((await stream(old)).status,409);
});
await test('character replacement while awaiting DO response cannot acknowledge old owner',async()=>{
  const body=await admitted(),ns=env.PVE_WORLDS;let changed=false;ns.onResponse=async()=>{if(changed)return;changed=true;DB.raw.exec('DELETE FROM characters');DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').run(JSON.stringify({...base(),gold:777}));};const response=await stream(body);assert.equal(response.status,409);assert.equal(read().gold,777);assert.notEqual(row().id,body.cid);
});
await test('same CID unrelated update retries and reuses issued stream without overwriting gold',async()=>{
  const body=await admitted(),ns=env.PVE_WORLDS;let calls=0;ns.onResponse=async()=>{calls++;if(calls===1){const h=read();h.gold+=77;update(h);}};const response=await stream(body);assert.equal(response.status,200,await response.clone().text());assert.equal(read().gold,200);assert.ok(calls>=2);assert.equal(ns.worlds.get('field-19').host.qcDon.size,1);
});
await test('DO checks D1 again when owner changes before its issuance begins',async()=>{
  const body=await admitted(),ns=env.PVE_WORLDS,get=ns.get.bind(ns);let changed=false;ns.get=id=>{const stub=get(id);return {fetch:async(input,init)=>{if(new URL(input).pathname==='/stream'&&!changed){changed=true;DB.raw.exec('DELETE FROM characters');DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').run(JSON.stringify({...base(),gold:888}));}return stub.fetch(input,init);}};};assert.equal((await stream(body)).status,409);assert.equal(read().gold,888);assert.equal(ns.worlds.get('field-19').host.qcDon.size,0);
});
for(const boundary of [2,3])await test(`DO owner replacement at D1 read${boundary} cannot return an acknowledged stream`,async()=>{
  const body=await admitted(),world=env.PVE_WORLDS.worlds.get('field-19');let reads=0;
  world.env={...env,DB:{prepare(sql){const prepared=DB.prepare(sql);return {bind(...args){const bound=prepared.bind(...args);return {first:async()=>{reads++;if(reads===boundary){DB.raw.exec('DELETE FROM characters');DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').run(JSON.stringify({...base(),gold:900+boundary}));}return bound.first();}};}};}}};
  const response=await stream(body);assert.equal(response.status,409);assert.equal((await response.json()).action,undefined);assert.equal(read().gold,900+boundary);assert.equal(world.host.qcDon.size,boundary===2?0:1);
});
await test('internal DO route rejects client context and a different world identity',async()=>{
  const body=await admitted(),ns=env.PVE_WORLDS,stub=ns.get(ns.idFromName('field-19'));
  for(const [owner,status] of [[{...body,uid:1,context:{}},400],[{...body,uid:1,zone:2},409],[{...body,uid:2},409]]){const response=await stub.fetch('https://pve/stream',{method:'POST',body:JSON.stringify(owner)});assert.equal(response.status,status);}
  assert.equal(ns.worlds.get('field-19').host.qcDon.size,0);
});
console.log(`${passed} PvE stream owner checks passed; ${failed} failed`);process.exitCode=failed?1:0;
