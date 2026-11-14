import assert from 'node:assert/strict';
import {admitSharedPveWorld} from '../src/phong/pve-world.js';
import {issuePveActionStream,runPveAction} from '../src/phong/pve-action.js';
import {loadQc,qcEvent} from '../src/phong/qc-storage.js';
import {nativeAssets,memoryStorage} from './pve-fixtures.mjs';
const host=storage=>({state:{storage},env:{ASSETS:nativeAssets},socks:new Set()});
async function fixture(){const storage=memoryStorage(),ph=host(storage),world=await admitSharedPveWorld(ph,41),actor=world.actors.find(a=>a.tpl===539&&a.kind===0),context={cid:1,zone:41,visit:0,membership:crypto.randomUUID(),world:world.epoch,nativeSource:world.nativeSource,hpSource:world.hpSource},stream=await issuePveActionStream(ph,context),packet={stream:stream.id,seq:1,intent:{type:'attack',target:actor.id,skill:0}};assert.equal(actor.hp,1);return{storage,ph,world,actor,context,stream,packet};}
const mob=(f,id=f.actor.id)=>f.ph.qc.get(41).mobs.get(id);
const kill=f=>()=>{mob(f).hp=0;return{target:f.actor.id,hp:0};};
let passed=0,failed=0;const test=async(name,fn)=>{try{await fn();passed++;console.log('PASS '+name);}catch(error){failed++;console.log('FAIL '+name+': '+error.message);}};
await test('only server HP crossing creates source-bound durable observation with action ACK',async()=>{
 const f=await fixture(),result=await runPveAction(f.ph,f.context,f.packet,kill(f)),record=mob(f).pveDeath;assert.ok(record);assert.equal(record.state,'observed');assert.equal(record.id,'pve:'+41+':'+f.actor.id);assert.equal(record.fromHp,1);assert.equal(record.facts.actor,f.actor.id);assert.equal(record.facts.tpl,539);assert.equal(record.facts.hpMax,1);assert.equal(record.facts.level,45);assert.deepEqual(record.context,f.context);assert.equal(record.action.stream,f.stream.id);assert.equal(record.action.seq,1);assert.match(record.action.intent,/^[0-9a-f]{64}$/);assert.equal(result.seq,1);
 const stored=[...f.storage.rows.values()].find(r=>r.type==='mob'&&r.value.u===f.actor.id);assert.deepEqual(stored.value.pveDeath,record);assert.equal(stored.value.hp,0);const ack=[...f.storage.rows.values()].find(r=>r.type==='actor');assert.equal(ack.value.seq,1);assert.ok(!Object.hasOwn(record,'gold'));assert.ok(!Object.hasOwn(record,'experience'));
 const snapshot=await admitSharedPveWorld(f.ph,41);assert.equal(snapshot.actors.find(a=>a.id===f.actor.id).pveDeath,undefined);
});
await test('executor result cannot invent a death while server HP remains positive',async()=>{
 const f=await fixture();await runPveAction(f.ph,f.context,f.packet,()=>({hp:0,dead:true,gold:999}));assert.equal(mob(f).hp,1);assert.equal(mob(f).pveDeath,undefined);
});
await test('restart lost ACK and parallel exact replay cannot create another observation',async()=>{
 const f=await fixture();let calls=0;const execute=()=>{calls++;return kill(f)();};const results=await Promise.all([runPveAction(f.ph,f.context,f.packet,execute),runPveAction(f.ph,f.context,f.packet,execute)]);assert.equal(calls,1);assert.equal(results.filter(r=>r.replayed).length,1);const before=structuredClone(mob(f).pveDeath),next=host(f.storage),replay=await runPveAction(next,f.context,f.packet,()=>{throw Error('replay executed');});assert.ok(before);assert.equal(replay.replayed,true);assert.deepEqual(next.qc.get(41).mobs.get(f.actor.id).pveDeath,before);await assert.rejects(runPveAction(next,f.context,{...f.packet,seq:2},()=>{}));
});
await test('two server-owned streams racing one living actor create one life observation',async()=>{
 const f=await fixture(),other={...f.context,cid:2,membership:crypto.randomUUID()},stream=await issuePveActionStream(f.ph,other);let calls=0;const execute=()=>{calls++;return kill(f)();};const result=await Promise.allSettled([runPveAction(f.ph,f.context,f.packet,execute),runPveAction(f.ph,other,{...f.packet,stream:stream.id},execute)]);assert.equal(result.filter(r=>r.status==='fulfilled').length,1);assert.equal(calls,1);assert.ok([1,2].includes(mob(f).pveDeath.context.cid));
});
await test('one owned area action records each actual crossing with its own victim facts',async()=>{
 const f=await fixture(),second=f.world.actors.find(a=>a.kind===0&&a.id!==f.actor.id);await runPveAction(f.ph,f.context,f.packet,()=>{mob(f).hp=0;mob(f,second.id).hp=0;return{hp:0};});const a=mob(f).pveDeath,b=mob(f,second.id).pveDeath;assert.ok(a&&b);assert.notEqual(a.id,b.id);assert.equal(b.fromHp,second.hp);assert.equal(b.facts.tpl,second.tpl);assert.deepEqual(a.action,b.action);assert.equal(a.context.cid,b.context.cid);
});
await test('stream rotation keeps old life evidence and never resurrects the dead target',async()=>{
 const f=await fixture();await runPveAction(f.ph,f.context,f.packet,kill(f));const before=structuredClone(mob(f).pveDeath),context={...f.context,visit:1,membership:crypto.randomUUID()},stream=await issuePveActionStream(f.ph,context);assert.ok(before);await assert.rejects(runPveAction(f.ph,context,{...f.packet,stream:stream.id},()=>{}));assert.deepEqual(mob(f).pveDeath,before);
});
await test('executor cannot forge an observation or replace actor identity inside admitted action',async()=>{
 for(const change of [f=>{mob(f).pveDeath={v:1,state:'observed'};},f=>{const q=f.ph.qc.get(41);q.mobs.set(f.actor.id,{...mob(f),hp:0});},f=>{const q=f.ph.qc.get(41),a=mob(f);q.mobs.delete(f.actor.id);q.mobs.set('forged-map-key',a);},f=>{const a=f.world.actors.find(a=>a.kind===0&&a.hpMax>1);const q=f.ph.qc.get(41),first=q.mobs.get(f.actor.id),second=q.mobs.get(a.id);q.mobs.set(f.actor.id,second);q.mobs.set(a.id,first);}]){const f=await fixture(),before=structuredClone(f.storage.rows);await assert.rejects(runPveAction(f.ph,f.context,f.packet,()=>{change(f);return{hp:0};}));assert.deepEqual(f.storage.rows,before);}
});
await test('executor cannot replace stream bookkeeping and commit HP without its ACK',async()=>{
 const f=await fixture(),before=structuredClone(f.storage.rows);await assert.rejects(runPveAction(f.ph,f.context,f.packet,()=>{mob(f).hp=0;const key='pve:'+f.context.cid;f.ph.qcDon.set(key,{...f.ph.qcDon.get(key)});return{hp:0};}));assert.deepEqual(f.storage.rows,before);
});
await test('old death evidence cannot be edited removed or revived by a later action',async()=>{
 for(const change of [a=>{a.pveDeath.action.seq++;},a=>{delete a.pveDeath;},a=>{a.hp=a.hpMax;}]){const f=await fixture();await runPveAction(f.ph,f.context,f.packet,kill(f));assert.ok(mob(f).pveDeath);const second=f.world.actors.find(a=>a.kind===0&&a.id!==f.actor.id),packet={...f.packet,seq:2,intent:{...f.packet.intent,target:second.id}},before=structuredClone(f.storage.rows);await assert.rejects(runPveAction(f.ph,f.context,packet,()=>{change(mob(f));return{hp:0};}));assert.deepEqual(f.storage.rows,before);}
});
await test('exception invalid result and failed storage roll HP observation and ACK back together',async()=>{
 for(const kind of ['exception','result','storage']){const f=await fixture(),before=structuredClone(f.storage.rows),transaction=f.storage.transaction.bind(f.storage);if(kind==='storage')f.storage.transaction=async()=>{throw Error('storage failure');};await assert.rejects(runPveAction(f.ph,f.context,f.packet,()=>{mob(f).hp=0;if(kind==='exception')throw Error('executor failed');return kind==='result'?{oversized:'x'.repeat(4097)}:{hp:0};}));assert.deepEqual(f.storage.rows,before);f.storage.transaction=transaction;await loadQc(f.ph);assert.equal(mob(f).hp,1);assert.equal(mob(f).pveDeath,undefined);assert.equal((await issuePveActionStream(f.ph,f.context)).seq,0);}
});
await test('ambiguous committed write reloads one observation and replays without re-execution',async()=>{
 const f=await fixture(),transaction=f.storage.transaction.bind(f.storage);let failed=false,calls=0;f.storage.transaction=async work=>{await transaction(work);if(!failed){failed=true;throw Error('ambiguous committed write');}};await assert.rejects(runPveAction(f.ph,f.context,f.packet,()=>{calls++;return kill(f)();}));const row=[...f.storage.rows.values()].find(r=>r.type==='mob'&&r.value.u===f.actor.id);assert.ok(row.value.pveDeath);const observed=structuredClone(row.value.pveDeath),replayed=await runPveAction(f.ph,f.context,f.packet,()=>{calls++;return kill(f)();});assert.equal(replayed.replayed,true);assert.equal(calls,1);assert.deepEqual(mob(f).pveDeath,observed);
});
await test('corrupt persisted evidence fails closed rather than healing or recreating it',async()=>{
 for(const change of [r=>{r.facts.tpl=1;},r=>{r.id='foreign';},r=>{r.v=2;},r=>{r.state='paid';},r=>{r.fromHp=0;},r=>{r.fromHp=2;},r=>{r.facts=null;},r=>{r.context.cid=0;},r=>{r.context.visit=-1;},r=>{r.context.membership='bad';},r=>{r.context.world=crypto.randomUUID();},r=>{r.context.nativeSource='0'.repeat(64);},r=>{r.action.seq=0;},r=>{r.action.stream='bad';},r=>{r.action.intent='bad';},r=>{r.action=null;},r=>{r.gold=999;}]){const f=await fixture();await runPveAction(f.ph,f.context,f.packet,kill(f));const row=[...f.storage.rows.values()].find(r=>r.type==='mob'&&r.value.u===f.actor.id);assert.ok(row.value.pveDeath);change(row.value.pveDeath);const before=structuredClone(f.storage.rows);await assert.rejects(admitSharedPveWorld(host(f.storage),41));assert.deepEqual(f.storage.rows,before);}
});
await test('legacy dead actors gain no retroactive observation and RAM-only execution is refused',async()=>{
 const f=await fixture();await qcEvent(f.ph,()=>{mob(f).hp=0;});await assert.rejects(runPveAction(f.ph,f.context,f.packet,()=>{}));assert.equal(mob(f).pveDeath,undefined);const ph=host(undefined),world=await admitSharedPveWorld(ph,41),actor=world.actors.find(a=>a.tpl===539),context={...f.context,world:world.epoch},stream=await issuePveActionStream(ph,context);let called=false;await assert.rejects(runPveAction(ph,context,{...f.packet,stream:stream.id,intent:{...f.packet.intent,target:actor.id}},()=>{called=true;return{hp:0};}));assert.equal(called,false);
});
await test('mid-transaction death row write failure cannot persist HP without action ACK',async()=>{
 const f=await fixture(),before=structuredClone(f.storage.rows),transaction=f.storage.transaction.bind(f.storage);let staged=false;
 f.storage.transaction=work=>transaction(tx=>work({...tx,put:async(key,value)=>{await tx.put(key,value);if(value.type==='mob'&&value.value.u===f.actor.id&&value.value.pveDeath){staged=true;throw Error('death row staged before ACK');}}}));
 await assert.rejects(runPveAction(f.ph,f.context,f.packet,kill(f)),/death row staged/);assert.equal(staged,true);assert.deepEqual(f.storage.rows,before);f.storage.transaction=transaction;await loadQc(f.ph);assert.equal(mob(f).hp,1);assert.equal(mob(f).pveDeath,undefined);assert.equal((await issuePveActionStream(f.ph,f.context)).seq,0);
});
await test('server advances one world revision for each admitted action and none on replay',async()=>{
 const f=await fixture();await runPveAction(f.ph,f.context,f.packet,kill(f));assert.equal(f.ph.qc.get(41).rev,f.world.rev+1);await runPveAction(f.ph,f.context,f.packet,()=>{throw Error('replayed executor');});assert.equal(f.ph.qc.get(41).rev,f.world.rev+1);
 const legacy=await fixture();await runPveAction(legacy.ph,legacy.context,legacy.packet,()=>{kill(legacy)();legacy.ph.qc.get(41).rev++;return{hp:0};});assert.equal(legacy.ph.qc.get(41).rev,legacy.world.rev+1);
 const bad=await fixture(),before=structuredClone(bad.storage.rows);await assert.rejects(runPveAction(bad.ph,bad.context,bad.packet,()=>{kill(bad)();bad.ph.qc.get(41).rev+=3;return{hp:0};}));assert.deepEqual(bad.storage.rows,before);
 const exhausted=await fixture();await qcEvent(exhausted.ph,()=>{exhausted.ph.qc.get(41).rev=Number.MAX_SAFE_INTEGER;});const exhaustedRows=structuredClone(exhausted.storage.rows);await assert.rejects(runPveAction(exhausted.ph,exhausted.context,exhausted.packet,kill(exhausted)));assert.deepEqual(exhausted.storage.rows,exhaustedRows);
});
await test('executor cannot change another stream or alias its receipt array before appending ACK',async()=>{
 for(const change of [(current,other)=>{other.seq=1;},(current,other)=>{current.receipts=other.receipts;}]){const f=await fixture(),otherContext={...f.context,cid:2,membership:crypto.randomUUID()};await issuePveActionStream(f.ph,otherContext);const before=structuredClone(f.storage.rows);await assert.rejects(runPveAction(f.ph,f.context,f.packet,()=>{kill(f)();change(f.ph.qcDon.get('pve:1'),f.ph.qcDon.get('pve:2'));return{hp:0};}));assert.deepEqual(f.storage.rows,before);}
});
console.log(`${passed} PvE death observation checks passed; ${failed} failed`);if(failed)process.exitCode=1;
