import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {damBaoBang} from '../src/schema.js';
import {chayCoThu} from '../src/nguyentu.js';
import {travel} from '../src/api/travel.js';
import {issueDrinkStream} from '../src/drink-stream.js';
import {grantNpcLuck} from '../src/npc-luck.js';
import VA from '../src/vuot-ai.json';
import VD from '../src/viem-de.json';
import {openDrinkStream} from '../src/api/drink-stream.js';
import {nhip} from '../src/api/nhip.js';
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url))),env={REALM_COMPAT:'1',DB};await damBaoBang(env);DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'orphanproof','fixture','fixture')");let cid,stream,failures=0;
const row=()=>DB.raw.prepare('SELECT id,data,ver FROM characters WHERE user_id=1 AND slot=0').get(),read=()=>JSON.parse(row().data),write=h=>DB.raw.prepare('UPDATE characters SET data=?').run(JSON.stringify(h));
function reset(activity,dead=false){DB.raw.exec('DELETE FROM characters');const z=activity==='va'?480:VD.bai,at=activity==='va'?VA.vao:VD.vao,h={name:'OrphanProof',lvl:100,gold:10000,exp:1234,bag:[],equip:{},viTri:{z,x:at[0],y:at[1]},[activity]:{luot:2,dang:null},srv:{vt:{z,x:at[0],y:at[1],t:Date.now(),credit:0},mau:{hp:dead?0:123,mp:4,t:Date.now()},...(dead?{chet:{id:crypto.randomUUID(),luc:Date.now()}}:{})}};grantNpcLuck(h);DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').run(JSON.stringify(h));cid=row().id;stream=issueDrinkStream(h,cid).stream;write(h);}
const call=async(body,handler=travel)=>{const r=await chayCoThu({env,nd:{id:1},request:new Request('https://fixture',{method:'POST',body:JSON.stringify({o:0,...body})})},handler);return {status:r.status,...await r.json()};};
const packet=()=>({cid,stream,seq:(read().srv.travel?.streams?.[stream]?.seq??0)+1,from:read().viTri.z,epoch:read().srv.travelEpoch??0});
const prepare=async()=>{const info=await call({kind:'revive-info'});assert.ok(info.recover,'server must offer signed orphan recovery');return {kind:'activity-recover',activity:info.recover.activity,run:info.recover.run,intent:packet()};};
const check=async(name,fn)=>{try{await fn();console.log('PASS '+name);}catch(e){failures++;console.error('FAIL '+name+': '+e.message);}finally{DB.raw.exec('DROP TRIGGER IF EXISTS fail_orphan');}};
for(const activity of ['va','vd'])await check(activity+' orphan transfer preserves HP buffs resources and history and replays once',async()=>{
  for(const dead of [false,true]){reset(activity,dead);const before=row(),body=await prepare();assert.deepEqual(row(),before);const result=await call(body);assert.equal(result.status,200);const h=read(),saved=row();assert.equal(h.viTri.z,activity==='va'?VA.ve.z:37);assert.deepEqual(h.srv.mau,JSON.parse(before.data).srv.mau);assert.deepEqual(h.srv.chet,JSON.parse(before.data).srv.chet);assert.equal(h.gold,10000);assert.equal(h.exp,1234);assert.equal(h[activity].luot,2);assert.ok(h.npcStates[441]);assert.equal(result.health.hp,dead?0:123);assert.equal(h.srv.travelEpoch,1);assert.equal((await call(body)).travel.replay,true);assert.deepEqual(row(),saved);assert.equal(DB.raw.prepare('SELECT COUNT(*) n FROM vuot_ai').get().n,0);assert.equal(DB.raw.prepare('SELECT COUNT(*) n FROM viem_de').get().n,0);}
});
await check('malformed or active run records are never discarded by orphan recovery',async()=>{
  for(const dangling of [{run:crypto.randomUUID()},false,0,'',[],true]){reset('vd');const body=await prepare(),h=read();h.vd.dang=dangling;write(h);const before=row();assert.equal((await call(body)).status,409);assert.deepEqual(row(),before);assert.equal((await call({kind:'revive-info'})).recover,null);}
});
await check('failed recovery write rolls back movement epoch and receipt',async()=>{
  reset('va');const body=await prepare(),before=row();DB.raw.exec("CREATE TRIGGER fail_orphan BEFORE UPDATE OF data ON characters BEGIN SELECT RAISE(ABORT,'orphan rollback'); END;");await assert.rejects(()=>call(body),/orphan rollback/);assert.deepEqual(row(),before);DB.raw.exec('DROP TRIGGER fail_orphan');assert.equal((await call(body)).status,200);assert.equal((await call(body)).travel.replay,true);
});
await check('new active run rejects stale recovery token even with a fresh origin intent',async()=>{
  reset('va');const body=await prepare(),h=read();h.va.dang={run:crypto.randomUUID(),cap:2,bai:480,bd:Date.now(),dot:1,ket:0};write(h);const before=row();assert.equal((await call({...body,intent:packet()})).status,409);assert.deepEqual(row(),before);
});
await check('startup cannot silently move invalid VA anchors to a public town',async()=>{
  for(const z of [464,480])for(const active of [false,true]){reset('va');const h=read();h.viTri={z,x:1e8,y:1e8};h.srv.vt={...h.viTri,t:Date.now(),credit:0};if(active)h.va.dang={run:crypto.randomUUID(),cap:z===480?2:1,bai:z,dot:1,ket:0,bd:Date.now()};write(h);const before=row();assert.equal((await call({},openDrinkStream)).status,409);assert.deepEqual(row(),before);}
});
await check('concurrent new entry wins CAS without being erased by orphan recovery retry',async()=>{
  reset('va');const body=await prepare(),batch=DB.batch;let injected=false,winner;
  DB.batch=async commands=>{if(!injected){injected=true;assert.equal((await call({kind:'activity-enter',activity:'va',cap:2,intent:body.intent})).status,200);winner=row();}return batch(commands);};
  try{assert.equal((await call(body)).status,409);assert.equal(injected,true);assert.deepEqual(row(),winner);assert.ok(read().va.dang.run);}finally{DB.batch=batch;}
});
await check('orphan VA and VD cannot bypass recovery with a raw public-zone pulse',async()=>{
  for(const activity of ['va','vd']){reset(activity);const before=row();assert.equal((await call({s:{z:53,x:7548,y:3966},hp:100},nhip)).status,409);assert.deepEqual(row(),before);assert.equal((await call(await prepare())).status,200);}
});
if(failures)process.exitCode=1;
