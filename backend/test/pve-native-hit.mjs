import assert from 'node:assert/strict';
let passed=0,failed=0;
const test=async(name,fn)=>{try{await fn();passed++;console.log('PASS '+name);}catch(e){failed++;console.log('FAIL '+name+': '+e.message);}};
const api=()=>import('../src/pve-native-hit.js');
await test('native zero denominator, negative AR/defense and integer thresholds',async()=>{
  const {nativeHitPercent}=await api();for(const [ar,df,ignore,want] of [[0,0,0,50],[-1,0,0,0],[0,-1,0,95],[0,100,0,5],[100,0,0,95],[100,100,0,50],[100,200,0,33],[100,101,50,66],[100,200,100,95],[100,200,150,50]])assert.equal(nativeHitPercent(ar,df,ignore),want);
});
await test('all100 rolls implement strict percent comparison; negative AR consumes no RNG',async()=>{
  const {nativeCheckHit}=await api();let calls=0;for(const [ar,df,want] of [[0,0,50],[0,100,5],[100,0,95],[100,200,33]]){let hits=0;for(let roll=0;roll<100;roll++){const out=nativeCheckHit(ar,df,0,()=>roll);hits+=Number(out.hit);assert.equal(out.roll,roll);assert.equal(out.percent,want);}assert.equal(hits,want);}
  assert.deepEqual(nativeCheckHit(-1,0,0,()=>{calls++;return 0;}),{hit:false,percent:0,roll:null});assert.equal(calls,0);
});
await test('x86 signed32 arithmetic is retained rather than floating ratio or saturation',async()=>{
  const {nativeHitPercent}=await api();
  // imul wraps before signed division; do not silently replace with JS doubles.
  assert.equal(nativeHitPercent(21474837,1,0),5);
  assert.equal(nativeHitPercent(2147483647,2147483647,0),50);
  assert.equal(nativeHitPercent(1,2147483647,0),95);
});
await test('non-int32 inputs and invalid RNG values fail without fabricated hit outcome',async()=>{
  const {nativeHitPercent,nativeCheckHit}=await api();for(const bad of [NaN,Infinity,1.5,'1',null,2147483648,-2147483649])for(const at of [0,1,2]){const args=[100,100,0];args[at]=bad;assert.throws(()=>nativeHitPercent(...args));}
  for(const roll of [-1,100,1.5,NaN,'0',undefined])assert.throws(()=>nativeCheckHit(100,100,0,()=>roll));
});
console.log(`${passed} native hit checks passed; ${failed} failed`);process.exitCode=failed?1:0;
