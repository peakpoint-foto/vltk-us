import assert from 'node:assert/strict';
let passed=0,failed=0;const test=async(name,fn)=>{try{await fn();passed++;console.log('PASS '+name);}catch(e){failed++;console.log('FAIL '+name+': '+e.message);}};
const api=()=>import('../src/pve-native-damage.js');
await test('native bounded RNG preserves uint32 seed update and zero-bound no advance',async()=>{
 const {nativeRandomStep}=await api();assert.deepEqual(nativeRandomStep(0,100),{seed:29573,roll:73});assert.deepEqual(nativeRandomStep(1,100),{seed:33450,roll:50});assert.deepEqual(nativeRandomStep(4294967295,100),{seed:25696,roll:96});assert.deepEqual(nativeRandomStep(4294967295,0),{seed:4294967295,roll:0});
 for(const bad of [-1,4294967296,1.5,'0',null,undefined]){assert.throws(()=>nativeRandomStep(bad,100));assert.throws(()=>nativeRandomStep(0,bad));}
});
await test('raw range is upper-exclusive in either order; equal bounds consume no draw',async()=>{
 const {nativeRollDamage}=await api();let calls=0;const draw=n=>{calls++;assert.equal(n,10);return 9;};assert.equal(nativeRollDamage(10,20,draw),19);assert.equal(nativeRollDamage(20,10,draw),19);assert.equal(nativeRollDamage(15,15,()=>{throw Error('unexpected draw');}),15);assert.equal(calls,2);
});
await test('native range gates before RNG and rejects nonpositive rolled damage',async()=>{
 const {nativeRollDamage}=await api();let calls=0;assert.equal(nativeRollDamage(-5,5,()=>{calls++;return 0;}),0);assert.equal(nativeRollDamage(2147483647,1,()=>{calls++;return 0;}),0);assert.equal(calls,0);assert.equal(nativeRollDamage(-5,10,()=>0),0);assert.equal(nativeRollDamage(-5,10,()=>6),1);
});
await test('signed range difference and unsigned RNG bound retain the INT_MIN edge',async()=>{
 const {nativeRollDamage}=await api();let seen;assert.equal(nativeRollDamage(-1,2147483647,n=>{seen=n;return 0;}),2147483647);assert.equal(seen,2147483648);assert.equal(nativeRollDamage(-1,2147483647,()=>1),0);assert.equal(nativeRollDamage(2147483647,-1,()=>2),1);
});
await test('static shield covers below threshold and breaks at equality before later effects',async()=>{
 const {nativeStaticShield}=await api();assert.deepEqual(nativeStaticShield(10,20),{damage:0,shield:10,covered:true,broken:false});assert.deepEqual(nativeStaticShield(20,20),{damage:0,shield:0,covered:false,broken:true});assert.deepEqual(nativeStaticShield(25,20),{damage:5,shield:0,covered:false,broken:true});assert.deepEqual(nativeStaticShield(25,-1),{damage:25,shield:-1,covered:false,broken:false});
});
await test('dynamic shield allocates by floored average and only then floors remaining damage to1',async()=>{
 const {nativeDynamicShield}=await api();assert.deepEqual(nativeDynamicShield(100,100,201,60,300),{damage:70,allocation:30});assert.deepEqual(nativeDynamicShield(2,100,200,100,100),{damage:1,allocation:150});assert.deepEqual(nativeDynamicShield(0,100,200,100,100),{damage:1,allocation:150});assert.deepEqual(nativeDynamicShield(0,100,200,0,100),{damage:0,allocation:0});assert.deepEqual(nativeDynamicShield(100,100,200,100,null),{damage:100,allocation:0});
 assert.deepEqual(nativeDynamicShield(100,100,200,2147483647,100),{damage:101,allocation:-1});assert.deepEqual(nativeDynamicShield(2147483647,100,200,2147483647,100),{damage:1,allocation:-1});
});
await test('resistance preserves the native20million branch and negative results',async()=>{
 const {nativeResistedDamage}=await api();assert.equal(nativeResistedDamage(20000000,0),20000000);assert.equal(nativeResistedDamage(20000001,0),20000000);assert.equal(nativeResistedDamage(20000099,95),1000000);assert.equal(nativeResistedDamage(100,150),-50);assert.equal(nativeResistedDamage(-100,50),-50);assert.equal(nativeResistedDamage(100,-100),200);
 assert.equal(nativeResistedDamage(20000000,-100),-2949672);assert.equal(nativeResistedDamage(20000001,-100),40000000);
});
await test('invalid stage inputs and invalid server RNG fail without a fabricated damage',async()=>{
 const {nativeRollDamage,nativeStaticShield,nativeDynamicShield,nativeResistedDamage}=await api();for(const bad of [undefined,null,'1',1.5,NaN,Infinity,2147483648,-2147483649]){assert.throws(()=>nativeRollDamage(bad,100,()=>0));assert.throws(()=>nativeStaticShield(100,bad));assert.throws(()=>nativeResistedDamage(100,bad));}
 for(const roll of [-1,10,0.5,'0',undefined])assert.throws(()=>nativeRollDamage(10,20,()=>roll));assert.throws(()=>nativeRollDamage(10,20));assert.throws(()=>nativeStaticShield(-1,10));assert.throws(()=>nativeDynamicShield(1,-10,10,10,100));assert.throws(()=>nativeDynamicShield(1,10,20,10,'100'));
});
console.log(`${passed} native damage stage checks passed; ${failed} failed`);process.exitCode=failed?1:0;
