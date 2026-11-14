import assert from 'node:assert/strict';
let passed=0,failed=0;const test=async(name,fn)=>{try{await fn();passed++;console.log('PASS '+name);}catch(e){failed++;console.log('FAIL '+name+': '+e.message);}};
const api=()=>import('../src/pve-native-contribution.js');
await test('init clamps negative NPC index and clear preserves owner index',async()=>{
 const {nativeContributionInit:init,nativeContributionClear:clear,nativeContributionAdd:add}=await api();assert.equal(init(-1).npcIndex,0);const a=add(init(12),0,1,100);assert.deepEqual(clear(a),init(12));assert.equal(a.entries[0].damage,100);
});
await test('three distinct contribution slots fill first empty; fourth cannot evict an owner',async()=>{
 const {nativeContributionInit:init,nativeContributionAdd:add}=await api();let state=init(12);for(const owner of [1,2,3])state=add(state,0,owner,100);assert.deepEqual(add(state,0,4,100),state);const updated=add(state,0,2,50);assert.deepEqual(updated.entries.map(x=>x.damage),[100,150,100]);assert.equal(state.entries[1].damage,100);
});
await test('matching contribution wraps int32 damage and refreshes even a zero-amount hit',async()=>{
 const {nativeContributionInit:init,nativeContributionAdd:add,nativeContributionActive:active}=await api();let s=add(init(12),0,1,2147483647);s=active(s,0);assert.equal(s.entries[0].ticks,1199);s=add(s,0,1,1);assert.equal(s.entries[0].damage,-2147483648);assert.equal(s.entries[0].ticks,1200);s=active(s,0);s=add(s,0,1,0);assert.equal(s.entries[0].ticks,1200);
});
await test('existing owner after an empty earlier slot refreshes in place before new owners fill the gap',async()=>{
 const {nativeContributionInit:init,nativeContributionAdd:add,nativeContributionActive:active}=await api();let s=init(12);for(const owner of [1,2,3])s=add(s,0,owner,10);s.entries[0].ticks=1;s=active(s,0);s=add(s,0,2,5);assert.deepEqual(s.entries.map(x=>x.player),[0,2,3]);assert.equal(s.entries[1].damage,15);assert.equal(s.entries[1].ticks,1200);s=add(s,0,4,5);assert.deepEqual(s.entries.map(x=>x.player),[4,2,3]);
});
await test('1200 native activations expire every slot; non-kind0 does not age or add',async()=>{
 const {nativeContributionInit:init,nativeContributionAdd:add,nativeContributionActive:active}=await api();let s=add(init(12),0,1,10);assert.deepEqual(active(s,1),s);assert.deepEqual(add(s,1,2,10),s);for(let i=0;i<1199;i++)s=active(s,0);assert.equal(s.entries[0].ticks,1);assert.deepEqual(active(s,0),init(12));
});
await test('player and captain resolution require active native indices1..1199',async()=>{
 const {nativeContributionOwner:owner}=await api();assert.equal(owner(1,44,0,0,0),1);assert.equal(owner(1199,44,0,0,0),1199);assert.equal(owner(1200,44,0,0,0),0);assert.equal(owner(1,0,0,0,0),0);assert.equal(owner(2,44,1,7,55),7);assert.equal(owner(2,44,1,7,0),0);assert.equal(owner(2,44,1,1200,55),0);
});
await test('contribution uses native overkill clamp and signed comparison before HP write',async()=>{
 const {nativeContributionDamage:amount}=await api();assert.equal(amount(100,150),100);assert.equal(amount(100,100),100);assert.equal(amount(100,50),50);assert.equal(amount(100,-50),-50);assert.equal(amount(-2147483648,1),1);
});
await test('malformed ledger or input cannot silently reset stored contribution',async()=>{
 const {nativeContributionInit:init,nativeContributionAdd:add,nativeContributionActive:active}=await api();for(const value of [null,'1',1.5,NaN,2147483648])assert.throws(()=>add(init(1),0,1,value));const good=add(init(1),0,1,10);for(const s of [{...good,entries:[]},{...good,entries:Array(3)},{...good,entries:[good.entries[0],good.entries[0],good.entries[2]]},{...good,entries:[{player:1,damage:10,ticks:0},...good.entries.slice(1)]},{...good,entries:[{player:0,damage:10,ticks:0},...good.entries.slice(1)]}])assert.throws(()=>active(s,0));
});
console.log(`${passed} native contribution checks passed; ${failed} failed`);process.exitCode=failed?1:0;
