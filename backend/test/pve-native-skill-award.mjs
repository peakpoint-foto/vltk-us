import assert from 'node:assert/strict';
let passed=0,failed=0;const test=async(name,fn)=>{try{await fn();passed++;console.log('PASS '+name);}catch(e){failed++;console.log('FAIL '+name+': '+e.message);}};
const api=()=>import('../src/pve-native-skill-award.js');
const state=()=>{const skills=Array.from({length:80},()=>({id:0,level:0,currentLevel:0,experience:0}));skills[1]={id:709,level:1,currentLevel:1,experience:90};return {npcIndex:1,maxNpc:2000,npcKind:1,npcLevel:30,owner:{id:1,skillPoints:3},skills,maximumLevels:{709:20},allSkillIncrease:2,skillId:709,dailyExp:80,lastDay:2,serverStart:1,seconds:172800,timeDelta:0,maxDailyExp:100,gold:123,bag:[{uid:'original',count:1}]};};
const definition=()=>({expSkill:1,threshold:100,style:0,requiredLevel:1,scriptId:42});
const handlers=(callback=()=>{})=>Object.fromEntries(['skillTaskSync','resolveSkill','updateSkillAddition','castPassiveSkill','removeSkillState','skillLevelScript','findPartner','skillSync','skillLevelNotice'].map(kind=>[kind,async event=>{await callback(event);if(kind==='resolveSkill')return {skillId:event.skillId,level:event.level,definition:definition()};if(kind==='findPartner')return {index:0};}]));
await test('daily cap and inner progression complete on one clone without losing either update',async()=>{
 const {evaluateNativeSkillAward:evaluate}=await api(),s=state(),before=structuredClone(s);const got=await evaluate(s,50,handlers());assert.equal(got.state.dailyExp,100);assert.equal(got.state.skills[1].level,2);assert.equal(got.state.skills[1].experience,0);assert.equal(got.accepted,true);assert.equal(got.skillChanged,true);assert.deepEqual(s,before);assert.notEqual(got.state,s);
});
await test('every async callback shares the same task skill and asset draft in native order',async()=>{
 const {evaluateNativeSkillAward:evaluate}=await api(),events=[],drafts=[];const got=await evaluate(state(),50,handlers(async event=>{await Promise.resolve();events.push(event.kind);drafts.push(event.state);assert.equal(event.state.dailyExp,100);if(event.kind==='skillTaskSync')assert.equal(event.state.skills[1].experience,90);if(event.kind==='skillLevelScript'){assert.equal(event.state.skills[1].level,2);event.state.owner.skillPoints=7;event.state.skills[1].experience=50;}if(event.kind==='skillSync'){assert.equal(event.skillPoints,7);assert.equal(event.percent,512);}}));assert.ok(drafts.every(s=>s===drafts[0]));assert.deepEqual(events,['skillTaskSync','resolveSkill','resolveSkill','resolveSkill','updateSkillAddition','skillLevelScript','resolveSkill','skillSync','skillLevelNotice']);assert.equal(got.state.owner.skillPoints,7);
});
await test('cap rejection after day reset preserves draft reset despite acceptedfalse',async()=>{
 const {evaluateNativeSkillAward:evaluate}=await api(),s=state();s.lastDay=1;s.maxDailyExp=0;const got=await evaluate(s,10,{});assert.equal(got.accepted,false);assert.equal(got.skillChanged,false);assert.equal(got.state.dailyExp,0);assert.equal(got.state.lastDay,2);assert.equal(got.state.skills[1].experience,90);
});
await test('unknown learned skill still consumes native wrapper budget without skill notification',async()=>{
 const {evaluateNativeSkillAward:evaluate}=await api(),s=state();s.skills[1].id=0;const got=await evaluate(s,20,{skillTaskSync:()=>{}});assert.equal(got.accepted,true);assert.equal(got.skillChanged,false);assert.equal(got.state.dailyExp,100);assert.equal(got.state.skills[1].level,1);
});
await test('negative skill EXP leaves daily budget intact while progressing the inner loss path',async()=>{
 const {evaluateNativeSkillAward:evaluate}=await api(),s=state();s.dailyExp=100;s.skills[1].experience=50;const got=await evaluate(s,-10,handlers());assert.equal(got.state.dailyExp,100);assert.equal(got.state.skills[1].experience,40);assert.equal(got.accepted,true);assert.equal(got.skillChanged,false);
});
await test('missing definition handler aborts budget and skill evaluation without touching caller',async()=>{
 const {evaluateNativeSkillAward:evaluate}=await api(),s=state(),before=structuredClone(s);await assert.rejects(evaluate(s,50,{skillTaskSync:()=>{}}),/handler/i);assert.deepEqual(s,before);
});
await test('missing later effect handler cannot publish a partially advanced skill',async()=>{
 const {evaluateNativeSkillAward:evaluate}=await api(),s=state(),before=structuredClone(s),h=handlers();delete h.updateSkillAddition;await assert.rejects(evaluate(s,50,h),/handler/i);assert.deepEqual(s,before);
});
await test('thrown async script rolls back draft money items counters and skill changes together',async()=>{
 const {evaluateNativeSkillAward:evaluate}=await api(),s=state(),before=structuredClone(s);await assert.rejects(evaluate(s,50,handlers(async event=>{if(event.kind==='skillLevelScript'){event.state.gold-=10;event.state.bag.push({uid:'uncommitted',count:1});await Promise.resolve();throw Error('script failure');}})),/script failure/);assert.deepEqual(s,before);
});
await test('NPC replacement in final callback invalidates every staged change',async()=>{
 const {evaluateNativeSkillAward:evaluate}=await api(),s=state(),before=structuredClone(s);await assert.rejects(evaluate(s,50,handlers(event=>{if(event.kind==='skillLevelNotice')event.state.npcIndex=2;})),/context|NPC/i);assert.deepEqual(s,before);
});
await test('manual composition cannot silently skip an operation without an explicit ACK',async()=>{
 const {nativeSkillAwardFlow:flow}=await api(),s=state(),before=structuredClone(s),f=flow(s,50);assert.equal(f.next().value.kind,'skillTaskSync');assert.throws(()=>f.next(),/ACK/i);assert.deepEqual(s,before);
});
await test('cross-flow stale and malformed ACKs cannot acknowledge another operation',async()=>{
 const {nativeSkillAwardFlow:flow}=await api();const f=flow(state(),50),g=flow(state(),50),first=f.next().value,other=g.next().value;assert.notEqual(first.operationId,other.operationId);assert.throws(()=>f.next({operationId:other.operationId,handled:true}),/ACK/i);for(const reply of [{handled:true},{operationId:other.operationId,handled:false},{operationId:other.operationId,handled:true,state:{}}]){const h=flow(state(),50),e=h.next().value;assert.throws(()=>h.next({...reply,operationId:reply.operationId??e.operationId}),/ACK/i);}const h=flow(state(),50),e=h.next().value,ack={operationId:e.operationId,handled:true};assert.equal(h.next(ack).value.kind,'resolveSkill');assert.throws(()=>h.next(ack),/ACK/i);
});
await test('bad resolver reply cannot consume the daily budget in a completed result',async()=>{
 const {evaluateNativeSkillAward:evaluate}=await api(),h=handlers(),s=state(),before=structuredClone(s);h.resolveSkill=()=>({skillId:710,level:1,definition:definition()});await assert.rejects(evaluate(s,50,h),/definition/i);assert.deepEqual(s,before);
});
await test('final result detaches all references retained by callbacks',async()=>{
 const {evaluateNativeSkillAward:evaluate}=await api();let retained;const got=await evaluate(state(),50,handlers(event=>{retained=event.state;}));retained.dailyExp=0;retained.gold=0;retained.skills[1].level=1;retained.bag.length=0;assert.equal(got.state.dailyExp,100);assert.equal(got.state.gold,123);assert.equal(got.state.skills[1].level,2);assert.equal(got.state.bag.length,1);
});
await test('operation budget inherited handlers and unknown handler names fail closed',async()=>{
 const {evaluateNativeSkillAward:evaluate}=await api(),s=state(),before=structuredClone(s);await assert.rejects(evaluate(s,50,handlers(),{maxOperations:1}),/budget/i);await assert.rejects(evaluate(s,50,Object.create(handlers())),/handler/i);await assert.rejects(evaluate(s,50,{...handlers(),skillExp:()=>{}}),/handler/i);for(const maxOperations of [0,1.5,4097,'2'])await assert.rejects(evaluate(s,50,handlers(),{maxOperations}),/budget/i);assert.deepEqual(s,before);
});
await test('mutation steps retain identity while original clone APIs remain isolated',async()=>{
 const {nativeSkill120ExpSteps:task}=await import('../src/pve-native-secondary-exp.js');const {nativeSkillExpSteps:inner}=await import('../src/pve-native-skill-exp.js');assert.equal(typeof task,'function');assert.equal(typeof inner,'function');const s=state(),f=task(s,20);assert.equal(f.next().value.state,s);assert.equal(s.dailyExp,100);f.return();
});
await test('zero delta retains native no-operation guard without requiring handlers',async()=>{
 const {evaluateNativeSkillAward:evaluate}=await api();const got=await evaluate({},0,{});assert.deepEqual(got,{state:{},accepted:false,skillChanged:false});
});
console.log(`${passed} native skill award composition checks passed; ${failed} failed`);process.exitCode=failed?1:0;
