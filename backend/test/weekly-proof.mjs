import assert from 'node:assert/strict';
import test from 'node:test';
import {queueRoomRewards} from '../src/room-reward-budget.js';
import {QUAI_CANH} from '../src/phong/quai-canh.js';
import {periodKeyVN} from '../src/realm-policy.js';

test('verified objective counts coalesce without losing kills or crossing weeks',()=>{
  const ph={},owner={uid:1,o:0,characterId:1};
  const award=week=>({account:'fixture',owner,kind:'mcvKq',zone:53,kn:10,objective:{kills:1,week}});
  for(let i=0;i<100;i++)assert.equal(queueRoomRewards(ph,'mcvCho',[award('2026-11-09')]),true);
  assert.equal(ph.mcvCho.get('fixture')._grants.length,1);
  assert.deepEqual(ph.mcvCho.get('fixture')._grants[0].objective,{kills:100,week:'2026-11-09'});
  queueRoomRewards(ph,'mcvCho',[award('2026-11-16')]);assert.equal(ph.mcvCho.get('fixture')._grants.length,2);
  for(const kills of [-1,0,1.5,NaN])assert.equal(queueRoomRewards({},'mcvCho',[{...award('2026-11-09'),objective:{kills,week:'2026-11-09'}}]),false);
});
test('town monster death produces one server objective proof, never repeated by client hits',async()=>{
  const ph={env:{REALM_ID:'ctc'},socks:new Set()},owner={uid:1,o:0,characterId:1,zone:53,tk:'fixture',ten:'Actor',chiso:{dmg:[1000,1000]},skills:{}};
  await QUAI_CANH.tick(ph,'fixture',53);
  const mob=[...ph.mcv.ds.values()][0];mob.mau=1;
  await QUAI_CANH.dam(ph,owner,{u:mob.u,d:1000});await QUAI_CANH.dam(ph,owner,{u:mob.u,d:1000});
  assert.equal(ph.mcvCho.get('fixture')._grants.length,1);
  assert.deepEqual(ph.mcvCho.get('fixture')._grants[0].objective,{kills:1,week:periodKeyVN(Date.now()).week});
});
