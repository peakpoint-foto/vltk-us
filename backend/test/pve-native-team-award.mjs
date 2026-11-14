import assert from 'node:assert/strict';
import {state,player,TABLE,handlers} from './pve-team-award-fixture.mjs';
const api=()=>import('../src/pve-native-team-award.js');let passed=0,failed=0;
const test=async(name,fn)=>{try{await fn();passed++;console.log('PASS '+name);}catch(error){failed++;console.log('FAIL '+name+': '+error.message);}};
await test('captain self then live leadership then member self complete on one scene',async()=>{
 const {evaluateNativeTeamAward:evaluate}=await api(),s=state(),before=structuredClone(s),events=[];const got=await evaluate(s,1,1000,30,2,TABLE,handlers(e=>{events.push(e);}));assert.deepEqual(got.dispatches.map(e=>[e.kind,e.player,e.experience]),[['selfExp',1,600],['leadExp',1,157],['selfExp',2,1020]]);
 assert.equal(got.state.players[0].level,31);assert.equal(got.state.players[1].level,31);assert.equal(got.state.players[0].leadership.level,2);assert.equal(got.state.players[0].leadership.experience,247);assert.equal(got.state.players[0].dailyExp,600);assert.equal(got.state.players[1].dailyExp,1020);assert.ok(got.state.players.every(p=>p.skills[1].level===2&&p.partnerPool[0].npc.level===31));assert.ok(events.every(e=>e.scene===events[0].scene));assert.ok(events.some(e=>e.kind==='teamLevel'));assert.deepEqual(s,before);
 for(const p of got.state.players){assert.equal(p.owner,p);assert.equal(p.partnerPool[0].owner,p);assert.equal(p.partnerController.entries[0],p.partnerPool[0]);assert.ok(!Object.hasOwn(p,'rngSeed'));assert.ok(!Object.hasOwn(p,'teamEnabled'));}
});
await test('all recipients and script RNG use one global seed in native sequence',async()=>{
 const {evaluateNativeTeamAward:evaluate}=await api(),s=state();for(const p of s.players)p.points=[0,100];let seed=1;for(let i=0;i<5;i++)seed=(Math.imul(seed,3877)+29573)>>>0;const got=await evaluate(s,1,1000,30,2,TABLE,handlers(e=>{if(e.kind==='leadSync')e.scene.rngSeed=(Math.imul(e.scene.rngSeed,3877)+29573)>>>0;}));assert.equal(got.state.rngSeed,seed);assert.equal(s.rngSeed,1);
});
await test('level up reads canonical live teamFlag from same field as AddExp',async()=>{
 const {evaluateNativeTeamAward:evaluate}=await api(),s=state(),notices=[];const got=await evaluate(s,1,1000,30,2,TABLE,handlers(e=>{if(e.kind==='syncLevel'&&e.player===1)e.root.teamFlag=0;if(e.kind==='teamLevel')notices.push(e.player);}));assert.deepEqual(notices,[2]);assert.equal(got.state.players[0].teamFlag,0);
});
await test('leadership gate reads current actor action after captain script',async()=>{
 const {evaluateNativeTeamAward:evaluate}=await api(),s=state();const got=await evaluate(s,1,1000,30,2,TABLE,handlers(e=>{if(e.kind==='levelScript'&&e.player===1)e.root.action=10;}));assert.equal(got.state.players[0].leadership.experience,90);assert.equal(got.state.players[1].level,31);assert.equal(got.dispatches[1].experience,157);
});
await test('captain and member changes reread live roles without deduplicating native repeated calls',async()=>{
 const {evaluateNativeTeamAward:evaluate}=await api(),s=state();s.players.push(player(3));const got=await evaluate(s,1,1000,30,2,TABLE,handlers(e=>{if(e.kind==='levelScript'&&e.player===1)e.scene.teams[0].captain=3;if(e.kind==='leadSync')e.scene.teams[0].members[0]=1;}));assert.deepEqual(got.dispatches.map(e=>[e.kind,e.player,e.experience]),[['selfExp',1,600],['leadExp',3,157],['selfExp',1,600]]);assert.equal(got.state.players[0].dailyExp,1200);assert.equal(got.state.players[1].level,30);assert.equal(got.state.players[2].leadership.experience,247);
});
await test('native negative solo zero and single eligible paths retain original receiver',async()=>{
 const {evaluateNativeTeamAward:evaluate}=await api();let s=state(),before=structuredClone(s),got=await evaluate(s,1,-1,30,2,TABLE,{});assert.deepEqual(got.state,before);assert.deepEqual(got.dispatches,[]);s=state();s.players[0].teamFlag=0;got=await evaluate(s,1,0,30,2,TABLE,{});assert.equal(got.dispatches.length,1);assert.equal(got.dispatches[0].experience,0);assert.equal(got.state.players[0].experience,990n);s=state();s.players[0].mapX=100;got=await evaluate(s,2,20,30,1,TABLE,handlers());assert.deepEqual(got.dispatches.map(e=>[e.kind,e.player,e.experience]),[['selfExp',2,20]]);
});
await test('failure at every positive scene callback preserves all players and global assets',async()=>{
 const {evaluateNativeTeamAward:evaluate}=await api(),s=state();for(const p of s.players)p.points=[0,100];const before=structuredClone(s);let count=0;await evaluate(s,1,1000,30,2,TABLE,handlers(()=>{count++;}));assert.equal(count,55);for(let fail=0;fail<count;fail++){let n=0;await assert.rejects(evaluate(s,1,1000,30,2,TABLE,handlers(e=>{if(n++===fail){e.scene.players[0].gold=0;e.scene.players[1].bag=[];e.scene.rngSeed=0;throw Error('injected scene failure');}})),/injected scene failure/);assert.deepEqual(s,before);}
});
await test('late member callback cannot corrupt earlier actor words or leadership',async()=>{
 const {evaluateNativeTeamAward:evaluate}=await api();for(const change of [s=>{s.players[0].leadership.experience=.5;},s=>{s.players[0].skills[1].experience=NaN;},s=>{s.players[0].id=3;},s=>{s.teams[0].captain=999;},s=>{delete s.teams[0].members[0];},s=>{s.rngSeed=-1;}]){const s=state(),before=structuredClone(s);await assert.rejects(evaluate(s,1,1000,30,2,TABLE,handlers(e=>{if(e.kind==='partnerInfo'&&e.subProtocol===19&&e.player===2)change(e.scene);})));assert.deepEqual(s,before);}
});
await test('foreign owner and NPC identities must use canonical scene objects',async()=>{
 const {evaluateNativeTeamAward:evaluate}=await api();for(const change of [s=>{s.players[0].partnerPool[0].owner={id:2,level:30};},s=>{s.players[1].npcIndex=s.players[0].npcIndex;},s=>{s.players[1].partnerPool[0].id=s.players[0].partnerPool[0].id;},s=>{s.players[1].partnerPool[0].npc.id=s.players[0].partnerPool[0].npc.id;}]){const s=state();change(s);await assert.rejects(evaluate(s,1,1000,30,2,TABLE,handlers()));}const s=state();s.players[0].partnerPool[0].owner=s.players[1];const got=await evaluate(s,1,20,30,2,TABLE,handlers());assert.equal(got.state.players[0].partnerPool[0].owner,got.state.players[1]);
});
await test('missing handlers registry edits budget and detached references cannot publish partial world',async()=>{
 const {evaluateNativeTeamAward:evaluate}=await api(),s=state(),before=structuredClone(s);await assert.rejects(evaluate(s,1,1000,30,2,TABLE,{}),/handler/i);await assert.rejects(evaluate(s,1,1000,30,2,TABLE,handlers(),{maxOperations:1}),/budget/i);assert.deepEqual(s,before);let retained;const h=handlers(e=>{retained=e.scene;});h.skillTaskSync=e=>{retained=e.scene;h.levelScript=()=>{throw Error('registry replaced');};};const got=await evaluate(s,1,1000,30,2,TABLE,h);retained.players[0].gold=0;retained.rngSeed=0;assert.equal(got.state.players[0].gold,123);assert.equal(got.state.rngSeed,1);
});
await test('manual scene ACK requires same scoped operation and immutable scene root args',async()=>{
 const {nativeTeamAwardFlow:flow}=await api();let f=flow(state(),1,1000,30,2,TABLE);f.next();assert.throws(()=>f.next(),/ACK/i);f=flow(state(),1,1000,30,2,TABLE);const a=f.next().value,g=flow(state(),1,1000,30,2,TABLE),b=g.next().value;assert.throws(()=>f.next({operationId:b.operationId,handled:true}),/ACK/i);g.return();f=flow(state(),1,1000,30,2,TABLE);const e=f.next().value;e.scene=structuredClone(e.scene);assert.throws(()=>f.next({operationId:e.operationId,handled:true}),/operation|owned/i);assert.notEqual(a.operationId,b.operationId);
});
await test('mutable inline actor storage cannot alias another actor or another slot',async()=>{
 const {evaluateNativeTeamAward:evaluate}=await api();for(const change of [s=>{s.players[1].leadership=s.players[0].leadership;},s=>{s.players[1].skills=s.players[0].skills;},s=>{s.players[1].skills[1]=s.players[0].skills[1];},s=>{s.players[1].lifeMax=s.players[0].lifeMax;},s=>{s.players[1].points=s.players[0].points;},s=>{s.players[1].bag=s.players[0].bag;},s=>{s.players[1].bag[0]=s.players[0].bag[0];},s=>{s.players[1].partnerPool[0].attrs=s.players[0].partnerPool[0].attrs;},s=>{s.players[1].partnerPool[0].npc.physicalDamage=s.players[0].partnerPool[0].npc.physicalDamage;},s=>{s.players[0].skills[2]=s.players[0].skills[1];}]){const s=state();change(s);await assert.rejects(evaluate(s,1,1000,30,2,TABLE,handlers()));}
 for(const key of ['leadership','skills','lifeMax','bag']){const s=state(),before=structuredClone(s);await assert.rejects(evaluate(s,1,1000,30,2,TABLE,handlers(e=>{if(e.kind==='partnerInfo'&&e.subProtocol===19&&e.player===2)e.scene.players[1][key]=e.scene.players[0][key];})));assert.deepEqual(s,before);}
});
console.log(`${passed} native team award checks passed; ${failed} failed`);if(failed)process.exitCode=1;
