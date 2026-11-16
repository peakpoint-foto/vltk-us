import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {ky} from '../src/util.js';
import {readActorSnapshot,rememberActorSnapshot,bindActorSnapshot,validateActorRecord,actorSnapshotFresh,ACTOR_SNAPSHOT_LIMITS} from '../src/phong/actor-state.js';
import {qcEvent,loadQc} from '../src/phong/qc-storage.js';
const db=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));
db.raw.exec(readFileSync(new URL('../../portal/migrations/0001_portal.sql',import.meta.url),'utf8'));
db.raw.prepare('INSERT INTO users(id,ten,muoi,bam) VALUES(1,?,?,?)').run('actor','fixture','fixture');
const realNow=Date.now;let now=realNow();Date.now=()=>now;
const env={REALM_COMPAT:'1',DB:db,SESSION_KEY:'local-actor-snapshot-fixture'};
const hero=()=>({name:'ActorHero',lvl:75,fac:1,skills:{11:2},attr:{str:50},equip:{},viTri:{z:319,x:100,y:100},srv:{mau:{hp:10,mp:5,t:now}}});
db.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').run(JSON.stringify(hero()));
db.raw.prepare('INSERT INTO ws_so(user_id,sock,het) VALUES(1,?,?)').run('actor-socket',now+60000);
const cid=db.raw.prepare('SELECT id FROM characters WHERE user_id=1').get().id;
const socket=()=>({uid:1,o:0,characterId:cid,ten:'ActorHero',zone:319,roomZone:319,wsId:'actor-socket'});
const token=await ky(env,{u:1,t:now+60000});
const request=()=>new Request('https://actor.test',{headers:{Cookie:'phien='+token}});
const read=sock=>readActorSnapshot(env,sock||socket(),request());
function storage(){return {rows:new Map(),fail:false,lose:false,async list(){return structuredClone(this.rows);},async transaction(fn){const rows=structuredClone(this.rows);await fn({put:async(k,v)=>rows.set(k,structuredClone(v)),delete:async k=>rows.delete(k),setAlarm:async()=>{},deleteAlarm:async()=>{}});if(this.fail)throw Error('actor store failed');this.rows=rows;if(this.lose){this.lose=false;throw Error('actor acknowledgement lost');}}};}
let failed=0;
async function test(name,fn){db.raw.prepare('UPDATE characters SET data=? WHERE user_id=1').run(JSON.stringify(hero()));db.raw.exec('DELETE FROM khoa_tk; DELETE FROM portal_account_versions');db.raw.prepare('UPDATE ws_so SET het=?').run(now+60000);try{await fn();console.log('PASS '+name);}catch(error){failed++;console.error('FAIL '+name,error.message);}}
try{
  await test('one D1 snapshot binds session, incarnation, position and immutable combat rights',async()=>{
    const prepare=db.prepare;let queries=0;db.prepare=sql=>{queries++;return prepare(sql);};let view;
    try{view=await read();}finally{db.prepare=prepare;}
    assert.equal(queries,1);assert.equal(view.characterId,cid);assert.equal(view.uid,1);assert.equal(view.slot,0);
    assert.deepEqual(view.position,{z:319,x:100,y:100});assert.deepEqual(view.health,{hp:10,mp:5,dead:false});
    assert.match(view.digest,/^[a-f0-9]{64}$/);assert.ok(Object.isFrozen(view));
    assert.throws(()=>view.chiso.dmg[0]=999,TypeError);assert.throws(()=>view.skills[99]=1,TypeError);
    const sock=socket();bindActorSnapshot(sock,view);assert.equal(sock.chiso.dmg[0],11);assert.equal(sock.actorSnapshot,view);
  });
  await test('each admitted snapshot refreshes loot luck and version after gear changes',async()=>{
    const sock=socket(),h=hero();h.equip={weapon:{d:[['lucky_v',15]]}};
    db.raw.prepare('UPDATE characters SET data=?,ver=ver+1 WHERE id=?').run(JSON.stringify(h),cid);
    const equipped=await read();bindActorSnapshot(sock,equipped);
    assert.equal(sock.lootLuck,15);assert.equal(sock.lootVersion,equipped.version);
    h.equip={};db.raw.prepare('UPDATE characters SET data=?,ver=ver+1 WHERE id=?').run(JSON.stringify(h),cid);
    const removed=await read();bindActorSnapshot(sock,removed);
    assert.equal(sock.lootLuck,0);assert.equal(sock.lootVersion,removed.version);
  });
  await test('queued actor admission applies live staging allowlist from the same account snapshot',async()=>{
    env.STAGING_SAFE_MODE='1';env.STAGING_ALLOWED_ACCOUNTS='actor';
    try{
      assert.ok(await read());env.STAGING_ALLOWED_ACCOUNTS='';assert.equal(await read(),null);
      env.STAGING_ALLOWED_ACCOUNTS='different-account';assert.equal(await read({...socket(),tk:'different-account'}),null);
    }finally{delete env.STAGING_SAFE_MODE;delete env.STAGING_ALLOWED_ACCOUNTS;}
  });
  await test('revocation, lock, expiry, wrong identity and zone deny before combat binding',async()=>{
    for(const change of [{uid:2},{o:1},{characterId:cid+1},{ten:'Impostor'},{zone:37},{roomZone:37},{closed:true},{wsId:'missing'}])assert.equal(await read({...socket(),...change}),null);
    db.raw.prepare('INSERT INTO portal_account_versions(user_id,version) VALUES(1,1)').run();assert.equal(await read(),null);db.raw.exec('DELETE FROM portal_account_versions');
    db.raw.prepare('INSERT INTO khoa_tk(user_id,den) VALUES(1,NULL)').run();assert.equal(await read(),null);db.raw.exec('DELETE FROM khoa_tk');
    db.raw.prepare('UPDATE ws_so SET het=?').run(now);assert.equal(await read(),null);
  });
  await test('delayed or closed reads cannot masquerade as fresh actor snapshots',async()=>{
    const prepare=db.prepare;const sock=socket();
    db.prepare=sql=>{const statement=prepare(sql);return {bind:(...args)=>{const bound=statement.bind(...args);return {first:async()=>{const row=await bound.first();now+=ACTOR_SNAPSHOT_LIMITS.readMs+1;return row;}};}};};
    try{assert.equal(await read(sock),null);}finally{db.prepare=prepare;}
    sock.closed=true;assert.equal(await read(sock),null);
  });
  await test('unknown health/position stay unknown and a known death marker is retained',async()=>{
    const h=hero();delete h.viTri;delete h.srv;db.raw.prepare('UPDATE characters SET data=? WHERE user_id=1').run(JSON.stringify({...h,viTri:{z:319}}));
    let view=await read();assert.equal(view.position,null);assert.deepEqual(view.health,{hp:null,mp:null,dead:false});
    db.raw.prepare('UPDATE characters SET data=? WHERE user_id=1').run(JSON.stringify({...hero(),srv:{chet:{luc:now},mau:{hp:0,mp:0}}}));
    view=await read();assert.equal(view.health.dead,true);
  });
  await test('ledger rejects lower versions, reused contents and older incarnations',async()=>{
    const ph={},view=await read();assert.equal(rememberActorSnapshot(ph,view,now),true);
    assert.equal(rememberActorSnapshot(ph,{...view,version:view.version-1},now),false);
    assert.equal(rememberActorSnapshot(ph,{...view,digest:'f'.repeat(64)},now),false);
    assert.equal(rememberActorSnapshot(ph,{...view,characterId:cid+1,version:0},now),true);
    assert.equal(rememberActorSnapshot(ph,{...view,version:view.version+100},now),false);
  });
  await test('ledger is bounded and expires only idle actors without admitting stale reads',async()=>{
    const ph={},view=await read();
    for(let uid=1;uid<=ACTOR_SNAPSHOT_LIMITS.actors;uid++)assert.equal(rememberActorSnapshot(ph,{...view,uid},now),true);
    assert.equal(rememberActorSnapshot(ph,{...view,uid:9999},now),false);
    const later=now+ACTOR_SNAPSHOT_LIMITS.idleMs+1;
    assert.equal(rememberActorSnapshot(ph,{...view,uid:9999},later),false);
    assert.equal(rememberActorSnapshot(ph,{...view,uid:9999,readAt:later,sessionUntil:later+60000,leaseUntil:later+60000},later),true);
    assert.ok(ph.qcActorViews.size<=ACTOR_SNAPSHOT_LIMITS.actors);
  });
  await test('actor version fence survives cold load and corruption fails closed',async()=>{
    const store=storage(),ph={state:{storage:store},env},view=await read();
    await qcEvent(ph,()=>{assert.ok(rememberActorSnapshot(ph,view,now));});
    assert.ok([...store.rows.values()].some(row=>row.v===2&&row.type==='actorView'));
    const next={state:{storage:store},env};await loadQc(next);
    assert.equal(rememberActorSnapshot(next,{...view,version:view.version-1},now),false);
    const record=next.qcActorViews.get('1:0');assert.equal(validateActorRecord(record),true);
    const [key,row]=[...store.rows].find(([,value])=>value.type==='actorView');
    store.rows.set(key,{...row,value:{...row.value,digest:'broken'}});
    await assert.rejects(()=>loadQc({state:{storage:store},env}),/actor-view/);
  });
  await test('failed or ambiguous ledger commits do not bypass authoritative reload',async()=>{
    const store=storage(),ph={state:{storage:store},env},view=await read();store.fail=true;
    await assert.rejects(()=>qcEvent(ph,()=>rememberActorSnapshot(ph,view,now)),/actor store failed/);
    assert.equal(ph.qcActorViews?.size||0,0);store.fail=false;store.lose=true;
    await assert.rejects(()=>qcEvent(ph,()=>rememberActorSnapshot(ph,view,now)),/actor acknowledgement lost/);
    await qcEvent(ph,()=>{assert.equal(ph.qcActorViews.get('1:0').version,view.version);});
  });
  await test('known session and lease deadlines remain enforced while the action waits',async()=>{
    const view=await read();
    assert.equal(actorSnapshotFresh({...view,leaseUntil:now+1},now+1),false);
    assert.equal(actorSnapshotFresh({...view,sessionUntil:now},now+1),false);
  });
  await test('cold load refuses an oversized imported actor ledger',async()=>{
    const store=storage(),ph={state:{storage:store},env},view=await read();
    await qcEvent(ph,()=>rememberActorSnapshot(ph,view,now));
    const original=store.rows.get('qc:actorView:1:0');
    for(let uid=2;uid<=ACTOR_SNAPSHOT_LIMITS.actors+1;uid++)store.rows.set('qc:actorView:'+uid+':0',{...original,value:{...original.value,uid}});
    await assert.rejects(()=>loadQc({state:{storage:store},env}),/actor-view-capacity/);
  });
}finally{Date.now=realNow;db.raw.close();}
if(failed)throw Error(failed+' actor snapshot checks failed');
