import assert from 'node:assert/strict';
import {PrivateFarmStore} from '../src/private-farm-store.js';
const owner={uid:1,slot:0,characterId:10,zone:145};
function storage(){return{rows:new Map(),mode:'',writes:0,async list({prefix}){return structuredClone(new Map([...this.rows].filter(([k])=>k.startsWith(prefix))));},async transaction(fn){const next=structuredClone(this.rows);await fn({put:async(k,v)=>next.set(k,structuredClone(v)),delete:async k=>next.delete(k)});this.writes++;if(this.mode==='reject')throw Error('storage-rejected');this.rows=next;if(this.mode==='commit')throw Error('response-lost');}};}
let draws=0;const random=()=>{draws++;return .5;},disk=storage(),farm=new PrivateFarmStore(disk,owner,{random}),entry=await farm.enter();
const packet={stream:entry.stream,seq:1,spawn:[{i:0,x:100,y:200}]};
const first=await farm.command(packet);assert.equal(first.ack,1);assert.equal(first.actors.length,1);assert.equal(first.actors[0].spawn.uid,1);const id=first.actors[0].spawn.id,n=draws,writes=disk.writes;
assert.deepEqual(await farm.command(packet),first);assert.equal(draws,n);assert.equal(disk.writes,writes);
await assert.rejects(farm.command({...packet,spawn:[{i:0,x:101,y:200}]}),/payload-mismatch/);
await assert.rejects(farm.command({...packet,seq:3}),/sequence-gap/);
await farm.command({stream:entry.stream,seq:2,retire:[id]});
const replaced=await farm.command({stream:entry.stream,seq:3,spawn:[{i:0,x:300,y:400}]});assert.equal(replaced.actors[0].spawn.id,id);assert.equal(replaced.actors[0].x,300);assert.equal(draws,n,'retire/reposition never rerolls a source variant');
await assert.rejects(farm.command(packet),/stale-sequence/);
const cold=new PrivateFarmStore(disk,owner,{random:()=>{throw Error('restart cannot reroll');}}),next=await cold.enter();assert.notEqual(next.stream,entry.stream);assert.equal(next.actors[0].spawn.id,id);
await assert.rejects(cold.command({stream:entry.stream,seq:4,retire:[id]}),/stale-stream/);
await assert.rejects(new PrivateFarmStore(disk,{...owner,characterId:11}).enter(),/owner-mismatch/);
await assert.rejects(cold.command({stream:next.stream,seq:1,hp:999}),/packet-shape/);
await assert.rejects(cold.command({stream:next.stream,seq:1,spawn:[{i:0,x:0,y:0,tpl:999}]}),/spawn-shape/);
// Failure before commit returns no actor/ack; a lost committed response is replay-safe.
const failureDisk=storage(),failure=new PrivateFarmStore(failureDisk,owner,{random}),session=await failure.enter(),p={stream:session.stream,seq:1,spawn:[{i:0,x:1,y:2}]};
failureDisk.mode='reject';await assert.rejects(failure.command(p),/storage-rejected/);assert.equal((await failure.read()).meta.stream.ack,0);
failureDisk.mode='commit';await assert.rejects(failure.command(p),/response-lost/);const post=draws;
failureDisk.mode='';const replay=await failure.command(p);assert.equal(replay.ack,1);assert.equal(replay.actors.length,1);assert.equal(draws,post);
// Elite retirement cannot erase the actor, and a new stream preserves combat state.
const eDisk=storage(),elite=new PrivateFarmStore(eDisk,owner,{random:()=>0}),es=await elite.enter(),er=await elite.command({stream:es.stream,seq:1,spawn:[{i:0,x:1,y:2}]});assert.equal(er.actors[0].spawn.ta,1);
const eid=er.actors[0].spawn.id,retired=await elite.command({stream:es.stream,seq:2,retire:[eid]});assert.equal(retired.actors.length,1);
assert.ok(eDisk.rows.has('pve:v2:zone:145:meta'),'zone actor state needs an explicit v2 storage scope');
const meta=eDisk.rows.get('pve:v2:zone:145:meta');meta.combat={last:100,tokens:3,targets:[[eid,100,1]]};eDisk.rows.set('pve:v2:zone:145:meta',meta);
await new PrivateFarmStore(eDisk,owner).enter();assert.deepEqual(eDisk.rows.get('pve:v2:zone:145:meta').combat,meta.combat);
// A saved old source key and injured HP are not replaced during stream/source refresh.
const held=eDisk.rows.get('pve:v2:zone:145:actor:0');held.hp=1;held.spawn.sourceKey='previous-source-snapshot';eDisk.rows.set('pve:v2:zone:145:actor:0',held);
const preserved=await new PrivateFarmStore(eDisk,owner,{random:()=>{throw Error('source refresh cannot reroll');}}).enter();assert.equal(preserved.actors[0].spawn.id,eid);assert.equal(preserved.actors[0].hp,1);assert.equal(preserved.actors[0].spawn.sourceKey,'previous-source-snapshot');
// Concurrent retries are serialized and cannot mint two actors for one command.
const cd=storage(),concurrent=new PrivateFarmStore(cd,owner,{random}),ce=await concurrent.enter(),cp={stream:ce.stream,seq:1,spawn:[{i:0,x:1,y:2}]};
const [ca,cb]=await Promise.all([concurrent.command(cp),concurrent.command(cp)]);assert.deepEqual(ca,cb);assert.equal(cd.rows.size,3);
await assert.rejects(concurrent.command({stream:ce.stream,seq:2,spawn:[{i:0,x:1,y:2},{i:0,x:2,y:3}]}),/spawn-shape/);
const reordered=await concurrent.command({spawn:[{y:2,i:0,x:1}],seq:1,stream:ce.stream});assert.deepEqual(reordered,ca,'canonical key order supports exact retry');
const missingDisk=storage();missingDisk.rows=structuredClone(cd.rows);missingDisk.rows.delete('pve:v2:zone:145:actor:0');await assert.rejects(new PrivateFarmStore(missingDisk,owner,{random:()=>{throw Error('missing saved actor cannot reroll');}}).enter(),/actor-missing/);
// Malformed durable state fails closed rather than issuing replacement actors.
const actorKey='pve:v2:zone:145:actor:0',saved=eDisk.rows.get(actorKey);eDisk.rows.set(actorKey,{...saved,hp:NaN});await assert.rejects(new PrivateFarmStore(eDisk,owner).enter(),/actor-invalid/);
console.log('Inactive private store: persisted UUIDs, stream/sequence/replay, no rerolls, ownership, storage failure/ambiguity, elite retirement and strict restore checked; damage/rewards/transport not activated');

