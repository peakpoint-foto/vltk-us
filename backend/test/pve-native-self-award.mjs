import assert from 'node:assert/strict';
import {state,TABLE,handlers} from './pve-self-award-fixture.mjs';
const api=()=>import('../src/pve-native-self-award.js');let passed=0,failed=0;
const test=async(name,fn)=>{try{await fn();passed++;console.log('PASS '+name);}catch(error){failed++;console.log('FAIL '+name+': '+error.message);}};
await test('full native skill player and partner progression preserve one cyclic owned graph',async()=>{
 const {evaluateNativeSelfAward:evaluate}=await api(),s=state(),before=structuredClone(s),events=[];const got=await evaluate(s,20,30,TABLE,handlers(e=>{events.push(e);}));
 assert.equal(got.state.skills[1].level,2);assert.equal(got.state.dailyExp,20);assert.equal(got.state.level,31);assert.equal(got.state.experience,0n);assert.equal(got.state.skillPoints,4);assert.equal(got.state.partnerPool[0].npc.level,31);assert.equal(got.state.partnerPool[0].currentExp,0);assert.equal(got.state.owner,got.state);assert.equal(got.state.partnerPool[0].owner,got.state);assert.equal(got.state.partnerController.entries[0],got.state.partnerPool[0]);assert.ok(events.every(e=>e.root===events[0].root));assert.ok(events.findIndex(e=>e.kind==='skillLevelNotice')<events.findIndex(e=>e.kind==='updateCurrentData'));assert.ok(events.findIndex(e=>e.kind==='levelScript')<events.findIndex(e=>e.kind==='partnerLevelScript'));assert.equal(got.playerExp,20);assert.equal(got.partnerExp,20);assert.deepEqual(s,before);
});
await test('native entry gates suppress all reward mutations and operations',async()=>{
 const {evaluateNativeSelfAward:evaluate}=await api();for(const change of [s=>{s.action=10;},s=>{s.action=21;},s=>{s.fightMode=0;},()=>{}]){const s=state();change(s);const before=structuredClone(s),got=await evaluate(s,s.action===0&&s.fightMode===1?0:20,30,TABLE,{});assert.equal(got.accepted,false);assert.deepEqual(got.state,before);}
});
await test('partner EXP uses raw incoming and owner level fallback rather than player adjusted amount',async()=>{
 const {evaluateNativeSelfAward:evaluate}=await api(),s=state();s.level=100;s.partnerPool[0].npc.level=100;s.partnerPool[0].currentExp=0;s.partnerPool[0].nextLevelExp=194495000;s.experience=0n;s.nextLevelExp=1000000n;const got=await evaluate(s,1000,89,TABLE,handlers());assert.equal(got.playerExp,1);assert.equal(got.partnerExp,873);assert.equal(got.state.partnerPool[0].currentExp,0); // Prepared873 is rejected by native partner level100 cap.
 const t=state();t.partnerPool[0].owner=null;t.partnerPool[0].npc.level=60;t.experience=0n;t.nextLevelExp=1000000n;const fallback=await evaluate(t,1000,60,TABLE,handlers());assert.equal(fallback.partnerExp,1000);
});
await test('skill callbacks change live level modifiers and partner selection before preparation',async()=>{
 const {evaluateNativeSelfAward:evaluate}=await api(),s=state();s.experience=0n;s.nextLevelExp=1000000n;const got=await evaluate(s,20,30,TABLE,handlers(e=>{if(e.kind==='skillLevelScript'){e.root.percent=100;e.root.partnerController.callOut=0;e.root.level=31;e.root.gold+=7;}}));assert.equal(got.playerExp,40);assert.equal(got.partnerExp,0);assert.equal(got.state.experience,40n);assert.equal(got.state.partnerPool[0].currentExp,90);assert.equal(got.state.gold,130);
});
await test('skill passive level check reads shared player level rather than stale npcLevel mirror',async()=>{
 const {evaluateNativeSelfAward:evaluate}=await api(),s=state();s.npcLevel=0;let cast=false;await evaluate(s,20,30,TABLE,handlers(e=>{if(e.kind==='resolveSkill')return{skillId:e.skillId,level:e.level,definition:{expSkill:1,threshold:100,style:3,requiredLevel:30,scriptId:42}};if(e.kind==='castPassiveSkill')cast=true;}));assert.equal(cast,true);
});
await test('native bot branch skips enhance RNG and time classifier only affects player',async()=>{
 const {evaluateNativeSelfAward:evaluate}=await api(),s=state();s.botEnabled=1;s.botStarted=1;s.botMode=4;s.points=[0,100];s.worldFlags=0;s.timeState=2;let queries=0;const got=await evaluate(s,20,30,TABLE,handlers(e=>{if(e.kind==='resolveLimitTimeState'){queries++;return 2;}}));assert.equal(got.playerExp,0);assert.equal(got.partnerExp,2);assert.equal(got.state.rngSeed,1);assert.equal(got.state.experience,990n);assert.equal(got.state.partnerPool[0].currentExp,92);assert.equal(got.state.dailyExp,20);assert.equal(queries,1);
});
await test('native player then partner RNG draws advance owned seed exactly twice',async()=>{
 const {evaluateNativeSelfAward:evaluate}=await api(),s=state();s.points=[5,12];s.experience=0n;s.nextLevelExp=1000000n;const first=(Math.imul(1,3877)+29573)>>>0,second=(Math.imul(first,3877)+29573)>>>0;const got=await evaluate(s,1,30,TABLE,handlers());assert.equal(got.playerExp,6+first%7);assert.equal(got.partnerExp,6+second%7);assert.equal(got.state.rngSeed,second);
});
await test('time branch needs explicit typed classifier and world bit4 bypasses it',async()=>{
 const {evaluateNativeSelfAward:evaluate}=await api(),s=state();s.worldFlags=0;const h=handlers();delete h.resolveLimitTimeState;await assert.rejects(evaluate(s,20,30,TABLE,h),/handler/i);await assert.rejects(evaluate(s,20,30,TABLE,handlers(e=>e.kind==='resolveLimitTimeState'?0.5:undefined)));s.worldFlags=4;await evaluate(s,20,30,TABLE,h);
});
await test('captured partner receives final award even if direct level script changes current selection',async()=>{
 const {evaluateNativeSelfAward:evaluate}=await api(),s=state();const other=structuredClone(s.partnerPool[0]);other.id=18;other.npc.id=39;other.owner=s;s.partnerPool.push(other);s.partnerController.entries.push(other);const got=await evaluate(s,20,30,TABLE,handlers(e=>{if(e.kind==='levelScript'){e.root.partnerController.currentIndex=1;e.root.partnerController.callOut=0;}}));assert.equal(got.state.partnerPool[0].npc.level,31);assert.equal(got.state.partnerPool[1].npc.level,30);assert.equal(got.state.partnerController.currentIndex,1);
});
await test('base partner and absent NPC/current index do not receive fight EXP',async()=>{
 const {evaluateNativeSelfAward:evaluate}=await api();for(const change of [s=>{s.partnerController.currentIndex=-1;},s=>{s.partnerController.currentIndex=1;},s=>{s.partnerController.entries[0]=null;},s=>{s.partnerPool[0].className='KPartner';},s=>{s.partnerPool[0].npc=null;}]){const s=state();change(s);const got=await evaluate(s,20,30,TABLE,handlers());assert.equal(got.partnerExp,0);assert.equal(got.state.partnerPool[0].currentExp,90);}
});
await test('every callback failure discards skill RNG EXP resources and staged assets together',async()=>{
 const {evaluateNativeSelfAward:evaluate}=await api(),s=state(),before=structuredClone(s);let count=0;await evaluate(s,20,30,TABLE,handlers(()=>{count++;}));assert.equal(count,26);for(let fail=0;fail<count;fail++){let n=0;await assert.rejects(evaluate(s,20,30,TABLE,handlers(e=>{if(n++===fail){e.root.gold=0;e.root.bag=[];throw Error('injected full award failure');}})),/injected full award failure/);assert.deepEqual(s,before);}
});
await test('manual ACK missing cross-flow or changed operation cannot publish full award',async()=>{
 const {nativeSelfAwardFlow:flow}=await api();let f=flow(state(),20,30,TABLE);f.next();assert.throws(()=>f.next(),/ACK/i);f=flow(state(),20,30,TABLE);const a=f.next().value,g=flow(state(),20,30,TABLE),b=g.next().value;assert.throws(()=>f.next({operationId:b.operationId,handled:true}),/ACK/i);g.return();f=flow(state(),20,30,TABLE);const e=f.next().value;e.root=structuredClone(e.root);assert.throws(()=>f.next({operationId:e.operationId,handled:true}),/operation|owned/i);assert.notEqual(a.operationId,b.operationId);
});
await test('final identity aliases pool membership and typed fields are preserved',async()=>{
 const {evaluateNativeSelfAward:evaluate}=await api();for(const change of [s=>{s.id++;},s=>{s.owner={...s};},s=>{s.partnerPool[0].id++;},s=>{s.partnerPool[0].owner=null;},s=>{s.experience=1;},s=>{s.partnerPool[0].currentExp=.5;},s=>{s.partnerController.entries[0]={id:888};},s=>{Object.defineProperty(s,'extra',{get(){s.id++;return 0;},enumerable:true});}]){const s=state(),before=structuredClone(s);await assert.rejects(evaluate(s,20,30,TABLE,handlers(e=>{if(e.kind==='partnerInfo'&&e.subProtocol===19)change(e.root);})));assert.deepEqual(s,before);}
});
await test('fixed handlers operation budget and final detachment apply to whole graph',async()=>{
 const {evaluateNativeSelfAward:evaluate}=await api(),s=state(),before=structuredClone(s);await assert.rejects(evaluate(s,20,30,TABLE,handlers(),{maxOperations:1}),/budget/i);assert.deepEqual(s,before);const h=handlers();let retained;h.skillTaskSync=e=>{retained=e.root;h.levelScript=()=>{throw Error('changed registry');};};const got=await evaluate(s,20,30,TABLE,h);retained.gold=0;retained.partnerPool[0].currentExp=999;assert.equal(got.state.gold,123);assert.equal(got.state.partnerPool[0].currentExp,0);
});
await test('last partner callback cannot publish malformed earlier skill or task native words',async()=>{
 const {evaluateNativeSelfAward:evaluate}=await api();for(const change of [s=>{s.dailyExp=.5;},s=>{s.skills[1].experience=NaN;},s=>{s.lastDay=-1;},s=>{s.maximumLevels[709]=-1;},s=>{s.allSkillIncrease=.5;},s=>{s.skills.pop();}]){const s=state(),before=structuredClone(s);await assert.rejects(evaluate(s,20,30,TABLE,handlers(e=>{if(e.kind==='partnerInfo'&&e.subProtocol===19)change(e.root);})));assert.deepEqual(s,before);}
});
await test('one native player or NPC index cannot refer to conflicting snapshot objects',async()=>{
 const {evaluateNativeSelfAward:evaluate}=await api();for(const change of [s=>{s.partnerPool[0].owner={id:s.id,level:1};},s=>{s.partnerPool[0].owner={id:8,level:1};s.partnerPool.push({id:18,className:'KPartner',owner:{id:8,level:2}});},s=>{s.partnerPool[0].npc.id=s.npcIndex;},s=>{const p=structuredClone(s.partnerPool[0]);p.id=18;p.owner=s;s.partnerPool.push(p);}]){const s=state();change(s);await assert.rejects(evaluate(s,20,30,TABLE,handlers()));}
});
await test('partner vector slots cannot become sparse after final callback',async()=>{
 const {evaluateNativeSelfAward:evaluate}=await api(),s=state();await assert.rejects(evaluate(s,20,30,TABLE,handlers(e=>{if(e.kind==='partnerInfo'&&e.subProtocol===19)delete e.root.partnerController.entries[0];})));assert.equal(s.partnerController.entries[0],s.partnerPool[0]);
});
console.log(`${passed} native self award checks passed; ${failed} failed`);if(failed)process.exitCode=1;
