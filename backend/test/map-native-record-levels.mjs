import assert from 'node:assert/strict';
import {World} from '../../src/game/world.js';
import {alignZoneLevels} from '../../src/game/map-levels.js';
import {docJson} from '../../tools/chuan-hoa/lib.mjs';
import {pickRecordLevel} from '../../src/game/spawn-levels.js';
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
const {capQuaiNguon,chonCapQuaiNguon}=await import('../src/map-native-levels.js');
assert.equal(capQuaiNguon(2,34,199,0),15);assert.equal(capQuaiNguon(2,543,10,1),90);
assert.equal(capQuaiNguon(145,3,30,0),31);assert.equal(capQuaiNguon(145,3,200,0),39);
assert.equal(capQuaiNguon(2,34,27,3),null,'Sát thủ có cấp riêng');assert.equal(capQuaiNguon(19,11,99,0),null);
const {QUAI_CHUNG}=await import('../src/phong/quai-chung.js');
const server=docJson('backend/src/map-native-levels.json');
for(const[zone,profiles]of Object.entries(server.maps))for(const[tpl,rows]of Object.entries(profiles)){
 assert.deepEqual(list.maps[zone].spawnLevels[tpl],rows);
 const total=rows.reduce((n,[,count])=>n+count,0);let offset=0;
 for(const[lv,count]of rows){
  assert.equal(pickRecordLevel(rows,()=>offset/total),lv);
  assert.equal(pickRecordLevel(rows,()=>(offset+count-.5)/total),lv);offset+=count;
 }
}
for(const[zone,tpl,boss,expected]of [[2,34,0,15],[2,543,1,90]]){
 const q={seq:0,mobs:new Map(),chu:'NativeLevel',bossCredit:250},sock={ten:'NativeLevel',zone},ph={qc:new Map([[zone,q]]),socks:new Set(),env:{}};
 QUAI_CHUNG.sinh(ph,zone,[[tpl,1,0,1,400,400,boss,0]],sock);
 // Zone 2 ngoài QC_ENABLED_ZONES: phải bị từ chối; cấp nguồn vẫn là cấp server dùng khi bãi mở.
 assert.equal(q.mobs.size,0,`map${zone}: bãi ngoài policy phải bị từ chối`);
 assert.equal(chonCapQuaiNguon(zone,tpl,()=>0.5),expected,`map${zone}/tpl${tpl}: cấp record phải là cấp server dùng`);
}
{
 const valid={u:2,tpl:543,lvl:90,se:0,boss:1,hp:123,hpMax:1000},q={seq:2,mobs:new Map([[1,{u:1,tpl:543,lvl:15,se:0,boss:1}],[2,valid]]),bossCredit:0};
 const grants=new Map([['earned',{kn:50}]]),ph={qc:new Map([[2,q]]),qcCho:grants,socks:new Set(),env:{}};
 QUAI_CHUNG.lay(ph,2);assert.deepEqual([...q.mobs.keys()],[2]);assert.equal(q.mobs.get(2),valid);assert.equal(q.bossCredit,250);assert.equal(ph.qcCho,grants);
 QUAI_CHUNG.lay(ph,2);assert.equal(q.bossCredit,250,'dọn quái cũ không hoàn credit lần hai');
}
console.log('OK native record levels: Hoa Son Linh Mieu15/Thac Nhi Han90, Tuyet Bao source population, server normalization and UI range');
