import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {qcEvent,loadQc,qcAlarm,migrateMcv} from '../src/phong/qc-storage.js';
import {QUAI_CANH as MCV} from '../src/phong/quai-canh.js';
import {queueRoomReward,roomRewardSchema} from '../src/room-rewards.js';
import {Phong} from '../src/phong/index.js';
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));await roomRewardSchema(DB);
DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'durablemcv','fixture','fixture'); INSERT INTO characters(user_id,slot,data) VALUES(1,0,'{\"lvl\":75,\"exp\":0}')");
const owner={uid:1,o:0,characterId:1,lvl:75,tk:'durablemcv',ten:'ScenicHero',zone:53,chiso:{dmg:[5000000,5000000]}};
function storage(){return {rows:new Map(),alarm:null,fail:false,async list(){return structuredClone(this.rows);},async transaction(fn){const rows=structuredClone(this.rows);let alarm=this.alarm;await fn({async put(k,v){rows.set(k,structuredClone(v));},async delete(k){rows.delete(k);},async setAlarm(at){alarm=at;},async deleteAlarm(){alarm=null;}});if(this.fail)throw Error('store fail');this.rows=rows;this.alarm=alarm;}};}
const room=store=>({state:{storage:store},env:{DB},socks:new Set()});
const tick=ph=>qcEvent(ph,()=>MCV.tick(ph,'durablemcv',53));
const hit=(ph,u,who=owner,publish=false)=>qcEvent(ph,()=>MCV.dam(ph,who,{u,d:5000000}),{publish});
let failed=0;async function test(name,fn){DB.raw.exec('DROP TRIGGER IF EXISTS fail_mcv_publish; DROP TRIGGER IF EXISTS fail_legacy_save; DELETE FROM room_rewards; DELETE FROM mcv');try{await fn();console.log('PASS',name);}catch(e){failed++;console.error('FAIL',name,e.message);}}
await test('fresh scenic state commits death and receipt before any D1 publication',async()=>{
 const store=storage(),ph=room(store);await migrateMcv(ph);const initial=await tick(ph),u=initial.mcv.ds[0][0];await hit(ph,u);const id=ph.mcvCho.get('durablemcv')._grants[0].id;
 const next=room(store);await loadQc(next);assert.equal(next.mcv.ds.get(u).hoi,1);assert.equal(next.mcv.ds.get(u).mau,0);assert.equal(next.mcvCho.get('durablemcv')._grants[0].id,id);assert.ok(next.mcvImported);assert.ok(store.alarm);await hit(next,u);assert.equal(next.mcvCho.get('durablemcv')._grants.length,1);
});
await test('failed scenic commit preserves living HP and no pending receipt',async()=>{
 const store=storage(),ph=room(store);await migrateMcv(ph);const initial=await tick(ph),u=initial.mcv.ds[0][0],hp=initial.mcv.ds[0][4];store.fail=true;await assert.rejects(()=>hit(ph,u),/store fail/);assert.equal(ph.mcv.ds.get(u).mau,hp);assert.equal(ph.mcv.ds.get(u).hoi,0);assert.equal(ph.mcvCho.size,0);
});
await test('failed D1 publication survives restart and shared alarm retries the same receipt',async()=>{
 const store=storage(),ph=room(store);await migrateMcv(ph);const initial=await tick(ph),u=initial.mcv.ds[0][0];DB.raw.exec("CREATE TRIGGER fail_mcv_publish BEFORE INSERT ON room_rewards BEGIN SELECT RAISE(ABORT,'MCV publish fail'); END");await assert.rejects(()=>hit(ph,u,owner,true),/MCV publish fail/);const id=ph.mcvCho.get('durablemcv')._grants[0].id;DB.raw.exec('DROP TRIGGER fail_mcv_publish');
 const next=room(store),wall=Date.now;Date.now=()=>store.alarm;try{await qcAlarm(next);}finally{Date.now=wall;}assert.equal(DB.raw.prepare('SELECT id FROM room_rewards').get().id,id);assert.equal(store.alarm,null);assert.equal(next.mcv.ds.get(u).hoi,1);
});
await test('legacy D1 snapshot is imported once and later stale snapshots cannot revive mobs',async()=>{
 const legacy=room(undefined);MCV.mo(legacy);const mob=[...legacy.mcv.ds.values()][0];mob.mau=0;mob.hoi=1;queueRoomReward(legacy,'mcvCho','durablemcv',owner,'mcvKq',53,10,['legacy']);await MCV.luu(legacy);
 const store=storage(),ph=room(store);await migrateMcv(ph);const original=ph.mcvCho.get('durablemcv')._grants[0].id;assert.equal(ph.mcv.ds.get(mob.u).hoi,1);assert.ok(ph.mcvCho.get('durablemcv')._grants[0]._sealed);
 DB.raw.prepare('UPDATE mcv SET data=? WHERE zone=53').run(JSON.stringify({u:99,v:0,seq:0,het:0,ds:[],cho:[]}));const next=room(store);await migrateMcv(next);assert.equal(next.mcv.ds.get(mob.u).hoi,1);assert.equal(next.mcvCho.get('durablemcv')._grants[0].id,original);assert.equal(JSON.parse(DB.raw.prepare('SELECT data FROM mcv WHERE zone=53').get().data).u,99);
});
await test('corrupt legacy data fails visibly without marking migration complete',async()=>{
 DB.raw.prepare('INSERT INTO mcv(zone,data) VALUES(53,?)').run('not-json');const store=storage(),ph=room(store);await assert.rejects(()=>migrateMcv(ph));assert.equal(store.rows.size,0);assert.ok(!ph.mcvImported);assert.equal(DB.raw.prepare('SELECT data FROM mcv WHERE zone=53').get().data,'not-json');
});
await test('explicit legacy save errors propagate instead of acknowledging unpersisted state',async()=>{
 const ph=room(undefined);MCV.mo(ph);DB.raw.exec("CREATE TRIGGER fail_legacy_save BEFORE INSERT ON mcv BEGIN SELECT RAISE(ABORT,'legacy save fail'); END");await assert.rejects(()=>MCV.luu(ph),/legacy save fail/);
});
await test('scenic notices preserve pending grants across storage and reload',async()=>{
 const store=storage(),ph=room(store);await migrateMcv(ph);const initial=await tick(ph);await hit(ph,initial.mcv.ds[0][0]);assert.ok((await tick(ph)).mcvKq);const next=room(store);await loadQc(next);assert.equal(next.mcvCho.get('durablemcv')._grants.length,1);assert.equal((await tick(next)).mcvKq,undefined);
});
await test('closed actors, missing server stats and contributor overflow cannot mutate scenic HP',async()=>{
 const store=storage(),ph=room(store);await migrateMcv(ph);const initial=await tick(ph),u=initial.mcv.ds[0][0],hp=initial.mcv.ds[0][4];await hit(ph,u,{...owner,closed:true});await hit(ph,u,{...owner,chiso:null});assert.equal(ph.mcv.ds.get(u).mau,hp);
 await qcEvent(ph,()=>{ph.mcv.ds.get(u).nhan=new Map(Array.from({length:256},(_,i)=>['fixture'+i,1]));});await hit(ph,u);assert.equal(ph.mcv.ds.get(u).mau,hp);assert.equal(ph.mcv.ds.get(u).nhan.size,256);
});
await test('invalid legacy metadata, mob IDs, contributions and reward pairs remain untouched for reconciliation',async()=>{
 const base={u:1,v:1,seq:1,het:Date.now()+60000,ds:[{u:1,bai:53,x:100,y:100,mau:10,mauMax:10,nhan:[],hoi:0}],cho:[]};
 for(const change of [v=>v.seq='bad',v=>v.ds.push({...v.ds[0]}),v=>v.ds[0].nhan=[['same',1],['same',2]],v=>v.cho=[['account',null]],v=>v.ds=Array.from({length:5},(_,i)=>({...v.ds[0],u:i+1})),v=>v.cho=[['account',{_grants:[{account:'account',uid:1,slot:0,characterId:null}]}]],v=>v.cho=[['account',{_grants:Array(9).fill({})}]],v=>v.ds[0].mau=0,v=>v.ds[0].hoi='0',v=>v.ds[0].x=null]){
  const value=structuredClone(base);change(value);const text=JSON.stringify(value);DB.raw.prepare('INSERT OR REPLACE INTO mcv(zone,data) VALUES(53,?)').run(text);const store=storage(),ph=room(store);await assert.rejects(()=>migrateMcv(ph),/mcv-legacy-/);assert.equal(store.rows.size,0);assert.equal(DB.raw.prepare('SELECT data FROM mcv WHERE zone=53').get().data,text);
 }
});
await test('missing DB binding or empty legacy snapshot cannot install an empty import checkpoint',async()=>{
 const store=storage(),ph=room(store);ph.env={};await assert.rejects(()=>migrateMcv(ph),/mcv-legacy-db/);assert.equal(store.rows.size,0);
 DB.raw.exec("INSERT INTO mcv(zone,data) VALUES(53,'')");const other=room(store);await assert.rejects(()=>migrateMcv(other),/mcv-legacy-shape/);assert.equal(store.rows.size,0);
});
await test('an unrelated room never reads or imports a corrupt global scenic snapshot',async()=>{
 DB.raw.prepare('INSERT INTO mcv(zone,data) VALUES(53,?)').run('corrupt-other-zone');const store=storage(),ph=new Phong({storage:store},{DB,REALM_COMPAT:'1'});const r=await ph.fetch(new Request('https://room/nhip',{method:'POST',body:JSON.stringify({ten:'durablemcv',uid:1,characterId:1,o:0,zone:319})}));assert.equal(r.status,200);assert.ok(!ph.mcvImported);assert.ok(![...store.rows.keys()].some(k=>k.startsWith('qc:mc')));
});
DB.raw.close();if(failed)process.exitCode=1;
