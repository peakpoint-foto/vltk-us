import assert from 'node:assert/strict';
import {PrivateFarmStore} from '../src/private-farm-store.js';
import {tinhChiso} from '../src/chiso.js';
import {readQcLoot} from '../src/qc-loot.js';
const owner={uid:1,slot:0,characterId:10,zone:145},hero={lvl:40,series:0,str:20,dex:20,vit:20,eng:20,equip:{},skills:{1:1},srv:{mau:{hp:100}}};
const prefix=z=>`pve:v2:zone:${z}:`;
function storage(){return{rows:new Map(),mode:'',async list({prefix}){return structuredClone(new Map([...this.rows].filter(([k])=>k.startsWith(prefix))));},async transaction(fn){const next=structuredClone(this.rows);await fn({put:async(k,v)=>next.set(k,structuredClone(v)),delete:async k=>next.delete(k),setAlarm:async()=>{},deleteAlarm:async()=>{}});if(this.mode==='reject')throw Error('storage-rejected');this.rows=next;if(this.mode==='commit')throw Error('response-lost');}};}
let now=100000,seeds=0;const disk=storage(),options={random:()=>.5,lootSeed:()=>{seeds++;return 123456;}},farm=new PrivateFarmStore(disk,owner,options);
const authority=()=>({owner,hero:structuredClone(hero),now}),wound=(d,z,i,hp=1)=>{const key=prefix(z)+'actor:'+i;const r=d.rows.get(key);r.hp=hp;d.rows.set(key,r);};
let entry=await farm.enter(),seq=0;
const send=(extra,ctx=authority())=>farm.command({stream:entry.stream,seq:++seq,...extra},ctx);
let spawned=await send({spawn:[{i:0,x:100,y:200},{i:1,x:101,y:200}]});const actor=spawned.actors[0],id=actor.spawn.id;
const damage=Math.max(1,Math.round(tinhChiso(hero).dmg.reduce((n,v)=>n+v,0)/2));
await send({hits:[{id,skill:0}]});assert.equal((await farm.read()).actors[0].hp,actor.hp-damage,'damage comes from saved hero stats, not the packet');
for(const hit of [{id,skill:0,damage:1e9},{id,skill:0,crit:1}]){const packet={stream:entry.stream,seq:seq+1,hits:[hit]};await assert.rejects(farm.command(packet,authority()),/hit-shape/);}
await assert.rejects(farm.command({stream:entry.stream,seq:seq+1,hits:[{id,skill:99999}]},authority()),/unlearned-skill/);
await assert.rejects(farm.command({stream:entry.stream,seq:seq+1,hits:[{id,skill:0}]}),/combat-context/,'gateway has not enabled hits');
await assert.rejects(farm.command({stream:entry.stream,seq:seq+1,hits:[{id,skill:0}]},{...authority(),owner:{...owner,characterId:11}}),/combat-context/);
wound(disk,145,0);now+=1000;
const lethal={stream:entry.stream,seq:++seq,hits:[{id,skill:0}]},beforeSeeds=seeds;
const dead=await farm.command(lethal,authority());assert.equal(dead.actors.length,1);assert.equal(seeds,beforeSeeds+1);
const saved=await farm.read(),tombstone=saved.actors[0];assert.equal(tombstone.hp,0);assert.equal(tombstone.present,false);assert.equal(tombstone.death.victim,id);
const deathKey='pve:v2:death:'+tombstone.death.id,grant=structuredClone(disk.rows.get(deathKey));assert.equal(grant.victim.id,id);assert.equal(grant.victim.se,actor.spawn.se);assert.equal(grant.loot.se,actor.spawn.se);assert.ok(grant.kn>0);readQcLoot(grant.loot);
assert.deepEqual(await farm.command(lethal,authority()),dead);assert.equal(seeds,beforeSeeds+1,'replay cannot regenerate loot');
const next=await send({spawn:[{i:0,x:110,y:210}]});assert.notEqual(next.actors[0].spawn.id,id);assert.equal(next.actors[0].spawn.generation,2);assert.deepEqual(disk.rows.get(deathKey),grant,'replacement retains immutable old grant');
// A second map and a new stream retain the same total budget.
const globalBefore=structuredClone(disk.rows.get('pve:v2:budget'));
const other=new PrivateFarmStore(disk,{...owner,zone:140},options);await other.enter();entry=await farm.enter();seq=0;assert.deepEqual(disk.rows.get('pve:v2:budget'),globalBefore);
// Lost committed responses replay the death and receipt rather than drawing again.
const target=next.actors[0].spawn.id;wound(disk,145,0);now+=1000;
const ambiguous={stream:entry.stream,seq:++seq,hits:[{id:target,skill:0}]};disk.mode='commit';await assert.rejects(farm.command(ambiguous,authority()),/response-lost/);const count=seeds;disk.mode='';await farm.command(ambiguous,authority());assert.equal(seeds,count);
// Owner/index/receipt and tombstone correlations are checked on cold restore.
for(const mutate of [d=>d.rows.delete(deathKey),d=>d.rows.get('pve:v2:budget').pending.push(crypto.randomUUID()),d=>{d.rows.get(deathKey).victim.se=(grant.victim.se+1)%5;},d=>{d.rows.get(deathKey).owner.characterId++;}]){const broken=storage();broken.rows=structuredClone(disk.rows);mutate(broken);await assert.rejects(new PrivateFarmStore(broken,owner,options).peek());}
// Whole-packet preflight rejects a later bad source before the first death draws RNG.
const freshDisk=storage(),freshFarm=new PrivateFarmStore(freshDisk,owner,options),freshEntry=await freshFarm.enter();
const two=await freshFarm.command({stream:freshEntry.stream,seq:1,spawn:[{i:0,x:1,y:1},{i:1,x:2,y:2}]});wound(freshDisk,145,0);wound(freshDisk,145,1);freshDisk.rows.get(prefix(145)+'actor:1').spawn.dropFile='\\settings\\droprate\\unknown.ini';
const preflightSeeds=seeds;await assert.rejects(freshFarm.command({stream:freshEntry.stream,seq:2,hits:two.actors.map(a=>({id:a.spawn.id,skill:0}))},authority()),/death-source/);assert.equal(seeds,preflightSeeds);assert.equal((await freshFarm.read()).actors[0].hp,1);
// Real bounded pending outbox: 55 deaths, then reject a packet projecting two more.
const capDisk=storage(),capFarm=new PrivateFarmStore(capDisk,owner,options),capEntry=await capFarm.enter();let cs=0;
for(let i=0;i<55;i++){const s=await capFarm.command({stream:capEntry.stream,seq:++cs,spawn:[{i:0,x:1,y:1}]});wound(capDisk,145,0);now+=1000;await capFarm.command({stream:capEntry.stream,seq:++cs,hits:[{id:s.actors[0].spawn.id,skill:0}]},authority());}
const last=await capFarm.command({stream:capEntry.stream,seq:++cs,spawn:[{i:0,x:1,y:1},{i:1,x:2,y:2}]});wound(capDisk,145,0);wound(capDisk,145,1);now+=1000;const cappedSeeds=seeds,prior=structuredClone(capDisk.rows);
await assert.rejects(capFarm.command({stream:capEntry.stream,seq:cs+1,hits:last.actors.map(a=>({id:a.spawn.id,skill:0}))},authority()),/death-capacity/);assert.equal(seeds,cappedSeeds);assert.deepEqual(capDisk.rows,prior,'full outbox commits neither HP, budget, stream ack nor grants');
console.log('Inactive private combat/death: server stat damage, strict skill intent, persisted global budget, atomic HP0+tombstone+source loot+EXP, replacement/replay, lost response, corruption and whole-packet source/cap preflight checked');

