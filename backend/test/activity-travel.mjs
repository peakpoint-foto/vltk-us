import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {damBaoBang} from '../src/schema.js';
import {chayCoThu} from '../src/nguyentu.js';
import {travel} from '../src/api/travel.js';
import {vuotAi} from '../src/api/vuotai.js';
import {viemDe} from '../src/api/viemde.js';
import {issueDrinkStream} from '../src/drink-stream.js';
import {grantNpcLuck} from '../src/npc-luck.js';
import VA from '../src/vuot-ai.json';
import VD from '../src/viem-de.json';
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));let roomFailure=false,roomResult={co:1,xong:0,giet:6,tong:12},queried=[];
const env={REALM_COMPAT:'1',DB,PHONG:{idFromName:n=>n,get:()=>({fetch:async(url,opt)=>{queried.push(JSON.parse(opt.body));if(roomFailure)throw Error('room offline');return Response.json(roomResult);}})}};await damBaoBang(env);DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'activitytravel','fixture','fixture')");
let cid,stream,failures=0;
const row=()=>DB.raw.prepare('SELECT id,data,ver FROM characters WHERE user_id=1 AND slot=0').get(),read=()=>JSON.parse(row().data),write=h=>DB.raw.prepare('UPDATE characters SET data=? WHERE user_id=1 AND slot=0').run(JSON.stringify(h));
const call=async(body,handler=travel)=>{if(handler!==travel&&body.viec==='vao')body={...body,kind:'activity-enter',activity:handler===vuotAi?'va':'vd',intent:packetForEntry()};const r=await chayCoThu({env,nd:{id:1,ten:'activitytravel'},request:new Request('https://activity.test',{method:'POST',body:JSON.stringify({o:0,...body})})},handler);return {status:r.status,...await r.json()};};
const packetForEntry=()=>({cid,stream,seq:(read().srv.travel?.streams?.[stream]?.seq??0)+1,from:read().viTri.z,epoch:read().srv.travelEpoch??0});
function reset(activity='va',dead=true,completed=false){
  DB.raw.exec('DELETE FROM characters;DELETE FROM vuot_ai;DELETE FROM viem_de');roomFailure=false;roomResult={co:1,xong:0,giet:6,tong:12};queried=[];const z=activity==='va'?VA.cap[1].bai:VD.bai,at=activity==='va'?VA.vao:VD.vao;
  const hero={name:'ActivityTravel',lvl:100,exp:1000,gold:10000,bag:[],equip:{},viTri:{z,x:at[0],y:at[1]},srv:{vt:{z,x:at[0],y:at[1],t:Date.now(),credit:0},mau:{hp:dead?0:123,mp:4,t:Date.now()}}};if(dead)hero.srv.chet={id:crypto.randomUUID(),luc:Date.now()};
  hero[activity]={luot:0,dang:{run:crypto.randomUUID(),bai:z,cap:activity==='va'?2:1,bd:Date.now()-60000,han:1800,ket:completed?1:0,...(activity==='vd'?{phong:'vd-853-u1'}:{dot:completed?28:1,tong:28,dem:0,giet:[]})}};grantNpcLuck(hero);
  DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').run(JSON.stringify(hero));cid=row().id;stream=issueDrinkStream(hero,cid).stream;write(hero);
}
const prepare=async(kind='revive')=>{const info=await call({kind:'revive-info'});assert.equal(info.status,200);assert.ok(info.activity?.run,'server must identify the current activity run');const h=read();return {kind,...(kind==='revive'?{death:info.death.id??crypto.randomUUID()}:{}),activity:info.activity.kind,run:info.activity.run,intent:{cid,stream,seq:(h.srv.travel?.streams?.[stream]?.seq??0)+1,from:h.viTri.z,epoch:h.srv.travelEpoch??0}};};
const history=activity=>DB.raw.prepare('SELECT * FROM '+(activity==='va'?'vuot_ai':'viem_de')).all();
const check=async(name,fn)=>{try{await fn();console.log('PASS '+name);}catch(e){failures++;console.error('FAIL '+name+': '+e.message);}finally{DB.raw.exec('DROP TRIGGER IF EXISTS fail_exit');}};
await check('VA death commits one run close, history, server heal and receipt',async()=>{
  reset();const before=read(),body=await prepare(),result=await call(body);assert.equal(result.status,200);const saved=row();assert.equal(read().va.dang,null);assert.equal(read().va.luot,1);assert.equal(read().viTri.z,VA.ve.z);assert.equal(read().srv.travelEpoch,1);assert.ok(read().srv.mau.hp>0);assert.equal(read().srv.chet,undefined);assert.equal(read().npcStates?.[441],undefined);assert.equal(read().exp,before.exp);assert.equal(read().gold,before.gold);assert.equal(history('va').length,1);assert.equal(history('va')[0].kn,0);assert.equal((await call({...body,viec:'chet'},vuotAi)).travel.replay,true);assert.deepEqual(row(),saved);
});
await check('VA completion reward and healthy exit preserve one settlement without healing',async()=>{
  reset('va',false,true);const before=read(),body=await prepare('activity-exit'),result=await call(body);assert.equal(result.status,200);assert.ok(result.vaKq.kn>0);assert.equal(history('va')[0].kn,result.vaKq.kn);assert.equal(history('va')[0].ket,1);assert.equal(read().srv.mau.hp,before.srv.mau.hp);assert.equal(read().srv.mau.mp,before.srv.mau.mp);assert.ok(read().npcStates[441]);const saved=row();assert.equal((await call({...body,viec:'ra'},vuotAi)).travel.replay,true);assert.deepEqual(row(),saved);
});
await check('VD corpse can leave an unavailable room without rewards or a second debit',async()=>{
  reset('vd');roomFailure=true;const before=read(),body=await prepare(),result=await call(body);assert.equal(result.status,200);assert.equal(queried.length,0);assert.equal(read().vd.dang,null);assert.equal(read().vd.luot,1);assert.equal(read().viTri.z,37);assert.ok(read().srv.mau.hp>0);assert.equal(read().exp,before.exp);assert.equal(read().gold,before.gold);assert.equal(history('vd').length,1);assert.equal(history('vd')[0].ket,0);assert.equal(history('vd')[0].kn,0);const saved=row();assert.equal((await call({...body,viec:'chet'},viemDe)).travel.replay,true);assert.deepEqual(row(),saved);
});
await check('VD healthy exit queries exact owner CID run and credits partial result once',async()=>{
  reset('vd',false);const before=read(),body=await prepare('activity-exit'),result=await call(body);assert.equal(result.status,200);assert.deepEqual(queried,[{phong:before.vd.dang.phong,uid:1,slot:0,characterId:cid,run:before.vd.dang.run}]);assert.equal(read().gold,before.gold+15000);assert.ok(result.vdKq.kn>0);assert.equal(history('vd')[0].kn,result.vdKq.kn);assert.equal(read().srv.mau.hp,before.srv.mau.hp);const saved=row();await call({...body,viec:'ra'},viemDe);assert.deepEqual(row(),saved);assert.equal(queried.length,1);
});
await check('unavailable missing or malformed VD result retains the whole active run',async()=>{
  reset('vd',false);const body=await prepare('activity-exit'),before=row();roomFailure=true;assert.equal((await call(body)).status,503);assert.deepEqual(row(),before);roomFailure=false;
  for(const result of [{co:0},{co:1},{co:1,xong:1,giet:13,tong:12}]){roomResult=result;assert.ok((await call(body)).status>=400);assert.deepEqual(row(),before);}
});
await check('history failure rolls back both activity settlements and revive receipts',async()=>{
  for(const activity of ['va','vd']){reset(activity);const body=await prepare(),before=row(),table=activity==='va'?'vuot_ai':'viem_de';DB.raw.exec("CREATE TRIGGER fail_exit BEFORE INSERT ON "+table+" BEGIN SELECT RAISE(ABORT,'activity exit rollback'); END;");await assert.rejects(()=>call(body),/activity exit rollback/);assert.deepEqual(row(),before);assert.equal(history(activity).length,0);DB.raw.exec('DROP TRIGGER fail_exit');assert.equal((await call(body)).status,200);assert.equal((await call(body)).travel.replay,true);assert.equal(history(activity).length,1);}
});
await check('old run receipt reconciles new run and fresh old-run action cannot close it',async()=>{
  for(const activity of ['va','vd']){reset(activity);const body=await prepare(),old=read()[activity].dang;await call(body);const h=read();h[activity].dang={...old,run:crypto.randomUUID()};h.viTri={z:old.bai,x:activity==='va'?VA.vao[0]:VD.vao[0],y:activity==='va'?VA.vao[1]:VD.vao[1]};h.srv.vt={...h.viTri,t:Date.now(),credit:0};h.srv.travelEpoch++;h.srv.mau.hp=0;h.srv.chet={id:crypto.randomUUID(),luc:Date.now()};write(h);const before=row(),replay=await call(body);assert.equal(replay.status,200);assert.equal(replay.health.hp,0);assert.equal(replay.di.z,old.bai);assert.deepEqual(row(),before);const fresh=await prepare();assert.equal((await call({...fresh,run:body.run})).status,409);assert.deepEqual(row(),before);}
});
await check('unsigned aliases, wrong activity, alive revive and dead healthy-exit deny unchanged',async()=>{
  for(const activity of ['va','vd']){reset(activity);const before=row(),body=await prepare();assert.equal((await call({viec:'chet'},activity==='va'?vuotAi:viemDe)).status,409);assert.deepEqual(row(),before);assert.equal((await call({...body,activity:activity==='va'?'vd':'va'})).status,409);assert.deepEqual(row(),before);assert.equal((await call(await prepare('activity-exit'))).status,409);assert.deepEqual(row(),before);reset(activity,false);const alive=row();assert.equal((await call(await prepare())).status,409);assert.deepEqual(row(),alive);}
});
await check('legacy run token is stable and its read-only info cannot debit or heal',async()=>{
  for(const activity of ['va','vd']){reset(activity);const h=read();delete h[activity].dang.run;write(h);const before=row(),a=await call({kind:'revive-info'}),b=await call({kind:'revive-info'});assert.match(a.activity.run,/^legacy:[0-9a-f]{64}$/);assert.equal(a.activity.run,b.activity.run);assert.deepEqual(row(),before);assert.equal((await call(await prepare())).status,200);assert.equal(history(activity).length,1);}
});
await check('new VA run has UUID and a completed run cannot be overwritten by entry',async()=>{
  reset('va',false);const h=read();delete h.va;h.viTri={z:53,x:7548,y:3966};h.srv.vt={...h.viTri,t:Date.now(),credit:0};write(h);assert.equal((await call({viec:'vao',cap:2},vuotAi)).status,200);assert.match(read().va.dang.run,/^[0-9a-f-]{36}$/);const active=read();active.va.dang.ket=1;active.va.dang.dot=28;write(active);const before=row();assert.equal((await call({viec:'vao',cap:2},vuotAi)).status,409);assert.deepEqual(row(),before);
});
await check('corpse cannot open either new activity as a substitute for authorized revive',async()=>{
  for(const activity of ['va','vd']){reset(activity);const h=read();delete h[activity];h.viTri={z:53,x:7548,y:3966};h.srv.vt={...h.viTri,t:Date.now(),credit:0};write(h);const before=row();assert.equal((await call({viec:'vao',cap:2},activity==='va'?vuotAi:viemDe)).status,409);assert.deepEqual(row(),before);}
});
if(failures)process.exitCode=1;
