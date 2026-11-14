import assert from 'node:assert/strict';
import {nativeContributionInit,nativeContributionAdd} from '../src/pve-native-contribution.js';
let passed=0,failed=0;const test=async(name,fn)=>{try{await fn();passed++;console.log('PASS '+name);}catch(e){failed++;console.log('FAIL '+name+': '+e.message);}};
const api=()=>import('../src/pve-native-distribution.js');
function fixture(team=5){return {players:[1,2,3].map(id=>({id,teamFlag:1,teamId:team,distance:100})),teams:[{id:team,captain:1,members:[2,3,0,0,0,0,0]}]};}
const ledger=(owner=1,damage=100)=>nativeContributionAdd(nativeContributionInit(12),0,owner,damage);
await test('team bonus weights retain truncation and native total counters',async()=>{
 const {nativeDistributionPlan:plan}=await api(),f=fixture();const r=plan(ledger(),20,f);assert.deepEqual(r.groups[0],{teamId:5,members:[{player:1,weight:46},{player:2,weight:26},{player:3,weight:26}]});assert.equal(r.totalWeight,98);assert.equal(r.totalRecipients,3);assert.equal(plan(ledger(),0,f).totalWeight,99);
});
await test('distance boundary and absent owner bonus are not redistributed',async()=>{
 const {nativeDistributionPlan:plan}=await api(),f=fixture();f.players[0].distance=1048576;f.players[1].distance=1048575;f.players[2].distance=-1;const r=plan(ledger(),20,f);assert.deepEqual(r.groups[0].members,[{player:2,weight:80}]);assert.equal(r.totalWeight,80);assert.equal(r.totalRecipients,1);
});
await test('multiple contributor slots merge current team weights without mutating snapshots',async()=>{
 const {nativeDistributionPlan:plan}=await api(),f=fixture(),state=nativeContributionAdd(ledger(),0,2,50),saved=JSON.stringify({f,state});const r=plan(state,20,f);assert.deepEqual(r.groups[0].members.map(x=>x.weight),[59,49,39]);assert.equal(r.totalWeight,147);assert.equal(r.totalRecipients,3);assert.equal(r.groups[1].teamId,5);assert.equal(JSON.stringify({f,state}),saved);
});
await test('native empty group team0 lookup remains ordered when earlier slot is empty',async()=>{
 const {nativeDistributionPlan:plan}=await api(),f=fixture(0);let s=nativeContributionAdd(ledger(),0,2,100);s.entries[0]={player:0,damage:0,ticks:0};const r=plan(s,0,f);assert.equal(r.groups[0].members.length,3);assert.equal(r.groups[1].members.length,0);assert.equal(r.groups[1].teamId,0);
});
await test('solo groups retain one owner and native signed multiplication overflow',async()=>{
 const {nativeDistributionPlan:plan}=await api(),f={players:[1,2,3].map(id=>({id,teamFlag:0,teamId:-1,distance:0})),teams:[]};let s=ledger();s=nativeContributionAdd(s,0,2,50);s=nativeContributionAdd(s,0,3,25);const r=plan(s,100,f);assert.deepEqual(r.groups.map(g=>g.members[0].player),[1,2,3]);assert.equal(r.totalWeight,175);assert.equal(r.totalRecipients,3);assert.equal(plan(ledger(1,30000000),0,f).totalWeight,0);
});
await test('zero bonus owner uses direct division while teammates retain native overflow path',async()=>{
 const {nativeDistributionPlan:plan}=await api(),r=plan(ledger(1,30000000),0,fixture());assert.deepEqual(r.groups[0].members,[{player:1,weight:10000000}]);assert.equal(r.totalWeight,10000000);
});
await test('solo loot weights have no proximity filter while an absent owner cannot receive a100percent team bonus',async()=>{
 const {nativeDistributionPlan:plan}=await api(),solo={players:[{id:1,teamFlag:0,teamId:-1,distance:-1}],teams:[]};assert.equal(plan(ledger(),20,solo).totalWeight,100);const team=fixture();team.players[0].distance=1048576;const r=plan(ledger(),100,team);assert.equal(r.totalWeight,0);assert.equal(r.totalRecipients,0);
});
await test('missing or malformed owned snapshots cannot silently allocate a different recipient',async()=>{
 const {nativeDistributionPlan:plan}=await api();let f=fixture();f.players.pop();assert.throws(()=>plan(ledger(),20,f));f=fixture();f.teams[0].members=[2,2,0,0,0,0,0];assert.throws(()=>plan(ledger(),20,f));f=fixture();f.players[0].distance='0';assert.throws(()=>plan(ledger(),20,f));assert.throws(()=>plan(ledger(),'20',fixture()));assert.throws(()=>plan({...ledger(),entries:[]},20,fixture()));
});
console.log(`${passed} native distribution checks passed; ${failed} failed`);process.exitCode=failed?1:0;
