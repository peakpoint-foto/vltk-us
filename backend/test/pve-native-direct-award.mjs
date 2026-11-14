import assert from 'node:assert/strict';
import fs from 'node:fs';
const TABLE=JSON.parse(fs.readFileSync(new URL('../src/data/native-level-up.json',import.meta.url),'utf8'));
const api=()=>import('../src/pve-native-direct-award.js');
const state=()=>({id:7,npcIndex:19,level:30,experience:990n,nextLevelExp:1000n,attributePoints:10,skillPoints:3,rebirth:0,series:0,sex:0,baseLife:100,baseMana:50,baseStamina:200,lifeMax:[110,120],manaMax:[60,70],staminaMax:210,staminaSitAdd:2,staminaSitRate:10,resistance:[1,2,3,4,5],resistanceBaseline:[6,7,8,9,10],resistanceMax:[75,75,75,75,75],currentResistanceMax:[70,70,70,70,70],rebirthResistanceFloor:0,camp:2,life:1,mana:1,stamina:1,teamEnabled:0,tongEnabled:0,gold:123,bag:[{u:1,k:'fixture',n:1}]});
const KINDS=['experienceSync','updateCurrentData','setPhysicalDamage','syncLevel','teamLevel','tongLevel','levelScript','passiveTransLife'];
const handlers=(callback=()=>{})=>Object.fromEntries(KINDS.map(kind=>[kind,async event=>{await callback(event);} ]));
let passed=0,failed=0;
const test=async(name,fn)=>{try{await fn();passed++;console.log('PASS '+name);}catch(error){failed++;console.log('FAIL '+name+': '+error.message);}};
await test('threshold award and level changes share one draft and discard overflow once',async()=>{
 const {evaluateNativeDirectAward:evaluate}=await api(),s=state(),before=structuredClone(s),seen=[];
 const got=await evaluate(s,999999n,TABLE,handlers(event=>{seen.push(event);assert.equal(event.state.level,31);assert.equal(event.state.experience,0n);assert.equal(event.state.attributePoints,15);assert.equal(event.state.skillPoints,4);}));
 assert.deepEqual(seen.map(e=>e.kind),['updateCurrentData','setPhysicalDamage','syncLevel','levelScript']);assert.ok(seen.every(e=>e.state===seen[0].state));assert.equal(got.state.level,31);assert.equal(got.state.experience,0n);assert.equal(got.state.nextLevelExp,BigInt(TABLE.levels[30].base));assert.equal(got.levelUp,true);assert.equal(got.synced,false);assert.equal(got.ignored,false);assert.deepEqual(s,before);assert.equal(got.state.gold,123);assert.deepEqual(got.state.bag,before.bag);
});
await test('nonlevel exact64 sync retains low and high words without Number conversion',async()=>{
 const {evaluateNativeDirectAward:evaluate}=await api(),s=state();s.experience=9007199254740993n;s.nextLevelExp=9007199254741993n;let event;
 const got=await evaluate(s,7n,TABLE,{experienceSync:e=>{event=e;}});assert.equal(event.experience,9007199254741000n);assert.equal(event.opcode,198);assert.equal(event.length,9);assert.equal(got.state.experience,event.experience);assert.equal(got.levelUp,false);assert.equal(got.synced,true);
});
await test('zero and negative delta retain native sync and asymmetric debt floor',async()=>{
 const {evaluateNativeDirectAward:evaluate}=await api();for(const [old,delta,want] of [[90n,0n,90n],[90n,-5000n,-1000n],[-900n,-5000n,-1000n],[-900n,950n,50n]]){const s=state();s.experience=old;const got=await evaluate(s,delta,TABLE,handlers());assert.equal(got.state.experience,want);assert.equal(got.synced,true);assert.equal(got.levelUp,false);}
});
await test('capped positive award is ignored without sync but zero can still call LevelUp',async()=>{
 const {evaluateNativeDirectAward:evaluate}=await api(),s=state();s.level=200;s.experience=1000n;let got=await evaluate(s,1n,TABLE,{});assert.deepEqual(got.state,s);assert.equal(got.ignored,true);assert.equal(got.synced,false);s.experience=0n;s.nextLevelExp=0n;got=await evaluate(s,0n,TABLE,{});assert.equal(got.levelUp,true);assert.equal(got.state.level,200);assert.equal(got.state.experience,0n);
});
await test('live callbacks rebuild resource maxima and reread team tong script level',async()=>{
 const {evaluateNativeDirectAward:evaluate}=await api(),events=[];const got=await evaluate(state(),10n,TABLE,handlers(e=>{events.push(e.kind);if(e.kind==='updateCurrentData'){e.state.lifeMax=[500,600];e.state.manaMax=[400,300];e.state.staminaMax=777;e.state.camp=9;}if(e.kind==='syncLevel'){assert.equal(e.state.life,600);assert.equal(e.state.mana,400);assert.equal(e.state.stamina,777);assert.equal(e.state.camp,2);e.state.teamEnabled=1;e.state.level=40;}if(e.kind==='teamLevel'){assert.equal(e.level,40);e.state.tongEnabled=1;e.state.level=41;}if(e.kind==='tongLevel'){assert.equal(e.level,41);e.state.level=42;}if(e.kind==='levelScript'){assert.equal(e.level,42);e.state.rebirth=1;}}));assert.equal(got.state.level,42);assert.equal(events.at(-1),'passiveTransLife');
});
await test('failure at all7positive callback boundaries preserves caller assets and EXP',async()=>{
 const {evaluateNativeDirectAward:evaluate}=await api(),s=state();s.rebirth=1;s.teamEnabled=1;s.tongEnabled=1;const before=structuredClone(s);let count=0;await evaluate(s,10n,TABLE,handlers(()=>{count++;}));assert.equal(count,7);for(let fail=0;fail<count;fail++){let index=0;await assert.rejects(evaluate(s,10n,TABLE,handlers(e=>{if(index++===fail){e.state.gold=0;e.state.bag=[];throw Error('injected failure');}})),/injected failure/);assert.deepEqual(s,before);}
});
await test('encountered handlers are required and registry is fixed before first await',async()=>{
 const {evaluateNativeDirectAward:evaluate}=await api(),s=state(),before=structuredClone(s);await assert.rejects(evaluate(s,10n,TABLE,{}),/handler/i);assert.deepEqual(s,before);const h=handlers();h.updateCurrentData=()=>{h.levelScript=()=>{throw Error('registry changed');};};await evaluate(s,10n,TABLE,h);const bad={};Object.defineProperty(bad,'experienceSync',{get(){throw Error('getter ran');},enumerable:true});await assert.rejects(evaluate(s,0n,TABLE,bad),/own|handler/i);
});
await test('manual flow requires scoped explicit ACK for each operation',async()=>{
 const {nativeDirectAwardFlow:flow}=await api();for(const bad of [undefined,{handled:true,operationId:'other'}]){const f=flow(state(),0n,TABLE);f.next();assert.throws(()=>f.next(bad),/ACK/i);}const f=flow(state(),0n,TABLE),g=flow(state(),0n,TABLE),a=f.next().value,b=g.next().value;assert.notEqual(a.operationId,b.operationId);assert.throws(()=>f.next({handled:true,operationId:b.operationId}),/ACK/i);g.return();
});
await test('operation state and source arguments cannot be replaced or rewritten',async()=>{
 const {evaluateNativeDirectAward:evaluate}=await api();for(const mutate of [e=>{e.state={...e.state};},e=>{e.experience=0n;},e=>{e.opcode=0;}])await assert.rejects(evaluate(state(),0n,TABLE,handlers(e=>{mutate(e);})),/operation|owned|draft/i);
});
await test('actor identity and native scalar types remain valid after final callback and clone',async()=>{
 const {evaluateNativeDirectAward:evaluate}=await api();for(const change of [s=>{s.id++;},s=>{s.npcIndex++;},s=>{s.experience=1;},s=>{s.level=.5;},s=>{s.baseLife=.5;},s=>{s.rebirth=256;},s=>{Object.defineProperty(s,'extra',{get(){s.id++;return 0;},enumerable:true});},s=>{let scans=0;s.extra=new Proxy({},{getPrototypeOf(){if(++scans===2){s.extra={};s.id++;}return Object.prototype;}});}]){const s=state(),before=structuredClone(s);await assert.rejects(evaluate(s,0n,TABLE,handlers(e=>{change(e.state);})));assert.deepEqual(s,before);}
});
await test('operation budget aborts draft and final result detaches callback references',async()=>{
 const {evaluateNativeDirectAward:evaluate}=await api(),s=state(),before=structuredClone(s);await assert.rejects(evaluate(s,10n,TABLE,handlers(),{maxOperations:1}),/budget/i);assert.deepEqual(s,before);let retained;const got=await evaluate(s,0n,TABLE,handlers(e=>{retained=e.state;}));retained.gold=0;assert.equal(got.state.gold,123);assert.notEqual(got.state,retained);
});
await test('Steps mutate the exact owned draft while legacy LevelUp Flow still clones',async()=>{
 const {nativeDirectAwardSteps:steps}=await api(),s=state(),g=steps(s,10n,TABLE);let n;do{n=g.next();if(!n.done)assert.equal(n.value.state,s);}while(!n.done);assert.equal(n.value.state,s);assert.equal(s.level,31);assert.equal(s.experience,0n);const {nativeLevelUpFlow:legacy}=await import('../src/pve-native-level-up.js'),original=state(),f=legacy(original,1,TABLE);do{n=f.next();}while(!n.done);assert.equal(original.level,30);assert.equal(n.value.level,31);assert.notEqual(n.value,original);
});
await test('staged script asset changes and earlier resource changes survive together',async()=>{
 const {evaluateNativeDirectAward:evaluate}=await api(),s=state(),before=structuredClone(s);const got=await evaluate(s,10n,TABLE,handlers(e=>{if(e.kind==='updateCurrentData'){e.state.lifeMax=[500,600];e.state.gold+=7;}if(e.kind==='levelScript'){assert.equal(e.state.gold,130);assert.equal(e.state.life,600);e.state.bag.push({u:2,k:'script-fixture',n:1});e.state.skillPoints+=2;}}));assert.equal(got.state.level,31);assert.equal(got.state.experience,0n);assert.equal(got.state.gold,130);assert.equal(got.state.life,600);assert.equal(got.state.skillPoints,6);assert.deepEqual(got.state.bag,[...before.bag,{u:2,k:'script-fixture',n:1}]);assert.deepEqual(s,before);
});
console.log(`${passed} native direct award checks passed; ${failed} failed`);if(failed)process.exitCode=1;