// Separate store instances must share serialization and reload state, including after reads.
const sharedDisk=storage(),a=new PrivateFarmStore(sharedDisk,owner,{random}),b=new PrivateFarmStore(sharedDisk,owner,{random});
const start=await a.enter();await b.peek();
const once={stream:start.stream,seq:1,spawn:[{i:0,x:10,y:20}]},beforeDraws=draws;
const [one,two]=await Promise.all([a.command(once),b.command(once)]);assert.deepEqual(one,two);assert.ok(draws>beforeDraws);const afterConcurrent=draws;await a.command(once);assert.equal(draws,afterConcurrent,'retry never redraws across instances');
const renewed=await b.enter();await assert.rejects(a.command({...once,seq:2}),/stale-stream/);assert.equal((await a.peek()).stream,renewed.stream);
const otherMap=new PrivateFarmStore(sharedDisk,{...owner,zone:140},{random}),otherEntry=await otherMap.enter();assert.equal(otherEntry.actors.length,0);
const otherSpawn=await otherMap.command({stream:otherEntry.stream,seq:1,spawn:[{i:0,x:1,y:2}]});assert.equal(otherSpawn.actors[0].spawn.zone,140);
assert.equal((await new PrivateFarmStore(sharedDisk,owner).peek()).actors[0].spawn.id,one.actors[0].spawn.id);
assert.ok(sharedDisk.rows.has('pve:v2:zone:140:meta'));assert.ok(sharedDisk.rows.has('pve:v2:zone:145:meta'));
console.log('Character room scopes isolate map actors; cold/reentrant instances share a queue and cannot restore stale streams or redraw retry actors');

const parallelDisk=storage(),zone145=new PrivateFarmStore(parallelDisk,owner,{random}),zone140=new PrivateFarmStore(parallelDisk,{...owner,zone:140},{random});
parallelDisk.rows.set('character:reserved',{sentinel:1});
const [s145,s140]=await Promise.all([zone145.enter(),zone140.enter()]);
await Promise.all([zone145.command({stream:s145.stream,seq:1,spawn:[{i:0,x:1,y:1}]}),zone140.command({stream:s140.stream,seq:1,spawn:[{i:0,x:2,y:2}]})]);
assert.equal((await zone145.peek()).actors.length,1);assert.equal((await zone140.peek()).actors.length,1);
assert.deepEqual(parallelDisk.rows.get('character:reserved'),{sentinel:1},'zone saves cannot remove character-level state');
