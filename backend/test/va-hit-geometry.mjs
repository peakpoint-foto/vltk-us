import assert from 'node:assert/strict';
import test from 'node:test';

const load=()=>import('../src/va-hit-geometry.js');
const profile={bounds:{width:240,height:120},walkable:{gw:20,gh:20,cw:12,ch:6,bits:Buffer.alloc(50,255).toString('base64')}};
const wall=()=>{const bits=Buffer.alloc(50,255);for(let y=1;y<20;y++){const i=y*20+8;bits[i>>3]&=~(1<<(i&7));}return {...profile,walkable:{...profile.walkable,bits:bits.toString('base64')}};};

test('basic reach comes from equipped catalog, never looks/ranged/reach or bag proposals',async()=>{
  const {basicVaAttack}=await load();
  const bare=basicVaAttack({});assert.equal(bare.reach,56.25);assert.equal(bare.kind,-1);assert.equal(bare.projectile,null);
  for(const [key,kind,reach] of [['meleeweapon:1',0,56.25],['meleeweapon:21',2,75],['meleeweapon:31',3,75],['rangeweapon:1',100,240]]){
    const hero={equip:{Weapon:{k:key}},looks:{weapon:20},ranged:true,reach:999999,bag:[{k:'rangeweapon:1'}]},before=structuredClone(hero);
    const attack=basicVaAttack(hero);assert.equal(attack.kind,kind);assert.equal(attack.reach,reach);assert.deepEqual(hero,before);
    if(key.startsWith('range'))assert.deepEqual(attack.projectile,{fx:65,speed:216,lifetime:20/18});
    else assert.equal(attack.projectile,null);
  }
  assert.deepEqual(basicVaAttack({looks:{weapon:20},ranged:true}),bare);
  assert.deepEqual(basicVaAttack({equip:{Cloth:{k:'rangeweapon:1'}}}),bare);
  assert.deepEqual(basicVaAttack({equip:{Weapon:{k:'rangeweapon:1',ben:0}}}),bare);
});

test('gold lookup exceptions are pinned to the actual web/native lookup rather than client appearance',async()=>{
  const {basicVaAttack}=await load();
  const attack=basicVaAttack({equip:{Weapon:{k:'hk:5314'}},looks:{weapon:20},ranged:true});
  assert.equal(attack.kind,-1);assert.equal(attack.reach,75);assert.equal(attack.projectile,null);
  for(const hero of [null,[],{equip:[]},{equip:{Weapon:[]}},{equip:{Weapon:{k:'armor:1'}}},{equip:{Weapon:{k:'unknown'}}},
    {equip:{Weapon:{k:'__proto__'}}},{equip:{Weapon:{k:'rangeweapon:1',ben:NaN}}},{equip:{Weapon:{k:'rangeweapon:1',ben:'0'}}}])assert.throws(()=>basicVaAttack(hero),/va-weapon/);
  const mutable=basicVaAttack({equip:{Weapon:{k:'rangeweapon:1'}}});mutable.projectile.speed=999999;
  assert.equal(basicVaAttack({equip:{Weapon:{k:'rangeweapon:1'}}}).projectile.speed,216);
});

test('isometric attack distance includes exact reach boundaries and rejects invalid inputs without mutation',async()=>{
  const {vaAttackGeometry}=await load();
  for(const to of [[99,30],[24,67.5]]){
    const intent={zone:464,from:[24,30],to,reach:75},before=structuredClone(intent);
    const result=vaAttackGeometry(intent,profile);assert.equal(result.allowed,true);assert.equal(result.distance,75);assert.deepEqual(intent,before);
  }
  assert.equal(vaAttackGeometry({zone:464,from:[24,30],to:[99.001,30],reach:75},profile).allowed,false);
  assert.equal(vaAttackGeometry({zone:480,from:[24,30],to:[24,30],reach:0},profile).allowed,true);
  for(const intent of [null,{zone:53,from:[24,30],to:[30,30],reach:75},{zone:464,from:[-1,30],to:[30,30],reach:75},
    {zone:464,from:[24,30],to:[NaN,30],reach:75},{zone:464,from:[24,30],to:[30,30],reach:Infinity},
    {zone:464,from:[24,30],to:[30,30],reach:-1},{zone:464,from:[24,30,0],to:[30,30],reach:75}])assert.equal(vaAttackGeometry(intent,profile).allowed,false);
});

test('a walkable detour cannot authorize a hit through a wall, corner or unavailable terrain',async()=>{
  const {vaAttackGeometry}=await load(),terrain=wall();
  assert.equal(vaAttackGeometry({zone:464,from:[84,30],to:[114,30],reach:150},terrain).allowed,false);
  const bits=Buffer.from(profile.walkable.bits,'base64');bits[0]&=~(1<<1);
  const corner={...profile,walkable:{...profile.walkable,bits:bits.toString('base64')}};
  assert.equal(vaAttackGeometry({zone:464,from:[6,3],to:[18,9],reach:75},corner).allowed,false);
  assert.equal(vaAttackGeometry({zone:464,from:[96,30],to:[84,30],reach:75},terrain).allowed,false);
  assert.equal(vaAttackGeometry({zone:464,from:[24,30],to:[30,30],reach:75},{}).allowed,false);
  const long={bounds:{width:12000,height:6},walkable:{gw:1000,gh:1,cw:12,ch:6,bits:Buffer.alloc(125,255).toString('base64')}};
  assert.equal(vaAttackGeometry({zone:464,from:[1,3],to:[11999,3],reach:12000},long).reason,'work');
});

test('native VA terrain works without a caller profile in both tiers',async()=>{
  const {vaAttackGeometry}=await load();
  for(const zone of [464,480])assert.equal(vaAttackGeometry({zone,from:[1704,1464],to:[1704,1464],reach:75}).allowed,true);
  assert.equal(vaAttackGeometry({zone:464,from:[1704,1464],to:[1704,1464],reach:75},null).allowed,false,'an explicitly missing trusted profile cannot fall back silently');
});
