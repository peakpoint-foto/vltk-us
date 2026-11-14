import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeDB} from './d1shim.mjs';
import {Phong} from '../src/phong/index.js';
import {PrivateFarmStore} from '../src/private-farm-store.js';
import {QUAI_CHUNG as QC} from '../src/phong/quai-chung.js';
import {tinhChiso} from '../src/chiso.js';
import PROFILES from '../src/quai-chung-config.json';
const originalNow=Date.now;let now=Date.now();Date.now=()=>now;
const storage=()=>({rows:new Map(),mode:'',async list({prefix}){return structuredClone(new Map([...this.rows].filter(([k])=>k.startsWith(prefix))));},async transaction(fn){const next=structuredClone(this.rows);await fn({put:async(k,v)=>next.set(k,structuredClone(v)),delete:async k=>next.delete(k),setAlarm:async()=>{},deleteAlarm:async()=>{}});if(this.mode==='reject')throw Error('storage-rejected');this.rows=next;}});
try{
 assert.equal(typeof QC.damReserved,'function','shared combat does not reserve the character-wide budget');
 const db=makeDB(fileURLToPath(new URL('../schema.sql',import.meta.url))),owner={uid:1,slot:0,characterId:10,zone:145},hero={name:'KiemThu',lvl:200,series:0,start:{str:20},equip:{},skills:{},srv:{mau:{hp:100},vt:{z:145,x:1,y:1,c:1,t:now}},viTri:{z:145,x:1,y:1}};
 await db.prepare('INSERT INTO users(id,ten,muoi,bam) VALUES(1,?,?,?)').bind('budget_fixture','salt','hash').run();await db.prepare('INSERT INTO characters(id,user_id,slot,data) VALUES(10,1,0,?)').bind(JSON.stringify(hero)).run();
 const rooms=new Map(),env={DB:db,PRIVATE_FARM_V2:'1'};let loseResponse=false,afterResponse=null;
 env.PHONG={idFromName:n=>n,get:id=>({fetch:async req=>{if(!rooms.has(id)){const disk=storage();rooms.set(id,{disk,room:new Phong({id,storage:disk},env)});}const response=await rooms.get(id).room.fetch(req);if(loseResponse)throw Error('rpc-response-lost');if(afterResponse){const fn=afterResponse;afterResponse=null;await fn();}return response;}})};
 const save=async(zone,mode=1,extra={})=>{hero.viTri={z:zone,x:1,y:1};hero.srv.vt={z:zone,x:1,y:1,c:mode,t:now};await db.prepare('UPDATE characters SET data=? WHERE user_id=1 AND slot=0').bind(JSON.stringify({...hero,...extra})).run();};
 const make=zone=>{const sock={uid:1,o:0,characterId:10,ten:'KiemThu',tk:'budget_fixture',zone,roomZone:zone,lvl:200,chiso:{dmg:[99999,99999]},ws:{send(){}}},ph={env,state:{id:'zone-'+zone},socks:new Set([sock])};QC.vao(ph,sock,zone);const q=QC.lay(ph,zone);for(let u=1;u<=8;u++)q.mobs.set(u,{u,tpl:PROFILES.zones[zone].normal[0],lvl:PROFILES.zones[zone].level,se:0,hpMax:1000000,hp:1000000,x:1,y:1,boss:0,ta:0,dmg:new Map()});return{ph,sock,q,hit:()=>QC.dam(ph,sock,zone,{d:Array.from({length:8},(_,i)=>[i+1,1])})};};
 const one=make(145),damage=Math.max(1,Math.round(tinhChiso(hero).dmg.reduce((n,v)=>n+v,0)/2));await one.hit();await one.hit();assert.equal(one.q.mobs.get(1).hp,1000000-2*damage,'shared damage refreshes saved stats, never cached sock damage');assert.equal(rooms.size,1);
 const name='private-farm-v2:1:0:10',disk=rooms.get(name).disk;assert.equal(disk.rows.get('pve:v2:budget').tokens,0);assert.equal(one.ph.qcDon,undefined,'flag-on QC cannot spend an independent local burst');
 await save(140);const two=make(140);await two.hit();assert.equal(two.q.mobs.get(1).hp,1000000,'another QC map shares the exhausted total budget');assert.equal(rooms.size,1);
 await save(145,0);const farm=new PrivateFarmStore(disk,owner,{random:()=>.5}),entry=await farm.enter(),spawn=await farm.command({stream:entry.stream,seq:1,spawn:Array.from({length:8},(_,i)=>({i,x:1,y:1}))});const hits=spawn.actors.flatMap(a=>[{id:a.spawn.id,skill:0},{id:a.spawn.id,skill:0}]);await farm.command({stream:entry.stream,seq:2,hits},{owner,hero:structuredClone(hero),now});assert.equal((await farm.read()).actors[0].hp,spawn.actors[0].hp,'switch to private cannot mint a new burst');
 now+=250;await farm.command({stream:entry.stream,seq:3,hits},{owner,hero:structuredClone(hero),now});assert.equal(disk.rows.get('pve:v2:budget').tokens,0);await save(140);await two.hit();assert.equal(two.q.mobs.get(1).hp,1000000,'switch back to QC cannot mint another burst');
 // Receiver checks current mode/map/CID/freshness/alive independently of the sender.
 now+=1000;await save(140,0);const beforeMode=structuredClone(disk.rows.get('pve:v2:budget'));await two.hit();assert.deepEqual(disk.rows.get('pve:v2:budget'),beforeMode);
 await save(140,1,{srv:{mau:{hp:0},vt:hero.srv.vt}});await two.hit();assert.deepEqual(disk.rows.get('pve:v2:budget'),beforeMode);
 await save(140);await db.prepare('UPDATE characters SET id=11 WHERE id=10').run();await two.hit();assert.deepEqual(disk.rows.get('pve:v2:budget'),beforeMode);await db.prepare('UPDATE characters SET id=10 WHERE id=11').run();
 await save(140,1,{srv:{...hero.srv,vt:{...hero.srv.vt,t:1}}});await two.hit();assert.deepEqual(disk.rows.get('pve:v2:budget'),beforeMode);await save(140);
 // A lost response spends budget conservatively but applies no HP damage.
 const hp=two.q.mobs.get(1).hp;loseResponse=true;await assert.rejects(two.hit(),/rpc-response-lost|budget-unavailable/);loseResponse=false;assert.equal(two.q.mobs.get(1).hp,hp);assert.equal(disk.rows.get('pve:v2:budget').tokens,8);
 // A replacement after RPC cannot receive an already-reserved strike.
 afterResponse=()=>db.prepare('UPDATE characters SET id=11 WHERE id=10').run();await two.hit();assert.equal(two.q.mobs.get(1).hp,hp);assert.equal(disk.rows.get('pve:v2:budget').tokens,0);await db.prepare('UPDATE characters SET id=10 WHERE id=11').run();
 // Nonexistent/duplicate client targets never create arbitrary budget keys.
 now+=1000;await save(140);const invalidBefore=structuredClone(disk.rows.get('pve:v2:budget'));await QC.dam(two.ph,two.sock,140,{d:[[999999,1]]});assert.deepEqual(disk.rows.get('pve:v2:budget'),invalidBefore);await QC.dam(two.ph,two.sock,140,{d:[[1,1],[1,1]]});assert.equal(two.q.mobs.get(1).hp,hp-damage);
 const wrong=make(140);wrong.ph.state.id='zone-145';await assert.rejects(wrong.hit(),/qc-budget-room/);assert.equal(wrong.q.mobs.get(1).hp,1000000);
 const raw=body=>new Request('https://phong/private-budget',{method:'POST',body:JSON.stringify(body)});
 assert.equal((await new Phong({id:'zone-140',storage:storage()},env).fetch(raw({owner:{...owner,zone:140},targets:[1]}))).status,403);
 assert.equal((await rooms.get(name).room.fetch(raw({owner:{...owner,zone:140},targets:[1,1]}))).status,400);
 assert.equal((await rooms.get(name).room.fetch(raw({owner:{...owner,zone:140},targets:[1],damage:999999}))).status,400);
 // All45QCprofiles, including missions/boats outside38private maps, use this budget.
 for(const z of Object.keys(PROFILES.zones)){now+=1000;await save(+z);const q=make(+z);await QC.dam(q.ph,q.sock,+z,{d:[[1,1]]});assert.equal(q.q.mobs.get(1).hp,1000000-damage,'QC profile '+z+' must use fresh shared authority');}
 assert.equal(rooms.size,1);assert.ok([...disk.rows.values()].filter(v=>v?.spawn).every(v=>v.spawn.zone===145),'anchor authorization creates no private actor or stream for QC maps');
 console.log('Global farm budget: real QC->character DO reservations,45sharedmaps/privateUUIDs, mode/map/CID/alive/freshness, freshstats, lostreply/staleowner/noextraHP and strict internal bindings checked; private gateway/client not activated');
}finally{Date.now=originalNow;}
