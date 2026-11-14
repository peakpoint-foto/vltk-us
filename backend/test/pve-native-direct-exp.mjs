import assert from 'node:assert/strict';
let passed=0,failed=0;const test=async(name,fn)=>{try{await fn();passed++;console.log('PASS '+name);}catch(e){failed++;console.log('FAIL '+name+': '+e.message);}};
const api=()=>import('../src/pve-native-direct-exp.js');
const state=(exp=100n,next=1000n,level=30)=>({experience:exp,nextLevelExp:next,level});
const result=(experience,levelUp=false,sync=true,ignored=false)=>({experience,levelUp,sync,ignored});
await test('ordinary signed64 addition preserves input and requests native EXP sync',async()=>{
 const {nativeDirectExpTransition:step}=await api(),s=Object.freeze(state());assert.deepEqual(step(s,50n),result(150n));assert.equal(s.experience,100n);
});
await test('positive current EXP caps at next requirement while losses clamp to native debt limit',async()=>{
 const {nativeDirectExpTransition:step}=await api();assert.deepEqual(step(state(900n),500n),result(1000n,true,false));assert.deepEqual(step(state(),-5000n),result(-1000n));assert.deepEqual(step(state(-300n),-2000n),result(-1000n));
});
await test('debt repayment retains native asymmetric upper path before LevelUp callback',async()=>{
 const {nativeDirectExpTransition:step}=await api();assert.deepEqual(step(state(-300n),200n),result(-100n));assert.deepEqual(step(state(-300n),300n),result(0n));assert.deepEqual(step(state(-300n),1500n),result(1200n,true,false));
});
await test('word carries and values above safe Number range remain exact',async()=>{
 const {nativeDirectExpTransition:step}=await api();assert.deepEqual(step(state(4294967295n,4294967396n),1n),result(4294967296n));assert.deepEqual(step(state(9007199254740993n,9007199254741993n),1n),result(9007199254740994n));assert.deepEqual(step(state(-1n),1n),result(0n));assert.deepEqual(step(state(0n),-1n),result(-1n));
});
await test('level200 ignores positive rewards unless repaying negative EXP',async()=>{
 const {nativeDirectExpTransition:step}=await api();assert.deepEqual(step(state(0n,1000n,200),100n),result(0n,false,false,true));assert.deepEqual(step(state(-10n,1000n,200),5n),result(-5n));assert.deepEqual(step(state(-10n,1000n,200),20n),result(0n));assert.deepEqual(step(state(123n,1000n,200),0n),result(0n));
});
await test('zero delta still synchronizes or requests pending level-up instead of being skipped',async()=>{
 const {nativeDirectExpTransition:step}=await api();assert.deepEqual(step(state(999n),0n),result(999n));assert.deepEqual(step(state(1000n),0n),result(1000n,true,false));
});
await test('native64 extrema and signed32 delta conversion retain exact source bits',async()=>{
 const {nativeDirectExpTransition:step,nativeExpDeltaFromInt32:delta}=await api();const max=9223372036854775807n,min=-9223372036854775808n;assert.deepEqual(step(state(1n,max),max),result(max,true,false));assert.deepEqual(step(state(min),1n),result(-1000n));assert.equal(delta(-1),-1n);assert.equal(delta(-2147483648),-2147483648n);assert.equal(delta(2147483647),2147483647n);
});
await test('lossy Numbers strings out-of-range integers and malformed state cannot update EXP',async()=>{
 const {nativeDirectExpTransition:step,nativeExpDeltaFromInt32:delta}=await api();for(const bad of [null,1,'1',1.5,9223372036854775808n,-9223372036854775809n]){assert.throws(()=>step(state(),bad));assert.throws(()=>step({...state(),experience:bad},1n));assert.throws(()=>step({...state(),nextLevelExp:bad},1n));}for(const bad of [null,'1',1.5,NaN,2147483648])assert.throws(()=>delta(bad));assert.throws(()=>step({...state(),level:1.5},1n));
});
console.log(`${passed} native direct EXP checks passed; ${failed} failed`);process.exitCode=failed?1:0;
