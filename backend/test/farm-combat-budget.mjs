import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeDB} from './d1shim.mjs';
import {Phong} from '../src/phong/index.js';
import {PrivateFarmStore} from '../src/private-farm-store.js';
import {QUAI_CHUNG as QC} from '../src/phong/quai-chung.js';
import {tinhChiso} from '../src/chiso.js';
import {PRIVATE_BUDGET_ANCHOR} from '../src/private-farm-access.js';
import {qcEvent} from '../src/phong/qc-storage.js';
import PROFILES from '../src/quai-chung-config.json';
const originalNow=Date.now;let now=Date.now();Date.now=()=>now;
const roomId=name=>createHash('sha256').update(name).digest('hex');
const storage=()=>({rows:new Map(),mode:'',async list({prefix}){return structuredClone(new Map([...this.rows].filter(([k])=>k.startsWith(prefix))));},async transaction(fn){const next=structuredClone(this.rows);await fn({put:async(k,v)=>next.set(k,structuredClone(v)),delete:async k=>next.delete(k),setAlarm:async()=>{},deleteAlarm:async()=>{}});if(this.mode==='reject')throw Error('storage-rejected');this.rows=next;}});
try{
 assert.equal(typeof QC.damReserved,'function','shared combat does not reserve the character-wide budget');
 const sharedZone=319,privateZone=145;
 const db=makeDB(fileURLToPath(new URL('../schema.sql',import.meta.url))),owner={uid:1,slot:0,characterId:10,zone:privateZone},hero={name:'KiemThu',lvl:200,series:0,start:{str:20},equip:{},skills:{},srv:{mau:{hp:100},vt:{z:sharedZone,x:1,y:1,c:1,t:now}},viTri:{z:sharedZone,x:1,y:1}};
 await db.prepare('INSERT INTO users(id,ten,muoi,bam) VALUES(1,?,?,?)').bind('budget_fixture','salt','hash').run();await db.prepare('INSERT INTO characters(id,user_id,slot,data) VALUES(10,1,0,?)').bind(JSON.stringify(hero)).run();
 const rooms=new Map(),env={REALM_COMPAT:'1',DB:db,PRIVATE_FARM_V2:'1'};let loseResponse=false,afterResponse=null,tamperResponse=null;
 env.PHONG={idFromName:roomId,get:id=>({fetch:async req=>{if(!rooms.has(id)){const disk=storage();rooms.set(id,{disk,room:new Phong({id,storage:disk},env)});}const response=await rooms.get(id).room.fetch(req);if(loseResponse)throw Error('rpc-response-lost');if(afterResponse){const fn=afterResponse;afterResponse=null;await fn();}return tamperResponse?tamperResponse(response):response;}})};
 const save=async(zone,mode=1,extra={})=>{hero.viTri={z:zone,x:1,y:1};hero.srv.vt={z:zone,x:1,y:1,c:mode,t:now};await db.prepare('UPDATE characters SET data=? WHERE user_id=1 AND slot=0').bind(JSON.stringify({...hero,...extra})).run();};
 const make=zone=>{const sock={uid:1,o:0,characterId:10,ten:'KiemThu',tk:'budget_fixture',zone,roomZone:zone,lvl:200,chiso:{dmg:[99999,99999]},ws:{send(){}}},ph={env,state:{id:roomId('zone-'+zone)},socks:new Set([sock])};QC.vao(ph,sock,zone);const q=QC.lay(ph,zone);for(let u=1;u<=8;u++)q.mobs.set(u,{u,tpl:PROFILES.zones[zone].normal[0],lvl:PROFILES.zones[zone].level,se:0,hpMax:1000000,hp:1000000,x:1,y:1,boss:0,ta:0,eliteSlot:u-1,dmg:new Map()});q.eliteSlots=Array(8).fill(0);return{ph,sock,q,hit:()=>QC.dam(ph,sock,zone,{d:Array.from({length:8},(_,i)=>[i+1,1])})};};
 const one=make(sharedZone),damage=Math.max(1,Math.round(tinhChiso(hero).dmg.reduce((n,v)=>n+v,0)/2));await one.hit();await one.hit();assert.equal(one.q.mobs.get(1).hp,1000000-2*damage,'shared damage refreshes saved stats, never cached sock damage');assert.equal(rooms.size,1);
 const name=roomId('private-farm-v2:1:0:10'),disk=rooms.get(name).disk;assert.equal(disk.rows.get('pve:v2:budget').tokens,0);assert.equal(one.ph.qcDon,undefined,'flag-on QC cannot spend an independent local burst');
 await save(sharedZone);const two=make(sharedZone);await two.hit();assert.equal(two.q.mobs.get(1).hp,1000000,'rejoining QC shares the exhausted total budget');assert.equal(rooms.size,1);
 await save(privateZone,0);const farm=new PrivateFarmStore(disk,owner,{random:()=>.5}),entry=await farm.enter(),spawn=await farm.command({stream:entry.stream,seq:1,spawn:Array.from({length:8},(_,i)=>({i,x:1,y:1}))});const hits=spawn.actors.flatMap(a=>[{id:a.spawn.id,skill:0},{id:a.spawn.id,skill:0}]);await farm.command({stream:entry.stream,seq:2,hits},{owner,hero:structuredClone(hero),now});assert.equal((await farm.read()).actors[0].hp,spawn.actors[0].hp,'switch to private cannot mint a new burst');
 now+=250;await farm.command({stream:entry.stream,seq:3,hits},{owner,hero:structuredClone(hero),now});assert.equal(disk.rows.get('pve:v2:budget').tokens,0);await save(sharedZone);await two.hit();assert.equal(two.q.mobs.get(1).hp,1000000,'switch back to QC cannot mint another burst');
 // Receiver checks current mode/map/CID/freshness/alive independently of the sender.
 now+=1000;await save(sharedZone,0);const beforeMode=structuredClone(disk.rows.get('pve:v2:budget'));await two.hit();assert.deepEqual(disk.rows.get('pve:v2:budget'),beforeMode);
 await save(privateZone);await two.hit();assert.deepEqual(disk.rows.get('pve:v2:budget'),beforeMode);
 await save(sharedZone,1,{srv:{mau:{hp:0},vt:hero.srv.vt}});await two.hit();assert.deepEqual(disk.rows.get('pve:v2:budget'),beforeMode);
 await save(sharedZone);await db.prepare('UPDATE characters SET id=11 WHERE id=10').run();await two.hit();assert.deepEqual(disk.rows.get('pve:v2:budget'),beforeMode);await db.prepare('UPDATE characters SET id=10 WHERE id=11').run();
 await save(sharedZone,1,{srv:{...hero.srv,vt:{...hero.srv.vt,t:1}}});await two.hit();assert.deepEqual(disk.rows.get('pve:v2:budget'),beforeMode);await save(sharedZone);
 // A lost response spends budget conservatively but applies no HP damage.
 const hp=two.q.mobs.get(1).hp;loseResponse=true;await assert.rejects(two.hit(),/rpc-response-lost|budget-unavailable/);loseResponse=false;assert.equal(two.q.mobs.get(1).hp,hp);assert.equal(disk.rows.get('pve:v2:budget').tokens,8);
 // A replacement after RPC cannot receive an already-reserved strike.
 afterResponse=()=>db.prepare('UPDATE characters SET id=11 WHERE id=10').run();await two.hit();assert.equal(two.q.mobs.get(1).hp,hp);assert.equal(disk.rows.get('pve:v2:budget').tokens,0);await db.prepare('UPDATE characters SET id=10 WHERE id=11').run();
 // Nonexistent/duplicate client targets never create arbitrary budget keys.
 now+=1000;await save(sharedZone);const invalidBefore=structuredClone(disk.rows.get('pve:v2:budget'));await QC.dam(two.ph,two.sock,sharedZone,{d:[[999999,1]]});assert.deepEqual(disk.rows.get('pve:v2:budget'),invalidBefore);await QC.dam(two.ph,two.sock,sharedZone,{d:[[1,1],[1,1]]});assert.equal(two.q.mobs.get(1).hp,hp-damage);
 const wrong=make(sharedZone);wrong.ph.state.id=roomId('zone-'+privateZone);await assert.rejects(wrong.hit(),/qc-budget-room/);assert.equal(wrong.q.mobs.get(1).hp,1000000);
 const raw=body=>new Request('https://phong/private-budget',{method:'POST',body:JSON.stringify(body)});
 assert.equal((await new Phong({id:roomId('zone-'+sharedZone),storage:storage()},env).fetch(raw({owner:{...owner,zone:sharedZone},targets:[1]}))).status,403);
 assert.equal((await rooms.get(name).room.fetch(raw({owner:{...owner,zone:sharedZone},targets:[1,1]}))).status,400);
 assert.equal((await rooms.get(name).room.fetch(raw({owner:{...owner,zone:sharedZone},targets:[1],damage:999999}))).status,400);
 // Disabled profiles must neither apply damage nor reserve the character budget.
 const beforeDisabled=structuredClone(disk.rows);
 for(const zone of Object.keys(PROFILES.zones).map(Number).filter(zone=>zone!==sharedZone)){
  await save(zone);
  const {ph,sock,q}=make(zone);
  await QC.dam(ph,sock,zone,{d:[[1,1]]});
  assert.equal(q.mobs.get(1).hp,1000000,`QC profile ${zone} is closed by policy`);
 }
 assert.deepEqual(disk.rows,beforeDisabled);
 assert.equal(rooms.size,1);assert.ok([...disk.rows.values()].filter(v=>v?.spawn).every(v=>v.spawn.zone===privateZone),'anchor authorization creates no private actor or stream for QC maps');
 // Damaging reservations share one storage queue even against simultaneous private work.
 now+=1000;await save(privateZone,0);const newStream=await farm.enter(),pre=(await farm.read()).actors.map(a=>a?.hp||0),privateHero=structuredClone(hero),anchor=new PrivateFarmStore(disk,{...owner,zone:PRIVATE_BUDGET_ANCHOR});
 const [,sharedResult]=await Promise.all([farm.command({stream:newStream.stream,seq:1,hits},{owner,hero:privateHero,now}),anchor.reserveShared({zone:sharedZone,targets:[1,2,3,4,5,6,7,8]},async()=>({row:{ver:0},hero:privateHero,owner:{...owner,zone:sharedZone}}))]);
 const removed=(await farm.read()).actors.reduce((n,a,i)=>n+pre[i]-(a?.hp||0),0);assert.equal(removed/damage+sharedResult.accepted.length,16);assert.equal(disk.rows.get('pve:v2:budget').tokens,0);
 // Invalid internal responses and rejected ledger commits never reach shared HP.
 now+=1000;await save(sharedZone);const priorHP=two.q.mobs.get(1).hp;tamperResponse=async response=>{const j=await response.json();j.budget.accepted=[999999];return new Response(JSON.stringify(j));};await assert.rejects(two.hit(),/budget-response-invalid/);tamperResponse=null;assert.equal(two.q.mobs.get(1).hp,priorHP);
 now+=1000;await save(sharedZone);const priorDisk=structuredClone(disk.rows);disk.mode='reject';await assert.rejects(two.hit(),/budget-unavailable/);disk.mode='';assert.deepEqual(disk.rows,priorDisk);assert.equal(two.q.mobs.get(1).hp,priorHP);
 // The ledger anchor does not impose its private map gate on a valid shared character.
 hero.lvl=1;now+=1000;await save(sharedZone);await QC.dam(two.ph,two.sock,sharedZone,{d:[[1,1]]});assert.equal(two.q.mobs.get(1).hp,priorHP-damage);assert.equal(disk.rows.get(`pve:v2:zone:${PRIVATE_BUDGET_ANCHOR}:meta`).stream,null);
 // Source QC transaction rollback cannot reuse a paid reservation as free HP damage.
 now+=1000;await save(sharedZone);const persisted=make(sharedZone),publicDisk=storage(),snapshot=structuredClone(persisted.q);persisted.ph.state.storage=publicDisk;
 await qcEvent(persisted.ph,()=>persisted.ph.qc.set(sharedZone,snapshot));const publicBefore=structuredClone(publicDisk.rows);publicDisk.mode='reject';
 await assert.rejects(qcEvent(persisted.ph,()=>QC.dam(persisted.ph,persisted.sock,sharedZone,{d:Array.from({length:8},(_,i)=>[i+1,1])})),/storage-rejected/);
 assert.deepEqual(publicDisk.rows,publicBefore);assert.equal(persisted.ph.qc.get(sharedZone).mobs.get(1).hp,1000000);assert.equal(disk.rows.get('pve:v2:budget').tokens,8);
 publicDisk.mode='';await qcEvent(persisted.ph,()=>QC.dam(persisted.ph,persisted.sock,sharedZone,{d:Array.from({length:8},(_,i)=>[i+1,1])}));assert.equal(persisted.ph.qc.get(sharedZone).mobs.get(1).hp,1000000-damage);assert.equal(disk.rows.get('pve:v2:budget').tokens,0);
 // Shared anchor metadata and QC target keys do not break later private death alarms.
 now+=1000;hero.lvl=200;await save(privateZone,0);const deathEntry=await farm.enter(),victim=(await farm.peek()).actors[0];disk.rows.get(`pve:v2:zone:${privateZone}:actor:0`).hp=1;
 await farm.command({stream:deathEntry.stream,seq:1,hits:[{id:victim.spawn.id,skill:0}]},{owner,hero:structuredClone(hero),now});const tokensBeforeDelivery=disk.rows.get('pve:v2:budget').tokens;now=disk.rows.get('pve:v2:retry').at;await rooms.get(name).room.alarm();assert.equal(disk.rows.get('pve:v2:budget').pending.length,0);assert.equal(disk.rows.get('pve:v2:budget').tokens,tokensBeforeDelivery);assert.equal((await db.prepare('SELECT COUNT(*) n FROM room_rewards').first()).n,1);
 console.log('Global farm budget: real QC->character DO reservations,enabled QC map, closed profiles, private UUIDs, mode/map/CID/alive/freshness, freshstats, lostreply/staleowner/noextraHP and strict internal bindings checked; private gateway/client not activated');
}finally{Date.now=originalNow;}
