import assert from 'node:assert/strict';
import test from 'node:test';
import {normalDropRewards,eliteDropRewards} from '../src/drop-weighted.js';

const load=()=>import('../src/reward-policy.js');
test('EXP multiplier validates integers and never changes money-template inputs',async()=>{
  const {applyExpAward,realmExpAward}=await load();
  assert.equal(applyExpAward(251,1),251);assert.equal(applyExpAward(251,2),502);assert.equal(applyExpAward(0,2),0);
  for(const bad of [-1,0.5,NaN,Infinity,'3',null])assert.throws(()=>applyExpAward(bad,2),/reward-amount/);
  for(const bad of [0,3,NaN,'2'])assert.throws(()=>applyExpAward(10,bad),/reward-multiplier/);
  assert.throws(()=>applyExpAward(Number.MAX_SAFE_INTEGER,2),/reward-overflow/);
  assert.equal(realmExpAward({REALM_ID:'phlt'},251,'pve-kill'),502);
  assert.throws(()=>realmExpAward({REALM_ID:'phlt'},1,'unknown-source'),/reward-source/);
  assert.equal(normalDropRewards(19,12,25,0,()=>0).money,118);
});
test('only additional green equipment is emitted; money/white/event items are excluded',async()=>{
  const {additionalGreenDrops}=await load();let calls=0;
  const draw=()=>{calls++;return [{k:'armor:1',d:[['life',1]]},{k:'armor:2'},{k:'ms:9203'},{money:118}];};
  assert.deepEqual(additionalGreenDrops({REALM_ID:'ctc'},draw),[]);assert.equal(calls,0);
  const extra=additionalGreenDrops({REALM_ID:'phlt'},draw);
  assert.equal(calls,1);assert.equal(extra.length,1);assert.equal(extra[0].k,'armor:1');
});
test('equipment-only opportunities reproduce native money-gate and Treasure probabilities',async()=>{
  const {equipmentOnlyRows}=await import('../src/drop-weighted.js');
  function random(seed){let x=seed;return()=>{x=(Math.imul(1664525,x)+1013904223)>>>0;return x/4294967296;};}
  for(const elite of [false,true])for(let seed=0;seed<500;seed++){
    const base=(elite?eliteDropRewards:normalDropRewards)(19,11,25,0,random(seed));
    assert.deepEqual(equipmentOnlyRows(19,11,random(seed),elite),base.rows.filter(r=>r[0]===0));
  }
  assert.equal(equipmentOnlyRows(99999,11),null);
  assert.deepEqual(equipmentOnlyRows(2,543,()=>{throw Error('Treasure0 must not roll');}),[]);
  assert.deepEqual(equipmentOnlyRows(19,11,()=>0),[],'money roll creates no extra item or currency');
});
