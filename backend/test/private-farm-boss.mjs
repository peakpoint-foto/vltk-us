import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import * as spawns from '../src/private-spawn.js';
import SOURCE from '../src/private-farm-source.json';
import DROPS from '../src/drops-source.json';
import {capHeQuaiHopLe} from '../src/native-spawns.js';
import {mauQuai} from '../src/mobhp.js';
import {PrivateFarmStore} from '../src/private-farm-store.js';
import {makeDB} from './d1shim.mjs';
import {claimRoomRewards,roomRewardSchema} from '../src/room-rewards.js';
import {envNT} from '../src/nguyentu.js';
import {canLenCap} from '../src/thuong.js';
import {killCanThiet} from '../src/gioihan.js';
import {validPrivateDeath} from '../src/private-farm-combat.js';
assert.equal(typeof spawns.createPrivateBoss,'function','missing role-separated server private boss factory');
const BOSS=JSON.parse(fs.readFileSync(new URL('../src/private-boss-source.json',import.meta.url))),owner={uid:1,slot:0,characterId:10,zone:145};
assert.equal(Object.keys(BOSS.maps).length,38);let overlaps=0,zeroRolls=0;
for(const[z,p]of Object.entries(BOSS.maps)){
 if(SOURCE.maps[z].normal.some(([tpl])=>tpl===p.tpl))overlaps++;
 if(p.rolls===0)zeroRolls++;
 for(const r of [0,.25,.75,.999999]){const b=spawns.createPrivateBoss(owner,+z,1,()=>r);assert.equal(b.boss,1);assert.equal(b.v,2);assert.equal(b.actorSlot,SOURCE.maps[z].capacity);assert.equal(b.tpl,p.tpl);assert.equal(b.ta,0);assert.equal(b.goldenType,0);assert.equal(b.dropFile,DROPS.maps[z][b.tpl].file);assert.equal(b.treasure,DROPS.maps[z][b.tpl].rolls);assert.equal(b.hpMax,mauQuai(b.tpl,b.se,b.lvl)*6);assert.ok(Object.isFrozen(b));if(p.mode==='native')assert.equal(capHeQuaiHopLe(+z,b.tpl,b.lvl,b.se),true);else{assert.equal(+z,140);assert.equal(b.lvl,15);assert.equal(b.se,1);}}
}
assert.equal(overlaps,21);assert.ok(zeroRolls>0);assert.throws(()=>spawns.createPrivateBoss(owner,53,1));assert.throws(()=>spawns.createPrivateBoss(owner,145,0));
const disk={rows:new Map(),mode:'',alarm:null,async list({prefix}){return structuredClone(new Map([...this.rows].filter(([k])=>k.startsWith(prefix))));},async transaction(fn){const next=structuredClone(this.rows);let alarm=this.alarm;await fn({put:async(k,v)=>next.set(k,structuredClone(v)),delete:async k=>next.delete(k),setAlarm:async at=>{alarm=at;},deleteAlarm:async()=>{alarm=null;}});if(this.mode==='reject')throw Error('storage-rejected');this.rows=next;this.alarm=alarm;if(this.mode==='commit')throw Error('response-lost');}};
const db=makeDB(fileURLToPath(new URL('../schema.sql',import.meta.url))),hero={name:'KiemThu',lvl:200,exp:0,gold:0,series:0,start:{str:1000000},equip:{},skills:{},srv:{mau:{hp:100}}};await db.prepare('INSERT INTO users(id,ten,muoi,bam) VALUES(1,?,?,?)').bind('boss_fixture','salt','hash').run();await db.prepare('INSERT INTO characters(id,user_id,slot,data) VALUES(10,1,0,?)').bind(JSON.stringify(hero)).run();await roomRewardSchema(db);
let now=Date.now(),draws=0,seeds=0,seq=0;const farm=new PrivateFarmStore(disk,owner,{random:()=>{draws++;return .5;},lootSeed:()=>{seeds++;return 123456;}});let entry=await farm.enter();
const send=extra=>farm.command({stream:entry.stream,seq:++seq,...extra},{owner,hero,now}),key=i=>'pve:v2:zone:145:actor:'+i;
const empty=structuredClone(disk.rows),before=draws;await assert.rejects(farm.command({stream:entry.stream,seq:1,boss:{x:100,y:100}}),/boss-unearned/);assert.equal(draws,before);assert.deepEqual(disk.rows,empty);
async function killNormal(){const p=await send({spawn:[{i:0,x:1,y:1}]}),a=p.actors.find(a=>!a.spawn.boss);disk.rows.get(key(0)).hp=1;now+=1000;await send({hits:[{id:a.spawn.id,skill:0}]});}
async function drain(){await farm.publish(db);while((await db.prepare('SELECT COUNT(*) n FROM room_rewards WHERE claimed=0').first()).n)await claimRoomRewards(envNT({DB:db}),1,0);}
for(let i=1;i<=250;i++){await killNormal();if(i===249){assert.equal((await farm.read()).meta.bossCredit,249);await assert.rejects(farm.command({stream:entry.stream,seq:seq+1,boss:{x:1,y:1}}),/boss-unearned/);}if(i%40===0)await drain();}
await drain();assert.equal((await farm.read()).meta.bossCredit,250);await db.prepare("UPDATE characters SET data=json_set(data,'$.nvDaily.dem',0) WHERE id=10").run();
const bornPacket={stream:entry.stream,seq:++seq,boss:{x:100,y:200}},birthBefore=structuredClone(disk.rows);disk.mode='reject';await assert.rejects(farm.command(bornPacket),/storage-rejected/);assert.deepEqual(disk.rows,birthBefore);disk.mode='commit';await assert.rejects(farm.command(bornPacket),/response-lost/);const committedDraws=draws;disk.mode='';const born=await farm.command(bornPacket),boss=born.actors.find(a=>a.spawn.boss);assert.equal(draws,committedDraws,'ambiguous boss birth cannot mint another actor or debit credit twice');assert.ok(boss);assert.equal(boss.i,40);assert.equal(boss.spawn.actorSlot,40);assert.equal((await farm.read()).meta.bossCredit,0);const afterBirth=draws;assert.deepEqual(await farm.command(bornPacket),born);assert.equal(draws,afterBirth);
await assert.rejects(farm.command({stream:entry.stream,seq:seq+1,spawn:[{i:40,x:1,y:1}]}),/spawn-shape/);await assert.rejects(farm.command({stream:entry.stream,seq:seq+1,boss:{x:1,y:1,tpl:1}}),/boss-shape/);
await send({retire:[boss.spawn.id]});const held=await send({boss:{x:999,y:999}});assert.equal(held.actors.find(a=>a.spawn.boss).spawn.id,boss.spawn.id);assert.equal(held.actors.find(a=>a.spawn.boss).x,100);assert.equal(draws,afterBirth);
disk.rows.get(key(40)).hp-=5;const injured=disk.rows.get(key(40)).hp;entry=await farm.enter();seq=0;assert.equal(entry.actors.find(a=>a.spawn.boss).hp,injured);await new PrivateFarmStore(disk,{...owner,zone:140}).enter();assert.equal((await new PrivateFarmStore(disk,owner).peek()).actors.find(a=>a.spawn.boss).spawn.id,boss.spawn.id);
// Fifty-six normal deaths while the boss lives do not bank another boss; full outbox blocks its death atomically.
for(let i=0;i<56;i++)await killNormal();assert.equal((await farm.read()).meta.bossCredit,0);disk.rows.get(key(40)).hp=1;const prior=structuredClone(disk.rows),seedCount=seeds;
await assert.rejects(farm.command({stream:entry.stream,seq:seq+1,hits:[{id:boss.spawn.id,skill:0}]},{owner,hero,now:now+1000}),/death-capacity/);assert.deepEqual(disk.rows,prior);assert.equal(seeds,seedCount);await drain();await db.prepare("UPDATE characters SET data=json_set(data,'$.nvDaily.dem',0) WHERE id=10").run();
now+=1000;disk.mode='commit';const deathPacket={stream:entry.stream,seq:++seq,hits:[{id:boss.spawn.id,skill:0}]};await assert.rejects(farm.command(deathPacket,{owner,hero,now}),/response-lost/);const persisted=(await farm.read()).deaths.find(g=>g.victim.boss);assert.equal(persisted.v,2);assert.equal(persisted.victim.actorSlot,40);assert.equal(persisted.victim.ta,0);assert.equal(persisted.kn,Math.max(1,Math.round(canLenCap(boss.spawn.lvl)/killCanThiet(boss.spawn.lvl)*6)));for(const mutate of [g=>{g.v=1;},g=>{delete g.victim.boss;},g=>{g.victim.ta=1;},g=>{g.victim.actorSlot=0;}]){const invalid=structuredClone(persisted);mutate(invalid);assert.equal(validPrivateDeath(invalid),false,'boss role cannot be inferred or forged from its template');}
const madeSeeds=seeds;disk.mode='';await farm.command(deathPacket,{owner,hero,now});assert.equal(seeds,madeSeeds);
await new PrivateFarmStore(disk,{...owner,zone:140}).publish(db);const claimed=await claimRoomRewards(envNT({DB:db}),1,0);assert.equal(claimed.output.pveDeath.kn,persisted.kn);assert.equal(claimed.hero.nvDaily.dem,0,'boss never counts as a normal daily kill');assert.equal(disk.rows.get(key(40)).death.settled,'published');
await assert.rejects(farm.command({stream:entry.stream,seq:seq+1,boss:{x:1,y:1}}),/boss-unearned/);
for(let i=1;i<=250;i++){await killNormal();if(i%40===0)await drain();}
const second=await send({boss:{x:300,y:300}}),nextBoss=second.actors.find(a=>a.spawn.boss);assert.equal(nextBoss.spawn.generation,2);assert.notEqual(nextBoss.spawn.id,boss.spawn.id);
// Packet death order matches the counter reset: only deaths after the boss count anew.
for(const bossFirst of [false,true]){const copy={...disk,rows:structuredClone(disk.rows)},ordered=new PrivateFarmStore(copy,owner,{random:()=>.5,lootSeed:()=>123}),session=await ordered.enter(),normal=await ordered.command({stream:session.stream,seq:1,spawn:[{i:0,x:1,y:1}]});copy.rows.get(key(0)).hp=1;copy.rows.get(key(40)).hp=1;const n=normal.actors.find(a=>!a.spawn.boss).spawn.id,b=normal.actors.find(a=>a.spawn.boss).spawn.id;await ordered.command({stream:session.stream,seq:2,hits:(bossFirst?[b,n]:[n,b]).map(id=>({id,skill:0}))},{owner,hero,now:now+1000});assert.equal((await ordered.read()).meta.bossCredit,bossFirst?1:0);}
// Cold schema migration awards no historical boss credit and preserves every ordinary actor.
const legacy={...disk,rows:structuredClone(disk.rows)};legacy.rows.delete(key(40));const meta=legacy.rows.get('pve:v2:zone:145:meta');meta.v=3;delete meta.bossCredit;meta.generations.pop();for(const[k,row]of legacy.rows)if(k.startsWith('pve:v2:zone:145:actor:'))row.v=3;
const migrated=await new PrivateFarmStore(legacy,owner).read();assert.equal(migrated.meta.v,4);assert.equal(migrated.meta.bossCredit,0);assert.equal(migrated.meta.generations[40],0);assert.equal(migrated.actors[40],null);
const hidden={...disk,rows:structuredClone(disk.rows)};hidden.rows.get(key(40)).present=false;await assert.rejects(new PrivateFarmStore(hidden,owner).enter(),/boss-hidden/);
const eliteDisk={...disk,rows:new Map(),mode:''},eliteFarm=new PrivateFarmStore(eliteDisk,owner,{random:()=>0,lootSeed:()=>123}),eliteEntry=await eliteFarm.enter(),eliteSpawn=await eliteFarm.command({stream:eliteEntry.stream,seq:1,spawn:[{i:0,x:1,y:1}]});assert.equal(eliteSpawn.actors[0].spawn.ta,1);eliteDisk.rows.get(key(0)).hp=1;await eliteFarm.command({stream:eliteEntry.stream,seq:2,hits:[{id:eliteSpawn.actors[0].spawn.id,skill:0}]},{owner,hero,now});assert.equal((await eliteFarm.read()).meta.bossCredit,1);
const corrupt={...disk,rows:structuredClone(disk.rows)};corrupt.rows.delete(key(40));await assert.rejects(new PrivateFarmStore(corrupt,owner).enter(),/actor-missing/);
console.log('Private boss producer:38sourcebosses/21overlap roles, exact drop binding inclzero rolls,250credit lifecycle, single immutable boss/slot40, replay/cold/retire/backpressure/lostcommit, role-aware receipt/EXP/daily and zero-retro migration checked; gateway/client not activated');
