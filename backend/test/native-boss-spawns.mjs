import assert from 'node:assert/strict';
import {World} from '../../src/game/world.js';
import {docJson} from '../../tools/chuan-hoa/lib.mjs';
import {QUAI_CHUNG} from '../src/phong/quai-chung.js';
import {capQuaiNguon} from '../src/map-native-levels.js';
const list=docJson('assets/data/maplist.json'),mons=docJson('assets/data/monsters.json'),stats=docJson('assets/data/mobstats.json');
for(const[zone,tpl,series]of [[19,568,2],[224,567,2],[225,566,0],[226,563,3],[227,565,3]]){
 const w=Object.assign(Object.create(World.prototype),{zone:{id:zone,lo:10,hi:20,m:[tpl],boss:tpl},mobs:[],nextId:1,P:{maplist:list,mons:mons.mons,mobstats:stats,reach:mons.reach,npc:{ensure(){},duration:()=>.5}},mapSeries:()=>4});
 const m=w.spawnMob(true,0,{id:tpl,at:[400,400]});assert.equal(m.lvl,95,'Boss Lua có cấp95 riêng, không dùng autoLevel của bãi');assert.equal(m.series,series);
 const q={seq:0,mobs:new Map(),chu:'NativeBoss',bossCredit:250},sock={ten:'NativeBoss',zone},ph={qc:new Map([[zone,q]]),socks:new Set(),env:{}};
 QUAI_CHUNG.sinh(ph,zone,[[tpl,1,4,1,400,400,1,0]],sock);
 const shared=[...q.mobs.values()][0];assert.equal(shared?.lvl,95);assert.equal(shared.se,series);
 assert.equal(capQuaiNguon(zone,tpl,1,1),95);assert.equal(capQuaiNguon(zone,tpl,1,0),95);
 assert.equal(capQuaiNguon(zone,tpl,1,3),null,'producer Sát thủ có cấp riêng');
}
const {sourceBossSpawns}=await import('../../tools/chuan-hoa/boss-map-nguon.mjs');
const source=sourceBossSpawns();assert.equal(source.entries.length,5);
for(const row of source.entries)assert.deepEqual(list.maps[row.map].nativeSpawns.dynamic[row.tpl],row);
assert.deepEqual(list.maps[140].nativeSpawns.unsupported,[31],'không gán nguồn giả cho Kim Miêu');
console.log('OK five Lua boss prototypes keep level95/explicit series in World/shared/server normalization; unsupported Kim Mieu retained separately');
