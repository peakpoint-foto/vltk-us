import assert from 'node:assert/strict';
import test from 'node:test';
import {heroDamage} from '../../src/game/rules.js';
import {vaCastProfile} from '../src/va-cast.js';
const load=()=>import('../src/va-combat-stats.js');
const hero=()=>({sex:'m',series:0,fac:0,lvl:60,start:{str:35,dex:25,vit:25,eng:15},attr:{},skills:{},equip:{}});
test('server combat snapshots use active equipment lines and shared client stat formulas without appearance or duplicate slots',async()=>{
  const {vaCombatStats}=await load(),h=hero();h.equip.Weapon={u:1,k:'meleeweapon:1',s:0,d:[['addfiredamage_v',50],['attackspeed_v',100]]};
  const before=structuredClone(h),normal=vaCombatStats(h).stats;
  assert.equal(normal.elem.fire,50);assert.equal(normal.atkSpeed,0,'hidden second line is inactive without its element activation');
  h.series=4;assert.equal(vaCombatStats(h).stats.atkSpeed,100);h.series=0;assert.deepEqual(h,before);
  assert.deepEqual(vaCombatStats({...h,ranged:true,looks:{weapon:20}}).stats.dmg,normal.dmg);
  const pinned=vaCastProfile(h,0).stats;assert.equal(pinned.elem.fire,50);assert.equal(pinned.atkSpeed,0);
  h.equip.Cloth={u:2,k:'armor:1',d:[]};h.equip.Ring1={u:2,k:'ring:1',d:[['lifemax_v',9999]]};
  assert.ok(vaCombatStats(h).stats.hpMax<9999);h.equip.Weapon.ben=0;assert.equal(vaCombatStats(h).stats.elem.fire,0);
});
test('permanent skills obey school and level while client-declared buffs do not become server effects',async()=>{
  const {vaCombatStats}=await load(),h=hero();h.fac=2;h.series=1;h.lvl=100;h.skills={48:1};
  assert.ok(vaCombatStats(h).stats.atkSpeed>0);assert.equal(vaCombatStats({...h,lvl:1}).stats.atkSpeed,0);
  assert.equal(vaCombatStats({...h,fac:0}).stats.atkSpeed,0);
  const bare=vaCombatStats(hero()).stats;
  assert.deepEqual(vaCombatStats({...hero(),buff:{attack:9999},srv:{bua:[[48,20]]}}).stats,bare);
  assert.throws(()=>vaCombatStats({...hero(),equip:{Weapon:{k:'unknown'}}}),/pve-combat-stats/);
  assert.throws(()=>vaCombatStats({...hero(),equip:{Cloth:{k:'armor:1',d:[['lifemax_v',NaN]]}}}),/pve-combat-stats/);
});
test('target defense and resistance are native and supplied combat rolls are local to each invocation',async()=>{
  const {vaTargetStats}=await load(),m=vaTargetStats({tpl:975,lvl:75,series:0,boss:0});
  assert.ok(m.def>=0);assert.ok(Number.isFinite(m.res.phys));assert.equal(m.radius,16);
  assert.throws(()=>vaTargetStats({tpl:999999,lvl:75,series:0}),/pve-target-stats/);
  const p={dmg:[10,20],ar:100,elem:{}},target={def:100,res:{phys:0},series:0};
  assert.equal(heroDamage(p,target,()=>0).v,10);assert.equal(heroDamage(p,target,()=>.99).miss,true);
});

test('legacy numeric strings cannot concatenate attributes into inflated combat stats',async()=>{
  const {vaCombatStats}=await load(),h=hero();h.attr={str:100};
  const normal=vaCombatStats(h).stats;
  assert.deepEqual(vaCombatStats({...h,attr:{str:'100'}}).stats,normal);
  assert.deepEqual(vaCombatStats({...h,start:{str:'35',dex:'25',vit:'25',eng:'15'},lvl:'60'}).stats,normal);
  for(const value of [[],{},true,'',-1,NaN,Infinity,1.5])assert.throws(()=>vaCombatStats({...h,attr:{str:value}}),/pve-combat-stats/);
});
