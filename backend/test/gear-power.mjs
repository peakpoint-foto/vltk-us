import assert from 'node:assert/strict';
import test from 'node:test';
const load=()=>import('../src/gear-power.js');
const sword=(extra={})=>({u:1,k:'meleeweapon:1',d:[],...extra});
test('item level and stronger combat options raise versioned reference power without trusting declared score',async()=>{
  const {itemPower}=await load();
  const plain=itemPower(sword());assert.equal(plain.version,1);assert.equal(plain.base,100);assert.equal(plain.total,100);
  const rolled=itemPower(sword({power:999999,d:[['lifemax_v',200],['addphysicsdamage_v',50]]}));
  assert.equal(rolled.options,200);assert.equal(rolled.total,300,'native top roll normalizes different units to100 each');
  assert.ok(itemPower(sword({d:[['lifemax_v',100]]})).total<rolled.total);
  assert.ok(itemPower(sword({k:'meleeweapon:10'})).base>plain.base);
  assert.equal(itemPower(sword({m:200,lvl:200,cl:10})).base,100,'client/mob level is not item level');
});
test('unknown, economic and malformed options cannot inflate power or crash scoring',async()=>{
  const {itemPower}=await load();
  assert.equal(itemPower(sword({d:[['lucky_v',10],['indestructible_b',1],['invented',1e9]]})).total,100);
  for(const item of [null,{},sword({k:'__proto__'}),sword({k:'potion:1'}),sword({ben:0}),sword({ben:-1})])assert.equal(itemPower(item).total,0);
  for(const d of [null,{},'bad',[null,['lifemax_v','200'],['lifemax_v',Infinity],['lifemax_v',-1]]])assert.equal(itemPower(sword({d})).total,100);
  assert.equal(itemPower(sword({d:Array(20).fill(['lifemax_v',200])})).total,200,'duplicate stat cannot count more than once');
  assert.ok(itemPower(sword({d:[['lifemax_v',Number.MAX_VALUE]]})).total<500,'abnormal values have a bounded score');
});
test('character total includes valid equipped slots only, excludes broken/bag/duplicates, and leaves data unchanged',async()=>{
  const {characterPower,itemPower}=await load();
  const hero={lvl:200,power:999999,equip:{Weapon:sword({d:[['lifemax_v',200]]}),Ring1:{u:2,k:'ring:1'},Ring2:{u:2,k:'ring:1'},
    Cloth:sword({u:3}),Invented:sword({u:4}),Cap:{u:5,k:'helm:1',ben:0}},bag:[sword({u:6,k:'meleeweapon:10'})]};
  const before=structuredClone(hero),score=characterPower(hero);
  assert.equal(score.version,1);assert.equal(score.total,itemPower(hero.equip.Weapon).total+itemPower(hero.equip.Ring1).total);
  assert.equal(score.equipped.length,2);assert.deepEqual(hero,before);
  assert.equal(characterPower({...hero,equip:{}}).total,0);
});
test('gold equipment uses catalog level and actual rolled options, never rarity alone or missing rolls',async()=>{
  const {itemPower}=await load();
  const plain=itemPower({k:'hk:5314'}),rolled=itemPower({k:'hk:5314',d:[['lifemax_v',200]]});
  assert.equal(plain.base,1000);assert.equal(plain.options,0);assert.equal(rolled.total,plain.total+100);
});
