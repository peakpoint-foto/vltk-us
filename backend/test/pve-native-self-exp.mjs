import assert from 'node:assert/strict';
let passed=0,failed=0;const test=async(name,fn)=>{try{await fn();passed++;console.log('PASS '+name);}catch(e){failed++;console.log('FAIL '+name+': '+e.message);}};
const api=()=>import('../src/pve-native-self-exp.js');
const mods=()=>({botEnabled:0,botStarted:0,botMode:0,percent:0,points:[0,0],worldFlags:0,timeState:0});
await test('native self EXP gate blocks nonpositive dead-state and peace-mode rewards',async()=>{
 const {nativeSelfExpGate:gate}=await api();assert.equal(gate(0),false);assert.equal(gate(-1),false);assert.equal(gate(100,10),false);assert.equal(gate(100,21),false);assert.equal(gate(100,0,0),false);assert.equal(gate(100,0,1),true);
});
await test('player level scaling retains source boundaries and the55to69level valley',async()=>{
 const {nativePlayerExpByLevel:exp}=await api();for(const [self,target,want]of [[50,55,600],[50,56,570],[50,65,300],[50,66,300],[50,104,300],[50,105,30],[50,106,68],[50,119,562],[50,120,600],[100,89,1],[100,90,600],[99,89,450]])assert.equal(exp(600,self,target),want);assert.equal(exp(-1,50,50),1);
});
await test('partner level gate and native binary64 slope are modeled with explicit x87 profile',async()=>{
 const {nativePartnerExpByLevel:exp}=await api();assert.equal(exp(1000,50,53,53),0);assert.equal(exp(1000,50,50,50),1000);assert.equal(exp(1000,50,50,101),50);const p=exp(1000,50,50,56,0x037f);assert.equal(p,978);assert.throws(()=>exp(1000,50,50,56));
});
await test('exact binary64 linear path handles zero subnormal overflow and rejects nonfinite constants',async()=>{
 const {nativeX87LinearProduct:linear}=await import('../src/pve-native-exp.js');assert.equal(linear(0,10,-0.0211,1,0x037f),0);assert.equal(linear(1,1,Number.MIN_VALUE,1,0x037f),1);assert.equal(linear(1,1,2**60,0,0x037f),-2147483648);for(const bad of [null,'1',NaN,Infinity]){assert.throws(()=>linear(1,1,bad,1,0x037f));assert.throws(()=>linear(1,1,1,bad,0x037f));}
});
await test('partner scaling starts from incoming EXP rather than the reduced player amount',async()=>{
 const {nativePlayerExpByLevel:player,nativePartnerExpByLevel:partner,nativeExpTreatment:treat}=await api();const a=player(1000,100,89),b=partner(1000,100,100,89,0x037f);assert.equal(a,1);assert.equal(b,873);assert.deepEqual(treat(a,b,mods()),{playerExp:1,partnerExp:873});
});
await test('skill120 and normal EXP enhancements use their different divide-first thresholds',async()=>{
 const {nativeSkill120Exp:skill,nativeEnhancedExp:enhance}=await api();assert.equal(skill(5000000,0),5000000);assert.equal(skill(5000001,0),5000000);assert.equal(enhance(999999,100,[0,0]),1999998);assert.equal(enhance(1000001,100,[0,0]),2000000);
});
await test('enhance point draws are unsigned upper-exclusive and preserve source arithmetic',async()=>{
 const {nativeEnhancedExp:exp}=await api();let seen;assert.equal(exp(100,0,[5,8],n=>{seen=n;return 2;}),107);assert.equal(seen,3);assert.equal(exp(100,0,[5,3],n=>{seen=n;return 1;}),106);assert.equal(seen,4294967294);assert.equal(exp(100,0,[5,5],()=>{throw Error('unexpected RNG');}),105);
});
await test('bot punishment bypasses enhance fields and RNG but keeps source minimum1',async()=>{
 const {nativeExpTreatment:treat}=await api(),m={...mods(),botEnabled:1,botStarted:1,botMode:4};Object.defineProperty(m,'percent',{get(){throw Error('unexpected enhance');}});assert.deepEqual(treat(9,9,m,()=>{throw Error('unexpected RNG');}),{playerExp:1,partnerExp:1});assert.deepEqual(treat(100,20,m),{playerExp:10,partnerExp:2});
 assert.deepEqual(treat(9,9,{...mods(),botEnabled:1,botStarted:1,botMode:4,timeState:1}),{playerExp:0,partnerExp:1});
});
await test('normal treatment consumes player draw then partner draw and time state changes only player',async()=>{
 const {nativeExpTreatment:treat}=await api(),m={...mods(),points:[1,4],timeState:2};let draws=[0,2];assert.deepEqual(treat(100,100,m,()=>draws.shift()),{playerExp:0,partnerExp:103});assert.equal(draws.length,0);assert.deepEqual(treat(101,100,{...mods(),timeState:1}),{playerExp:50,partnerExp:100});
});
await test('world flag bypasses time classifier and missing partner consumes no second RNG',async()=>{
 const {nativeExpTreatment:treat}=await api(),m={...mods(),points:[1,3],worldFlags:4};Object.defineProperty(m,'timeState',{get(){throw Error('unexpected time lookup');}});let calls=0;assert.deepEqual(treat(100,0,m,()=>{calls++;return 0;}),{playerExp:101,partnerExp:0});assert.equal(calls,1);
});
await test('invalid native integers ranges RNG or profiles cannot return a fabricated amount',async()=>{
 const {nativePlayerExpByLevel:level,nativePartnerExpByLevel:partner,nativeEnhancedExp:enhance,nativeExpTreatment:treat}=await api();for(const bad of [null,'1',1.5,NaN,2147483648])assert.throws(()=>level(bad,50,50));for(const roll of [-1,3,1.5,'0'])assert.throws(()=>enhance(100,0,[0,3],()=>roll));assert.throws(()=>enhance(100,0,[0]));assert.throws(()=>partner(100,50,50,56,0x017f));assert.throws(()=>treat(0,0,mods()));assert.throws(()=>treat(100,-1,mods()));
});
console.log(`${passed} native self EXP checks passed; ${failed} failed`);process.exitCode=failed?1:0;
