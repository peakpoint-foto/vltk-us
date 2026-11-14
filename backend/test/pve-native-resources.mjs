import assert from 'node:assert/strict';
let passed=0,failed=0;const test=async(name,fn)=>{try{await fn();passed++;console.log('PASS '+name);}catch(e){failed++;console.log('FAIL '+name+': '+e.message);}};
const api=()=>import('../src/pve-native-resources.js');
const state=()=>({life:1000,mana:100,manaMaxYin:200,manaMaxYan:150});
const effects=()=>({poisonToMana:0,absorbYin:0,absorbYan:0,manaShield:0,damageToMana:0});
await test('reflection selects native melee range poison state and blocks recursive return',async()=>{
 const {nativeReflectDamage}=await api(),r={melee:{percent:20,flat:3},range:{percent:10,flat:2},poison:{percent:30,flat:1}};
 assert.equal(nativeReflectDamage(0,100,1,0,r),23);assert.equal(nativeReflectDamage(0,100,0,0,r),12);assert.equal(nativeReflectDamage(4,100,1,0,r),23);assert.equal(nativeReflectDamage(4,100,1,1,r),31);assert.equal(nativeReflectDamage(0,100,1,1,r),0);assert.equal(nativeReflectDamage(6,100,1,0,r),0);
});
await test('PvP rate applies only to both kinds1or2 and retains integer overflow',async()=>{
 const {nativePvPDamage}=await api();for(const a of [1,2])for(const b of [1,2])assert.equal(nativePvPDamage(101,a,b,50),50);assert.equal(nativePvPDamage(101,0,1,50),101);assert.equal(nativePvPDamage(101,1,0,50),101);assert.equal(nativePvPDamage(20000000,1,1,200),-2949672);
});
await test('insufficient mana gives no partial HP reduction; exact mana pays shield in full',async()=>{
 const {nativeResourceDamage}=await api(),f={...effects(),manaShield:50};assert.deepEqual(nativeResourceDamage(0,100,{...state(),mana:40},f),{life:900,mana:0,damage:100});assert.deepEqual(nativeResourceDamage(0,100,{...state(),mana:50},f),{life:950,mana:0,damage:50});
});
await test('poison mana cost precedes absorption shield and positive damage-to-mana gain',async()=>{
 const {nativeResourceDamage}=await api(),f={...effects(),poisonToMana:50,absorbYin:100,absorbYan:200,manaShield:50,damageToMana:100};assert.deepEqual(nativeResourceDamage(4,100,state(),f),{life:960,mana:50,damage:40});assert.deepEqual(nativeResourceDamage(0,100,state(),f),{life:960,mana:100,damage:40});
});
await test('negative damage retains native healing and caps mana only on executed branches',async()=>{
 const {nativeResourceDamage}=await api();assert.deepEqual(nativeResourceDamage(0,-50,state(),effects()),{life:1050,mana:100,damage:-50});assert.deepEqual(nativeResourceDamage(4,-50,state(),{...effects(),poisonToMana:50}),{life:1050,mana:125,damage:-50});
});
await test('low-life trigger and death check remain separate around native callbacks',async()=>{
 const {nativeLowLifeTrigger,nativeFinalizeLife}=await api();assert.equal(nativeLowLifeTrigger(249,1,1000,800),true);assert.equal(nativeLowLifeTrigger(250,1,1000,800),false);assert.equal(nativeLowLifeTrigger(249,0,1000,800),false);assert.equal(nativeLowLifeTrigger(0,1000,1000,800),false);assert.deepEqual(nativeFinalizeLife(0,1000,800),{life:0,kill:true});assert.deepEqual(nativeFinalizeLife(1050,1000,800),{life:1000,kill:false});assert.deepEqual(nativeFinalizeLife(-1,1000,800),{life:-1,kill:true});
});
await test('malformed resource stats flags and types fail before returning a state',async()=>{
 const {nativeResourceDamage,nativeReflectDamage,nativePvPDamage}=await api();for(const bad of [null,'1',undefined,1.5,NaN,2147483648,-2147483649]){assert.throws(()=>nativeResourceDamage(0,100,{...state(),mana:bad},effects()));assert.throws(()=>nativeResourceDamage(0,100,state(),{...effects(),manaShield:bad}));assert.throws(()=>nativePvPDamage(100,1,1,bad));assert.throws(()=>nativeReflectDamage(0,100,bad,0,{}));}for(const bad of [-1,7,'0'])assert.throws(()=>nativeResourceDamage(bad,100,state(),effects()));
});
console.log(`${passed} native resource checks passed; ${failed} failed`);process.exitCode=failed?1:0;
