import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {damBaoBang} from '../src/schema.js';
import {chayCoThu} from '../src/nguyentu.js';
import {travel} from '../src/api/travel.js';
import {vuotAi} from '../src/api/vuotai.js';
import {viemDe} from '../src/api/viemde.js';
import {issueDrinkStream} from '../src/drink-stream.js';
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url))),env={DB,PHONG:{idFromName:n=>n,get:()=>({fetch:async()=>Response.json({co:1,xong:0,giet:0,tong:12})})}};await damBaoBang(env);DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'entryproof','fixture','fixture')");
const row=()=>DB.raw.prepare('SELECT id,data,ver FROM characters WHERE user_id=1 AND slot=0').get(),hero=()=>JSON.parse(row().data);let cid,stream,failures=0;
function reset(){DB.raw.exec('DELETE FROM characters;DELETE FROM vuot_ai;DELETE FROM viem_de');const h={name:'EntryProof',lvl:100,gold:100000,exp:1000,bag:[],equip:{},viTri:{z:53,x:7548,y:3966},srv:{vt:{z:53,x:7548,y:3966,t:Date.now(),credit:0},mau:{hp:123,mp:4,t:Date.now()}}};DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').run(JSON.stringify(h));cid=row().id;stream=issueDrinkStream(h,cid).stream;DB.raw.prepare('UPDATE characters SET data=?').run(JSON.stringify(h));}
const packet=()=>({cid,stream,seq:(hero().srv.travel?.streams?.[stream]?.seq??0)+1,from:hero().viTri.z,epoch:hero().srv.travelEpoch??0});
const call=async(body,fn=travel)=>{const r=await chayCoThu({env,nd:{id:1,ten:'entryproof'},request:new Request('https://fixture',{method:'POST',body:JSON.stringify({o:0,...body})})},fn);return {status:r.status,...await r.json()};};
const entry=activity=>({kind:'activity-enter',activity,...(activity==='va'?{cap:2}:{}),intent:packet()});
const check=async(name,fn)=>{try{await fn();console.log('PASS '+name);}catch(e){failures++;console.error('FAIL '+name+': '+e.message);}finally{DB.raw.exec('DROP TRIGGER IF EXISTS fail_entry');}};
for(const activity of ['va','vd']){
  const alias=activity==='va'?vuotAi:viemDe;
  await check(activity+' exact entry retry after exit does not open another run',async()=>{
    reset();const body=entry(activity);assert.equal((await call({...body,viec:'vao'},alias)).status,200);const entered=row(),run=hero()[activity].dang.run;assert.equal((await call(body)).travel.replay,true);assert.deepEqual(row(),entered);
    const h=hero();stream=issueDrinkStream(h,cid).stream;DB.raw.prepare('UPDATE characters SET data=?').run(JSON.stringify(h));const info=await call({kind:'revive-info'});await call({kind:'activity-exit',activity,run:info.activity.run,intent:packet()});const closed=row();const replay=await call({...body,viec:'vao'},alias);assert.equal(replay.status,200);assert.deepEqual(row(),closed,'an old entry packet cannot start or charge run B');assert.equal(replay.nv[activity].dang,null);assert.equal(replay.travel.replay,true);assert.ok(run);
  });
  await check(activity+' shared entry route keeps health and rolls back fee/receipt on failure',async()=>{
    reset();const body=entry(activity),before=row();DB.raw.exec("CREATE TRIGGER fail_entry BEFORE UPDATE OF data ON characters BEGIN SELECT RAISE(ABORT,'entry rollback'); END;");await assert.rejects(()=>call(body),/entry rollback/);assert.deepEqual(row(),before);DB.raw.exec('DROP TRIGGER fail_entry');const result=await call(body);assert.equal(result.status,200);assert.equal(hero().srv.mau.hp,123);assert.equal(hero().srv.mau.mp,4);assert.equal(hero().gold,100000-(activity==='va'?5000:0));assert.equal(hero().srv.travelEpoch,1);assert.equal(result.travel.kind,'activity-enter');
  });
  await check(activity+' forced duplicate CAS retries to one run and one receipt',async()=>{
    reset();const body=entry(activity),batch=DB.batch;let injected=false,winner;DB.batch=async commands=>{if(!injected){injected=true;assert.equal((await call(body)).status,200);winner=row();}return batch(commands);};try{const result=await call(body);assert.equal(result.status,200);assert.equal(result.travel.replay,true);assert.deepEqual(row(),winner);}finally{DB.batch=batch;}
  });
}
await check('signed entry rejects missing stream, invalid cap, and stale origin without effects',async()=>{
  reset();const before=row();for(const body of [{kind:'activity-enter',activity:'va',cap:2},{...entry('va'),cap:'2'},{...entry('va'),intent:{...packet(),epoch:1}},{...entry('va'),intent:{...packet(),stream:crypto.randomUUID()}}]){assert.ok((await call(body)).status>=400);assert.deepEqual(row(),before);}
});
await check('signed eligibility denials return original canonical row for queue reconciliation',async()=>{
  for(const activity of ['va','vd']){reset();const h=hero();if(activity==='va')h.gold=0;else h.vd={dang:{run:crypto.randomUUID()}};DB.raw.prepare('UPDATE characters SET data=?').run(JSON.stringify(h));const before=row(),reply=await call(entry(activity));assert.equal(reply.status,409);assert.deepEqual(reply.nv,JSON.parse(before.data));assert.equal(reply.character.cid,cid);assert.equal(reply.character.ver,before.ver);assert.equal(reply.drinks.cid,cid);assert.deepEqual(row(),before);}
});
await check('both direct entry aliases reject unsigned requests without changing the character',async()=>{
  for(const fn of [vuotAi,viemDe]){reset();const before=row();assert.equal((await call({viec:'vao',cap:2},fn)).status,409);assert.deepEqual(row(),before);}
});
if(failures)process.exitCode=1;