// Exhaustion survives stream entry, map switches, cold stores and backwards clocks.
const bd=storage(),bf=new PrivateFarmStore(bd,owner,options),bs=await bf.enter();
const crowd=await bf.command({stream:bs.stream,seq:1,spawn:Array.from({length:8},(_,i)=>({i,x:i,y:0}))});
const sixteen=crowd.actors.flatMap(a=>[{id:a.spawn.id,skill:0},{id:a.spawn.id,skill:0}]);
await bf.command({stream:bs.stream,seq:2,hits:sixteen},authority());assert.equal(bd.rows.get('pve:v2:budget').tokens,0);
const otherOwner={...owner,zone:140},bo=new PrivateFarmStore(bd,otherOwner,options),os=await bo.enter();
const om=await bo.command({stream:os.stream,seq:1,spawn:[{i:0,x:0,y:0}]}),oh=om.actors[0];
await bo.command({stream:os.stream,seq:2,hits:[{id:oh.spawn.id,skill:0}]},{...authority(),owner:otherOwner});assert.equal((await bo.read()).actors[0].hp,oh.hp);
const freshStream=await new PrivateFarmStore(bd,owner,options).enter();
await bf.command({stream:freshStream.stream,seq:1,hits:[{id:crowd.actors[0].spawn.id,skill:0}]},{...authority(),now:now-1000});assert.equal(bd.rows.get('pve:v2:budget').tokens,0);
now+=125;await bo.command({stream:os.stream,seq:3,hits:[{id:oh.spawn.id,skill:0}]},{...authority(),owner:otherOwner});assert.equal((await bo.read()).actors[0].hp,oh.hp-damage);
const missingBudget=storage();missingBudget.rows=structuredClone(bd.rows);missingBudget.rows.delete('pve:v2:budget');await assert.rejects(new PrivateFarmStore(missingBudget,{...owner,zone:2},options).enter(),/budget-missing/);
// A rejected transaction spends no tokens, HP or stream acknowledgement.
const beforeReject=structuredClone(bd.rows);bd.mode='reject';await assert.rejects(bo.command({stream:os.stream,seq:4,hits:[{id:oh.spawn.id,skill:0}]},{...authority(),owner:otherOwner}),/storage-rejected/);bd.mode='';assert.deepEqual(bd.rows,beforeReject);
// Explicit legacy positive-HP migration keeps IDs, injury and reserved combat data.
const legacy=storage();legacy.rows=structuredClone(bd.rows);const lm=legacy.rows.get(prefix(145)+'meta');lm.v=1;delete lm.bossCredit;lm.generations.pop();
for(const [key,row]of legacy.rows)if(key.startsWith(prefix(145)+'actor:')){row.v=1;delete row.death;}
const beforeLegacy=structuredClone(legacy.rows.get(prefix(145)+'actor:0'));
await new PrivateFarmStore(legacy,owner,options).enter();const afterLegacy=legacy.rows.get(prefix(145)+'actor:0');assert.equal(afterLegacy.v,4);assert.equal(afterLegacy.hp,beforeLegacy.hp);assert.equal(afterLegacy.spawn.id,beforeLegacy.spawn.id);assert.equal(afterLegacy.death,null);
console.log('Private total/target budgets persist across maps/streams/cold stores; clock rollback and missing budget cannot create extra bursts; rejected writes and legacy HP migration checked');

