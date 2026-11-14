import assert from 'node:assert/strict';
import {admitSharedPveWorld} from '../src/phong/pve-world.js';
import {nativeAssets,memoryStorage} from './pve-fixtures.mjs';
import {loadQc} from '../src/phong/qc-storage.js';
const make=storage=>({state:{storage},env:{ASSETS:nativeAssets},socks:new Set()});
let passed=0,failed=0;
const test=async(name,fn)=>{try{await fn();passed++;console.log('PASS '+name);}catch(e){failed++;console.log('FAIL '+name+': '+e.message);}};
// Import at runtime: RED must execute each test, not fail test-module linking.
const api=()=>import('../src/phong/pve-action.js');
async function fixture(){const storage=memoryStorage(),ph=make(storage),world=await admitSharedPveWorld(ph,19),context={cid:1,zone:19,visit:0,membership:crypto.randomUUID(),world:world.epoch,nativeSource:world.nativeSource,hpSource:world.hpSource};return {storage,ph,world,context};}
const packet=(stream,target,seq=1)=>({stream:stream.id,seq,intent:{type:'attack',target,skill:0}});
const damage=(ph,id,counter)=>()=>{counter.n++;const a=ph.qc.get(19).mobs.get(id);a.hp-=1;ph.qc.get(19).rev++;return {target:id,hp:a.hp};};
await test('server issuance is idempotent for one membership and persists across reload',async()=>{
  const {issuePveActionStream}=await api(),f=await fixture(),a=await issuePveActionStream(f.ph,f.context),b=await issuePveActionStream(f.ph,f.context);assert.deepEqual(a,b);assert.equal(a.seq,0);assert.match(a.id,/^[0-9a-f-]{36}$/);assert.deepEqual(await issuePveActionStream(make(f.storage),f.context),a);
});
await test('lost ACK exact replay returns durable result without applying damage twice',async()=>{
  const {issuePveActionStream,runPveAction}=await api(),f=await fixture(),stream=await issuePveActionStream(f.ph,f.context),target=f.world.actors[0].id,p=packet(stream,target),calls={n:0};
  const a=await runPveAction(f.ph,f.context,p,damage(f.ph,target,calls));assert.equal(a.replayed,false);assert.equal(calls.n,1);a.result.hp=-999;
  const next=make(f.storage),b=await runPveAction(next,f.context,p,()=>{throw Error('replay executed');});assert.equal(b.replayed,true);assert.equal(b.result.hp,f.world.actors[0].hp-1);assert.equal(next.qc.get(19).mobs.get(target).hp,b.result.hp);assert.equal(b.seq,1);
});
await test('parallel identical sequence applies once and altered intent conflicts',async()=>{
  const {issuePveActionStream,runPveAction}=await api(),f=await fixture(),s=await issuePveActionStream(f.ph,f.context),target=f.world.actors[0].id,p=packet(s,target),calls={n:0};
  const results=await Promise.all([runPveAction(f.ph,f.context,p,damage(f.ph,target,calls)),runPveAction(f.ph,f.context,p,damage(f.ph,target,calls))]);assert.equal(calls.n,1);assert.equal(results.filter(r=>r.replayed).length,1);
  await assert.rejects(runPveAction(f.ph,f.context,{...p,intent:{...p.intent,skill:1}},()=>{}));
});
await test('gaps, missing stream, client damage and malformed inputs cannot execute',async()=>{
  const {issuePveActionStream,runPveAction}=await api(),f=await fixture(),s=await issuePveActionStream(f.ph,f.context),p=packet(s,f.world.actors[0].id);
  let executions=0;for(const bad of [{...p,seq:0},{...p,seq:2},{...p,stream:crypto.randomUUID()},{...p,damage:999},{...p,intent:{...p.intent,crit:1}},{...p,intent:{...p.intent,skill:'1'}},{...p,intent:{...p.intent,target:'x'.repeat(300)}}])await assert.rejects(runPveAction(f.ph,f.context,bad,()=>{executions++;return {ok:true};}));assert.equal(executions,0);
  assert.equal((await issuePveActionStream(f.ph,f.context)).seq,0);
});
await test('reentry retires old stream; stale visit and same-visit foreign membership fail',async()=>{
  const {issuePveActionStream,runPveAction}=await api(),f=await fixture(),s=await issuePveActionStream(f.ph,f.context),next={...f.context,visit:1,membership:crypto.randomUUID()},newStream=await issuePveActionStream(f.ph,next);assert.notEqual(newStream.id,s.id);
  await assert.rejects(issuePveActionStream(f.ph,f.context));await assert.rejects(issuePveActionStream(f.ph,{...next,membership:crypto.randomUUID()}));await assert.rejects(runPveAction(f.ph,next,packet(s,f.world.actors[0].id),()=>{}));
});
await test('CID/world/source mismatch cannot bind or consume a foreign stream',async()=>{
  const {issuePveActionStream,runPveAction}=await api(),f=await fixture(),s=await issuePveActionStream(f.ph,f.context),p=packet(s,f.world.actors[0].id);
  for(const c of [{...f.context,cid:2},{...f.context,world:crypto.randomUUID()},{...f.context,hpSource:'0'.repeat(64)},{...f.context,nativeSource:'0'.repeat(64)}])await assert.rejects(runPveAction(f.ph,c,p,()=>{}));
  for(const c of [{...f.context,visit:-1},{...f.context,cid:'1'},{...f.context,zone:2},{...f.context,world:crypto.randomUUID()}])await assert.rejects(issuePveActionStream(f.ph,c));
});
await test('executor exception rolls actor mutation and ACK back together',async()=>{
  const {issuePveActionStream,runPveAction}=await api(),f=await fixture(),s=await issuePveActionStream(f.ph,f.context),target=f.world.actors[0].id,p=packet(s,target),before=structuredClone(f.storage.rows);
  await assert.rejects(runPveAction(f.ph,f.context,p,()=>{f.ph.qc.get(19).mobs.get(target).hp--;throw Error('fixture invalid action');}));assert.deepEqual(f.storage.rows,before);await loadQc(f.ph);assert.equal(f.ph.qc.get(19).mobs.get(target).hp,f.world.actors[0].hp);assert.equal((await issuePveActionStream(f.ph,f.context)).seq,0);
});
await test('failed or ambiguous commit reloads canonical stream before retry',async()=>{
  const {issuePveActionStream,runPveAction}=await api();
  for(const ambiguous of [false,true]){const f=await fixture(),s=await issuePveActionStream(f.ph,f.context),target=f.world.actors[0].id,p=packet(s,target),tx=f.storage.transaction.bind(f.storage),calls={n:0};let fail=true;
    f.storage.transaction=async fn=>{if(!fail)return tx(fn);fail=false;if(ambiguous)await tx(fn);throw Error('fixture storage failure');};
    await assert.rejects(runPveAction(f.ph,f.context,p,damage(f.ph,target,calls)));const r=await runPveAction(f.ph,f.context,p,damage(f.ph,target,calls));assert.equal(r.replayed,ambiguous);assert.equal(r.result.hp,f.world.actors[0].hp-1);assert.equal(calls.n,ambiguous?1:2);
  }
});
await test('bounded receipts retire old sequences without reopening them',async()=>{
  const {issuePveActionStream,runPveAction}=await api(),f=await fixture(),s=await issuePveActionStream(f.ph,f.context),target=f.world.actors[0].id,calls={n:0};for(let seq=1;seq<=12;seq++)await runPveAction(f.ph,f.context,packet(s,target,seq),damage(f.ph,target,calls));
  await assert.rejects(runPveAction(f.ph,f.context,packet(s,target,1),()=>{}));assert.equal(calls.n,12);assert.equal((await issuePveActionStream(f.ph,f.context)).seq,12);
});
await test('invalid or oversized executor outcomes roll back mutation and keep sequence available',async()=>{
  const {issuePveActionStream,runPveAction}=await api(),f=await fixture(),s=await issuePveActionStream(f.ph,f.context),target=f.world.actors[0].id,p=packet(s,target);
  for(const result of [undefined,{hp:NaN},{blob:'x'.repeat(4097)},{nested:()=>1}]){await assert.rejects(runPveAction(f.ph,f.context,p,()=>{f.ph.qc.get(19).mobs.get(target).hp--;return result;}));assert.equal((await issuePveActionStream(f.ph,f.context)).seq,0);assert.equal(f.ph.qc.get(19).mobs.get(target).hp,f.world.actors[0].hp);}
});
await test('corrupted receipt or sequence fails closed without resetting stream',async()=>{
  const {issuePveActionStream,runPveAction}=await api();for(const kind of ['seq','receipt']){const f=await fixture(),s=await issuePveActionStream(f.ph,f.context),target=f.world.actors[0].id;await runPveAction(f.ph,f.context,packet(s,target),damage(f.ph,target,{n:0}));const row=[...f.storage.rows.values()].find(r=>r.type==='actor');if(kind==='seq')row.value.seq=2;else row.value.receipts[0].intent='corrupt';const before=structuredClone(f.storage.rows);await assert.rejects(issuePveActionStream(make(f.storage),f.context));assert.deepEqual(f.storage.rows,before);}
});
await test('valid executor result cannot commit invalid actor HP or world identity',async()=>{
  const {issuePveActionStream,runPveAction}=await api();for(const kind of ['hp','epoch']){const f=await fixture(),s=await issuePveActionStream(f.ph,f.context),target=f.world.actors[0].id,before=structuredClone(f.storage.rows);await assert.rejects(runPveAction(f.ph,f.context,packet(s,target),()=>{const q=f.ph.qc.get(19);if(kind==='hp')q.mobs.get(target).hp=-1;else q.epoch=crypto.randomUUID();return {ok:true};}));assert.deepEqual(f.storage.rows,before);assert.equal((await issuePveActionStream(f.ph,f.context)).seq,0);}
});
await test('unknown, foreign generation or dead target is rejected before executor',async()=>{
  const {issuePveActionStream,runPveAction}=await api(),{qcEvent}=await import('../src/phong/qc-storage.js'),f=await fixture(),s=await issuePveActionStream(f.ph,f.context),target=f.world.actors[0].id;let executions=0;
  for(const id of [target.replace(f.world.epoch,crypto.randomUUID()),target.replace(/:1$/,':2'),f.world.epoch+':999:999:999:1'])await assert.rejects(runPveAction(f.ph,f.context,packet(s,id),()=>{executions++;return {ok:true};}));
  await qcEvent(f.ph,()=>{f.ph.qc.get(19).mobs.get(target).hp=0;});await assert.rejects(runPveAction(f.ph,f.context,packet(s,target),()=>{executions++;return {ok:true};}));assert.equal(executions,0);assert.equal((await issuePveActionStream(f.ph,f.context)).seq,0);
});
await test('exact replay remains readable after the admitted action reduces target HP to zero',async()=>{
  const {issuePveActionStream,runPveAction}=await api(),storage=memoryStorage(),ph=make(storage),world=await admitSharedPveWorld(ph,41),target=world.actors.find(a=>a.tpl===539&&a.kind===0),context={cid:1,zone:41,visit:0,membership:crypto.randomUUID(),world:world.epoch,nativeSource:world.nativeSource,hpSource:world.hpSource},s=await issuePveActionStream(ph,context),p=packet(s,target.id);assert.equal(target.hp,1);
  const first=await runPveAction(ph,context,p,()=>{ph.qc.get(41).mobs.get(target.id).hp=0;return {hp:0};});let executed=false;const replay=await runPveAction(make(storage),context,p,()=>{executed=true;return {hp:0};});assert.equal(executed,false);assert.equal(replay.replayed,true);assert.deepEqual(replay.result,first.result);
});
console.log(`${passed} PvE action stream checks passed; ${failed} failed`);process.exitCode=failed?1:0;
