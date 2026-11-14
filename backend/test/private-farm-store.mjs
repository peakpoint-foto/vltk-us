import assert from 'node:assert/strict';
import {PrivateFarmStore} from '../src/private-farm-store.js';
const owner={uid:1,slot:0,characterId:10,zone:145};
function storage(){return{rows:new Map(),mode:'',writes:0,async list(){return structuredClone(this.rows);},async transaction(fn){const next=structuredClone(this.rows);await fn({put:async(k,v)=>next.set(k,structuredClone(v)),delete:async k=>next.delete(k)});this.writes++;if(this.mode==='reject')throw Error('storage-rejected');this.rows=next;if(this.mode==='commit')throw Error('response-lost');}};}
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
const meta=eDisk.rows.get('pve:meta');meta.combat={last:100,tokens:3,targets:[[eid,100,1]]};eDisk.rows.set('pve:meta',meta);
await new PrivateFarmStore(eDisk,owner).enter();assert.deepEqual(eDisk.rows.get('pve:meta').combat,meta.combat);
// Malformed durable state fails closed rather than issuing replacement actors.
const actorKey='pve:actor:0',saved=eDisk.rows.get(actorKey);eDisk.rows.set(actorKey,{...saved,hp:NaN});await assert.rejects(new PrivateFarmStore(eDisk,owner).enter(),/actor-invalid/);
console.log('Inactive private store: persisted UUIDs, stream/sequence/replay, no rerolls, ownership, storage failure/ambiguity, elite retirement and strict restore checked; damage/rewards/transport not activated');
