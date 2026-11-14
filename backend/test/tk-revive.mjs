import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {damBaoBang} from '../src/schema.js';
import {chayCoThu} from '../src/nguyentu.js';
import {travel} from '../src/api/travel.js';
import {nhip} from '../src/api/nhip.js';
import {issueDrinkStream} from '../src/drink-stream.js';
import {grantNpcLuck} from '../src/npc-luck.js';
import {movementLanding} from '../src/movement-terrain.js';
import {tinhChiso} from '../src/chiso.js';
import TK from '../src/tong-kim.json';
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url))),env={DB,PHONG:{idFromName:n=>n,get:()=>({fetch:async()=>Response.json({})})}};
await damBaoBang(env);DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'tkrevive','fixture','fixture')");
const row=()=>DB.raw.prepare('SELECT id,data,ver FROM characters WHERE user_id=1 AND slot=0').get(),read=()=>JSON.parse(row().data);
const write=h=>DB.raw.prepare('UPDATE characters SET data=? WHERE user_id=1 AND slot=0').run(JSON.stringify(h));
let cid,stream,passed=0;
function reset(phe=0){
  DB.raw.exec('DELETE FROM characters; DELETE FROM tong_kim');
  const position=movementLanding(TK.bai,...TK.phe[phe].hau.diem[1]);
  const hero={name:'TKRevive',lvl:90,exp:1234,gold:5678,bag:[],equip:{},viTri:position,srv:{vt:{...position,t:Date.now(),credit:0},mau:{hp:0,mp:0,t:Date.now()},chet:{id:crypto.randomUUID(),luc:Date.now()-9000}}};
  grantNpcLuck(hero);DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').run(JSON.stringify(hero));cid=row().id;
  stream=issueDrinkStream(hero,cid).stream;write(hero);
  DB.raw.prepare('INSERT INTO tong_kim(user_id,slot,phe,diem) VALUES(1,0,?,42)').run(phe);
}
const call=async(body,handler=travel)=>{const r=await chayCoThu({env,nd:{id:1,ten:'tkrevive'},request:new Request('https://fixture',{method:'POST',body:JSON.stringify({o:0,...body})})},handler);return {status:r.status,...await r.json()};};
const packet=async()=>{const info=await call({kind:'revive-info'});assert.equal(info.status,200);return {kind:'revive',death:info.death.id,intent:{cid,stream,seq:(read().srv.travel?.streams?.[stream]?.seq??0)+1,from:TK.bai,epoch:read().srv.travelEpoch??0}};};
async function test(name,run){await run();passed++;console.log('PASS '+name);}
await test('both factions revive at server camp with full TK health in one replayable effect',async()=>{
  for(const phe of [0,1]){reset(phe);const before=read(),body=await packet(),result=await call({...body,hp:99999,mp:99999,x:1,y:1,phe:1-phe});
    assert.equal(result.status,200,result.loi);const hero=read(),stats=tinhChiso(hero),target=movementLanding(TK.bai,...TK.phe[phe].hau.diem[0]);
    assert.deepEqual(hero.viTri,target);assert.equal(hero.srv.mau.hp,stats.hpMax);assert.equal(hero.srv.mau.mp,stats.mpMax);assert.equal(hero.srv.chet,undefined);assert.equal(hero.npcStates?.[441],undefined);
    assert.equal(hero.srv.travelEpoch,1);assert.equal(hero.gold,before.gold);assert.equal(hero.exp,before.exp);
    const saved=row();assert.equal((await call(body)).travel.replay,true);assert.deepEqual(row(),saved);
  }
});
await test('server clock refuses early future missing and invalid death times with no write',async()=>{
  for(const luc of [Date.now(),Date.now()+60000,undefined,NaN,-1,'yesterday']){reset();const hero=read();hero.srv.chet.luc=luc;write(hero);const body=await packet(),before=row();const result=await call({...body,now:Date.now()+60000,waited:999});assert.equal(result.status,409);assert.deepEqual(row(),before);}
});
await test('destination override, unsigned, absent faction and stale identity cannot grant revive',async()=>{
  reset();const body=await packet(),before=row();
  for(const bad of [{...body,z:53},{...body,intent:undefined},{...body,intent:{...body.intent,epoch:1}},{...body,death:crypto.randomUUID()},{...body,intent:{...body.intent,stream:crypto.randomUUID()}}]){assert.ok((await call(bad)).status>=400);assert.deepEqual(row(),before);}
  DB.raw.exec('DELETE FROM tong_kim');assert.equal((await call(body)).status,403);assert.deepEqual(row(),before);
});
await test('failed CAS transaction leaves corpse buff location epoch and receipt untouched',async()=>{
  reset();const body=await packet(),before=row();DB.raw.exec("CREATE TRIGGER tk_revive_fail BEFORE UPDATE OF data ON characters BEGIN SELECT RAISE(ABORT,'tk revive rollback'); END");
  try{await assert.rejects(()=>call(body),/tk revive rollback/);assert.deepEqual(row(),before);}finally{DB.raw.exec('DROP TRIGGER tk_revive_fail');}
  assert.equal((await call(body)).status,200);assert.equal((await call(body)).travel.replay,true);
});
await test('faction change between read and commit cannot grant the old camp',async()=>{
  reset();const body=await packet(),batch=DB.batch;let changed=false;
  DB.batch=async commands=>{if(!changed){changed=true;DB.raw.exec('UPDATE tong_kim SET phe=1');}return batch(commands);};
  try{const result=await call(body);assert.equal(changed,true);assert.equal(result.status,200);assert.deepEqual(read().viTri,movementLanding(TK.bai,...TK.phe[1].hau.diem[0]));}finally{DB.batch=batch;}
});
await test('new death survives old receipt replay and old death cannot revive it',async()=>{
  reset();const body=await packet();assert.equal((await call(body)).status,200);const hero=read();hero.srv.chet={id:crypto.randomUUID(),luc:Date.now()-9000};hero.srv.mau.hp=0;grantNpcLuck(hero);write(hero);const before=row(),replay=await call(body);
  assert.equal(replay.travel.replay,true);assert.equal(replay.health.hp,0);assert.equal(replay.death.id,hero.srv.chet.id);assert.deepEqual(row(),before);
  assert.equal((await call({...body,intent:{...body.intent,seq:2,epoch:1}})).status,409);assert.deepEqual(row(),before);
});
await test('late pre-revive pulse cannot undo same-zone revive or mutate rewards presence and resources',async()=>{
  reset();const body=await packet(),old={cid,epoch:0};assert.equal((await call(body)).status,200);const before=row();
  for(const frame of [undefined,old,{cid:cid+1,epoch:1}]){const result=await call({s:{z:TK.bai,x:1,y:1,hp:0,mp:0},frame,k:[[TK.bai,1]],chet:1},nhip);assert.equal(result.status,409);assert.deepEqual(row(),before);}
  const live=read(),result=await call({s:{z:TK.bai,x:live.viTri.x,y:live.viTri.y,hp:100,mp:100},frame:{cid,epoch:1}},nhip);assert.equal(result.status,200);assert.ok(read().srv.mau.hp>0);assert.equal(read().srv.chet,undefined);
});
await test('already-started old pulse loses CAS to revive then retries into the life fence',async()=>{
  reset();const body=await packet(),corpse=read(),batch=DB.batch;let injected=false,winner;
  DB.batch=async commands=>{
    if(!injected&&commands.some(command=>/^UPDATE characters SET data/.test(command._sql))){
      injected=true;assert.equal((await call(body)).status,200);winner=row();
    }
    return batch(commands);
  };
  try{
    const result=await call({s:{z:TK.bai,x:corpse.viTri.x,y:corpse.viTri.y,hp:0,mp:0},frame:{cid,epoch:0}},nhip);
    assert.equal(injected,true,'must pause a real character write, not a fabricated stale request');
    assert.equal(result.status,409);assert.equal(result.ma,'tk-life-changed');assert.deepEqual(row(),winner);
  }finally{DB.batch=batch;}
});
console.log(`All ${passed} TK revive groups passed`);
