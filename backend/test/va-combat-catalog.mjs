import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {FxPack} from '../../src/game/fx.js';
const load=()=>import('../../tools/chuan-hoa/va-combat.mjs');
const fixture=()=>({
  fx:JSON.stringify({scale:.75,weapon:{1:63,2:63,9:64,20:65},ranged:65,skill:{1:{fx:64,range:100},2:{fx:65,range:320},53:{fx:63,range:75}},fx:{63:{},64:{},65:{fly:{},speed:16,life:20}}}),
  items:JSON.stringify({items:[{k:'meleeweapon:1',t:0,p:0,id:2},{k:'rangeweapon:1',t:1,p:0,id:20}]}),
  native:JSON.stringify({items:{'meleeweapon:1':{detail:0,particular:0},'rangeweapon:1':{detail:1,particular:0}}}),
  gold:JSON.stringify({items:{'hk:5314':{t:0,p:6,id:9},'hk:9999':{t:2,p:0,id:20}}}),
  skills:JSON.stringify({skills:{10:{id:10,series:0,radius:90,style:1,eqt:-2,horse:1,req:10,max:20,lv:{skill_attackradius:[[90,0,0],[100,0,0]]}}}}),
  combat:JSON.stringify({scale:.75,sk:{10:{style:1,kid:216,form:7}},mi:{63:{move:0,life:3,speed:30,colR:1}}}),
  serverWeapons:'Id\tWeaponType\tSkillId\n1\tbare\t53\n2\tsword\t53\n9\tspear\t1\n20\tranged\t2\n',
  serverSkills:'SkillId\tAttackRadius\n1\t100\n2\t320\n53\t75\n',
});
test('catalog compile is deterministic, source hashed and preserves gold lookup exceptions',async()=>{
  const {compileVaCombatCatalog}=await load(),raw=fixture(),before=structuredClone(raw);
  const catalog=compileVaCombatCatalog(raw);assert.deepEqual(compileVaCombatCatalog(raw),catalog);assert.deepEqual(raw,before);
  assert.equal(catalog.version,1);assert.equal(catalog.scale,.75);assert.equal(catalog.weapons['hk:5314'].kind,-1);assert.equal(catalog.weapons['hk:5314'].reach,75);
  assert.equal(catalog.weapons['rangeweapon:1'].projectile.speed,216);assert.equal(catalog.weapons['hk:9999'],undefined);
  assert.equal(catalog.exceptions.length,1);assert.equal(catalog.exceptions[0].key,'hk:5314');
  assert.equal(catalog.sources.length,8);assert.ok(catalog.sources.every(s=>/^[a-f0-9]{64}$/.test(s.sha256)));
  assert.deepEqual(catalog.skills['10'].rangeByLevel,[90,100]);assert.equal(catalog.casts['10'].kid,216);assert.equal(catalog.missiles['63'].life,3);
  assert.equal(catalog.skills['10'].series,0,'physical child damage retains native skill series rather than caster appearance');
});
test('missing, mismatched and ambiguous source definitions fail instead of generating guessed reach',async()=>{
  const {compileVaCombatCatalog}=await load();
  const mutate=(name,fn)=>{const raw=fixture(),value=JSON.parse(raw[name]);fn(value);raw[name]=JSON.stringify(value);return raw;};
  for(const raw of [{}, {...fixture(),serverSkills:'SkillId\tAttackRadius\n1\t999\n2\t320\n53\t75\n'},
    {...fixture(),serverWeapons:fixture().serverWeapons+'9\tduplicate\t53\n'},
    mutate('items',d=>d.items[0].p=3),mutate('fx',d=>d.skill[1].range=999),mutate('fx',d=>d.scale=1),
    mutate('fx',d=>d.skill[99]={fx:64,range:100}),mutate('fx',d=>delete d.fx[65].speed),
    mutate('items',d=>d.items.push(d.items[0])),mutate('items',d=>d.items[0].id=999)])assert.throws(()=>compileVaCombatCatalog(raw),/va-catalog/);
});
test('only the three referenced basic skill rows are read from the legacy table',async()=>{
  const {compileVaCombatCatalog}=await load(),raw=fixture();
  raw.serverSkills+='521\t999\n521\t888\n\t\n';
  assert.equal(compileVaCombatCatalog(raw).bare.reach,56.25);
  raw.serverSkills+='53\t75\n';assert.throws(()=>compileVaCombatCatalog(raw),/va-catalog/);
});
test('gold gauntlets with explicit null art use the same bare lookup as the web, never a guessed long range',async()=>{
  const {compileVaCombatCatalog}=await load(),raw=fixture(),gold=JSON.parse(raw.gold);
  gold.items['hk:5368']={t:0,p:6,id:null};raw.gold=JSON.stringify(gold);
  const weapon=compileVaCombatCatalog(raw).weapons['hk:5368'];assert.equal(weapon.reach,56.25);assert.equal(weapon.lookupLook,1);
  gold.items['hk:5368'].id=0;raw.gold=JSON.stringify(gold);assert.throws(()=>compileVaCombatCatalog(raw),/va-catalog/);
});
test('ranged gold keeps the ranged override even when its art number is shared with melee weapons',async()=>{
  const {compileVaCombatCatalog}=await load(),raw=fixture(),gold=JSON.parse(raw.gold);
  gold.items['hk:ranged']={t:1,p:1,id:2};raw.gold=JSON.stringify(gold);
  const weapon=compileVaCombatCatalog(raw).weapons['hk:ranged'];assert.equal(weapon.kind,101);assert.equal(weapon.reach,240);assert.equal(weapon.lookupLook,20);
});
test('checked-in catalog covers every native and gold weapon with bounded source-derived metadata',async()=>{
  const catalog=JSON.parse(readFileSync(new URL('../src/va-combat-catalog.json',import.meta.url),'utf8'));
  const native=JSON.parse(readFileSync(new URL('../src/trang-bi-native.json',import.meta.url),'utf8'));
  const gold=JSON.parse(readFileSync(new URL('../../assets/data/do-vang.json',import.meta.url),'utf8'));
  const keys=[...Object.entries(native.items).filter(([,v])=>v.detail<2).map(([k])=>k),...Object.entries(gold.items).filter(([,v])=>v.t<2).map(([k])=>k)];
  assert.deepEqual(Object.keys(catalog.weapons).sort(),keys.sort());
  assert.ok(catalog.skills['10']);assert.ok(catalog.casts['10']);assert.ok(Object.keys(catalog.missiles).length>0);
  assert.equal(catalog.skills['10'].cost.type,0);assert.equal(catalog.skills['10'].attrs.skill_cost_v[0][0],2);assert.equal(catalog.skills['10'].phys,1);
  assert.ok(catalog.factions.some(f=>f.id===0&&f.skills.includes(10)));
  for(const weapon of Object.values(catalog.weapons))assert.ok([56.25,75,240].includes(weapon.reach));
  const client=new FxPack(catalog.basicLookup,{});
  for(const weapon of Object.values(catalog.weapons)){
    const actual=client.basic(weapon.look||1,weapon.kind>=100);
    assert.equal(weapon.reach,actual.range*catalog.scale);assert.equal(!!weapon.projectile,actual.fly);
    if(weapon.projectile){const flight=client.flight(weapon.projectile.fx);assert.equal(weapon.projectile.speed,flight.speed*18*catalog.scale);assert.equal(weapon.projectile.lifetime,flight.life/18);}
  }
});
