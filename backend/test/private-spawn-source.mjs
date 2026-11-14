import assert from 'node:assert/strict';
import {createPrivateSpawn,pickPrivateTemplate} from '../src/private-spawn.js';
import SOURCE from '../src/private-farm-source.json';
import NATIVE from '../src/native-spawns.json';
import {nativeSpawnAllowed} from '../../src/game/native-spawn.js';
import {mauQuai} from '../src/mobhp.js';
import {docJson,bangPc} from '../../tools/chuan-hoa/lib.mjs';
const zones=docJson('assets/web/map/map.json').zones.filter(z=>['chính','phụ'].includes(z.kind)&&!z.chiThuyen&&z.m?.length),gold=bangPc('settings/npc/npcgoldtemplate.txt').rows;
assert.equal(Object.keys(SOURCE.maps).length,38);
const owner={uid:1,slot:0,characterId:10};let snapshots=0;
for(const z of zones){
 const config=SOURCE.maps[z.id];assert.ok(config);assert.equal(config.capacity,40);const ml=docJson('assets/data/maplist.json').maps[z.id];assert.equal(config.entryLevel,(ml.autoLevel||ml.sourceLevelRange)[0]);
 let at=0;
 for(const [tpl,weight] of config.normal){
  const sourceWeight=NATIVE.maps[z.id].records[tpl].reduce((n,r)=>n+r[2],0);assert.equal(weight,sourceWeight);
  const total=config.normal.reduce((n,r)=>n+r[1],0);
  assert.equal(pickPrivateTemplate(z.id,()=>(at+.125)/total),tpl);assert.equal(pickPrivateTemplate(z.id,()=>(at+weight-.125)/total),tpl);at+=weight;
 }
 for(const value of [0,.25,.75,.999999]){
  const a=createPrivateSpawn(owner,z.id,0,1,()=>value);assert.ok(Object.isFrozen(a));assert.ok(a.id.length>=32);
  assert.equal(a.uid,1);assert.equal(a.characterId,10);assert.equal(a.slot,0);assert.equal(a.zone,z.id);assert.equal(a.generation,1);
  assert.equal(nativeSpawnAllowed(NATIVE.maps[z.id],a.tpl,a.lvl,a.se),true);
  assert.equal(a.hpMax,Math.max(1,Math.trunc(mauQuai(a.tpl,a.se,a.lvl)*(a.ta?Number(gold[config.golden.type-1].Life)/100:1))));
  assert.equal(a.hp,a.hpMax);assert.ok(Number.isSafeInteger(a.hp)&&a.hp>0);snapshots++;
 }
}
assert.throws(()=>createPrivateSpawn({...owner,uid:0},145,0,1));
assert.throws(()=>createPrivateSpawn(owner,53,0,1),'cities cannot mint ordinary training actors');
assert.throws(()=>createPrivateSpawn(owner,3360,0,1),'boat-only map has its own producer');
assert.throws(()=>createPrivateSpawn(owner,145,40,1));assert.throws(()=>createPrivateSpawn(owner,145,0,0));
assert.throws(()=>createPrivateSpawn(owner,145,0,1,()=>1));assert.throws(()=>createPrivateSpawn(owner,145,0,1,()=>NaN));
const a=createPrivateSpawn({...owner,tpl:99999,lvl:199,se:4,ta:1,hpMax:1},145,0,1,()=>.5);
assert.notEqual(a.tpl,99999);assert.notEqual(a.lvl,199);assert.notEqual(a.hpMax,1);
assert.notEqual(a.id,createPrivateSpawn(owner,145,0,1,()=>.5).id);
console.log('Private spawn foundation: '+snapshots+' source snapshots across38maps, weighted template boundaries, owner/cap/generation and immutable finite HP checked; gameplay not activated');
