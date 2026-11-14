import assert from 'node:assert/strict';
let passed=0,failed=0;
const test=async(name,fn)=>{try{await fn();passed++;console.log('PASS '+name);}catch(e){failed++;console.log('FAIL '+name+': '+e.message);}};
const api=()=>import('../src/pve-native-resistance.js');
const facts=()=>({target:{current:[50,60,70,80,90],minimum:[0,0,68,0,0],maximum:[100,100,50,100,100],returned:123},anti:{current:[1,2,3,4,5],maximum:[0,0,10,0,0]}});
await test('native compression preserves truncation cap semantics and negative resistance',async()=>{
  const {nativeCurResistance}=await api();
  for(const [current,max,want]of [[60,75,60],[75,75,75],[100,75,76],[474,75,94],[475,75,95],[500,75,96],[200,100,99],[-100,-120,-110],[1000,95,95]])assert.equal(nativeCurResistance(current,max),want);
});
await test('native five-type dispatch applies penetration floor and cap in native enum order',async()=>{
  const {nativeDamageResistance}=await api(),{target,anti}=facts();
  for(const [type,want]of [49,58,43,76,85].entries())assert.equal(nativeDamageResistance(type,target,anti),want);
  target.current[0]=500;target.maximum[0]=75;target.minimum[0]=0;anti.current[0]=0;assert.equal(nativeDamageResistance(0,target,anti),95);
  target.current[0]=-100;target.minimum[0]=-200;target.maximum[0]=75;assert.equal(nativeDamageResistance(0,target,anti),-100);
});
await test('magic ignores resistances while returned damage retains negative values and upper95 cap',async()=>{
  const {nativeDamageResistance}=await api();assert.equal(nativeDamageResistance(5),0);assert.equal(nativeDamageResistance(6,{returned:123}),95);assert.equal(nativeDamageResistance(6,{returned:-20}),-20);
});
await test('signed32 overflow is modeled before division and final addition',async()=>{
  const {nativeCurResistance,nativeDamageResistance}=await api();assert.equal(nativeCurResistance(2147483647,-2147483648),-2142114940);
  const {target,anti}=facts();target.current[0]=-2147483648;target.minimum[0]=-2147483648;target.maximum[0]=100;anti.current[0]=1;assert.equal(nativeDamageResistance(0,target,anti),-5368607);
});
await test('malformed inputs and unsupported types fail without a guessed resistance',async()=>{
  const {nativeCurResistance,nativeDamageResistance}=await api();
  for(const bad of [undefined,null,'1',true,NaN,Infinity,1.5,2147483648,-2147483649]){assert.throws(()=>nativeCurResistance(bad,75));assert.throws(()=>nativeCurResistance(100,bad));}
  for(const bad of [-1,7,0.5,'0',null])assert.throws(()=>nativeDamageResistance(bad));
  for(const obj of ['target','anti'])for(const field of obj==='target'?['current','minimum','maximum']:['current','maximum'])for(const bad of [undefined,[],[1,2,3,4],Array(6).fill(0),[0,0,null,0,0],[0,0,1.5,0,0]]){const f=facts();f[obj][field]=bad;assert.throws(()=>nativeDamageResistance(0,f.target,f.anti));}
  assert.throws(()=>nativeDamageResistance(6,{returned:undefined}));
});
console.log(`${passed} native resistance checks passed; ${failed} failed`);process.exitCode=failed?1:0;
