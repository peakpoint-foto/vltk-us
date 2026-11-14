import assert from 'node:assert/strict';
import {nativeContributionInit,nativeContributionAdd} from '../src/pve-native-contribution.js';
let passed=0,failed=0;const test=async(name,fn)=>{try{await fn();passed++;console.log('PASS '+name);}catch(e){failed++;console.log('FAIL '+name+': '+e.message);}};
const api=()=>import('../src/pve-native-exp.js'),CW=0x037f;
const ledger=(owner=1,damage=7)=>nativeContributionAdd(nativeContributionInit(12),0,owner,damage);
const npc=()=>({index:12,maximumYin:10,maximumYan:8,experience:10,level:30,attacker:99});
const party=()=>({players:[{id:1,teamFlag:1,teamId:5,distance:100},{id:2,teamFlag:1,teamId:5,distance:99},{id:3,teamFlag:1,teamId:5,distance:99}],teams:[{id:5,captain:1,members:[2,3,0,0,0,0,0]}]});
await test('binary32 ratio and original x87 precision are preserved before truncating int conversion',async()=>{
 const {nativeExpShare:share}=await api();assert.equal(share(10,7,10,CW),6);assert.equal(share(10,7,10,0x007f),7);assert.equal(share(10,7,10,0x027f),6);assert.equal(share(10,3,10,CW),3);assert.equal(share(10,0,10,CW),0);
});
await test('all original rounding directions are explicit and masked integer overflow stays native',async()=>{
 const {nativeExpShare:share}=await api();assert.equal(share(10,7,10,CW|0x0800),7);assert.equal(share(10,7,10,CW|0x0400),6);assert.equal(share(10,-7,10,CW|0x0800),-6);assert.equal(share(10,-7,10,CW|0x0400),-7);assert.equal(share(2147483647,2147483647,1,CW),-2147483648);
});
await test('team EXP chooses nearest eligible recipient and preserves captain/member tie order',async()=>{
 const {nativeExpPlan:plan}=await api(),f=party();let r=plan(ledger(),npc(),f,CW);assert.equal(r.owner,2);assert.equal(r.grants[0].player,2);f.players[0].distance=99;r=plan(ledger(),npc(),f,CW);assert.equal(r.owner,1);f.players[2].distance=98;assert.equal(plan(ledger(),npc(),f,CW).owner,3);
});
await test('solo EXP proximity is distinct from solo loot weights and includes exact boundary',async()=>{
 const {nativeExpPlan:plan}=await api(),f={players:[{id:1,teamFlag:0,teamId:-1,distance:1048575}],teams:[]};assert.equal(plan(ledger(),npc(),f,CW).grants[0].exp,6);f.players[0].distance=1048576;assert.deepEqual(plan(ledger(),npc(),f,CW),{owner:0,grants:[]});f.players[0].distance=-1;assert.deepEqual(plan(ledger(),npc(),f,CW),{owner:0,grants:[]});
});
await test('repeated recipient remains separate ordered AddExp calls and preserves source arguments',async()=>{
 const {nativeExpPlan:plan}=await api(),s=nativeContributionAdd(ledger(),0,2,3),f=party(),before=JSON.stringify({s,f});const r=plan(s,npc(),f,CW);assert.deepEqual(r,{owner:2,grants:[{player:2,exp:6,level:30,attacker:99},{player:2,exp:3,level:30,attacker:99}]});assert.equal(JSON.stringify({s,f}),before);
});
await test('nonpositive maximum HP skips calls and eligible nonpositive contributions do not win ownership',async()=>{
 const {nativeExpPlan:plan}=await api();assert.deepEqual(plan(ledger(),{...npc(),maximumYin:0,maximumYan:-1},{players:[],teams:[]},CW),{owner:0,grants:[]});const r=plan(ledger(1,-7),npc(),party(),CW);assert.equal(r.owner,0);assert.equal(r.grants.length,1);assert.equal(r.grants[0].exp,-6);
});
await test('equal positive contributions keep the earlier eligible owner rather than the last call',async()=>{
 const {nativeExpPlan:plan}=await api(),s=nativeContributionAdd(ledger(),0,2,7),f={players:[1,2].map(id=>({id,teamFlag:0,teamId:-1,distance:0})),teams:[]};const r=plan(s,npc(),f,CW);assert.equal(r.owner,1);assert.deepEqual(r.grants.map(g=>g.player),[1,2]);
});
await test('unknown runtime profile malformed source inputs and missing snapshots cannot invent EXP',async()=>{
 const {nativeExpShare:share,nativeExpPlan:plan}=await api();for(const word of [undefined,null,'895',0x017f,0x037e,-1,65536])assert.throws(()=>share(10,7,10,word));for(const value of [null,'7',1.5,NaN,2147483648])assert.throws(()=>share(10,value,10,CW));assert.throws(()=>share(10,7,0,CW));assert.throws(()=>plan(ledger(),{...npc(),index:13},party(),CW));assert.throws(()=>plan(ledger(),npc(),{players:[],teams:[]},CW));
});
console.log(`${passed} native EXP checks passed; ${failed} failed`);process.exitCode=failed?1:0;