// Target limits apply even with spare total budget; refill is earned by server time.
const td=storage(),tf=new PrivateFarmStore(td,owner,options),te=await tf.enter(),tm=await tf.command({stream:te.stream,seq:1,spawn:[{i:0,x:0,y:0}]}),targetId=tm.actors[0].spawn.id;
await tf.command({stream:te.stream,seq:2,hits:Array.from({length:3},()=>({id:targetId,skill:0}))},authority());
assert.equal((await tf.read()).actors[0].hp,tm.actors[0].hp-2*damage);assert.equal(td.rows.get('pve:v2:budget').tokens,14);
now+=125;await tf.command({stream:te.stream,seq:3,hits:[{id:targetId,skill:0}]},authority());assert.equal((await tf.read()).actors[0].hp,tm.actors[0].hp-3*damage);
// Corrupt tombstones and implausible receipt generations cannot authorize replacement.
for(const mutate of [d=>d.rows.get(prefix(145)+'actor:0').death.id=crypto.randomUUID(),d=>d.rows.get(prefix(145)+'actor:0').present=true,d=>d.rows.delete(prefix(145)+'actor:0'),d=>d.rows.get(deathKey).victim.generation=999999]){const broken=storage();broken.rows=structuredClone(disk.rows);mutate(broken);await assert.rejects(new PrivateFarmStore(broken,owner,options).enter());}
console.log('Per-target burst/refill with spare global tokens, corrupt tombstones, missing used actors and future death generations rejected');
