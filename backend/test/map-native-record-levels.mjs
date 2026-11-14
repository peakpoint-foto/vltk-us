import assert from 'node:assert/strict';
import {World} from '../../src/game/world.js';
import {alignZoneLevels} from '../../src/game/map-levels.js';
import {docJson} from '../../tools/chuan-hoa/lib.mjs';
const list=docJson('assets/data/maplist.json'),mons=docJson('assets/data/monsters.json'),stats=docJson('assets/data/mobstats.json');
const make=id=>Object.assign(Object.create(World.prototype),{zone:{id,m:id===2?[11,12,33,34]:[3,4],boss:id===2?543:9,lo:10,hi:10},mobs:[],nextId:1,P:{mons:mons.mons,mobstats:stats,reach:mons.reach,maplist:list,npc:{ensure(){},duration:()=>.5}},mapSeries:()=>0});
for(let i=0;i<20;i++)assert.equal(make(2).spawnMob(false,0,{id:34,at:[400,400]}).lvl,15,'Linh Miêu Hoa Sơn phải cấp15 theo region_s');
assert.equal(make(2).spawnMob(true,0,{id:543,at:[400,400]}).lvl,90,'Thác Nhĩ Hán nguồn cấp90, không dùng khoảng bãi10–20');
assert.equal(make(2).spawnMob(false,0,{id:34,lvl:27,at:[400,400]}).lvl,27,'giữ override encounter rõ ràng');
for(const id of [3,4,9])for(let i=0;i<40;i++){
 const mob=make(145).spawnMob(id===9,0,{id,at:[400,400]});
 assert.ok(list.maps[145].spawnLevels[id].some(([lv])=>lv===mob.lvl));
}
const zones=[{id:2,kind:'chính',lo:10,hi:20},{id:145,kind:'phụ',lo:30,hi:40}];alignZoneLevels(zones,list);
assert.deepEqual(zones.map(z=>[z.lo,z.hi]),[[10,20],[31,39]]);
const {capQuaiNguon}=await import('../src/map-native-levels.js');
assert.equal(capQuaiNguon(2,34,199,0),15);assert.equal(capQuaiNguon(2,543,10,1),90);
assert.equal(capQuaiNguon(145,3,30,0),31);assert.equal(capQuaiNguon(145,3,200,0),39);
assert.equal(capQuaiNguon(2,34,27,3),null,'Sát thủ có cấp riêng');assert.equal(capQuaiNguon(19,11,99,0),null);
console.log('OK native record levels: Hoa Son Linh Mieu15/Thac Nhi Han90, Tuyet Bao source population, server normalization and UI range');
