import assert from 'node:assert/strict';
import {World} from '../../src/game/world.js';
import {docJson} from '../../tools/chuan-hoa/lib.mjs';
const list=docJson('assets/data/maplist.json'),mons=docJson('assets/data/monsters.json'),stats=docJson('assets/data/mobstats.json');
const make=zone=>Object.assign(Object.create(World.prototype),{zone:{id:zone,lo:30,hi:40,m:[3]},mobs:[],nextId:1,P:{mons:mons.mons,mobstats:stats,reach:mons.reach,maplist:list,npc:{ensure(){},duration:()=>.5}},mapSeries:()=>4});
for(let i=0;i<30;i++){
 const mob=make(145).spawnMob(false,0,{id:3,at:[400,400]});
 assert.ok([1,2].includes(mob.series),'Tuyết Báo145 phải Mộc20%/Thủy80%, không cố định theo template3 hệHỏa');
}
const {pickNativeSpawn,nativeSpawnAllowed}=await import('../../src/game/native-spawn.js');
const cfg=list.maps[145].nativeSpawns;
assert.equal(pickNativeSpawn(cfg,3,()=>0).series,1);assert.equal(pickNativeSpawn(cfg,3,()=>.1999).series,1);
assert.equal(pickNativeSpawn(cfg,3,()=>.2).series,2);assert.equal(pickNativeSpawn(cfg,3,()=>.9999).series,2);
assert.equal(nativeSpawnAllowed(cfg,3,31,0),false);assert.equal(nativeSpawnAllowed(cfg,3,31,1),true);
const h=list.maps[2].nativeSpawns;
for(const r of [0,.5,.9999])assert.deepEqual(pickNativeSpawn(h,34,()=>r),{level:15,series:2});
assert.equal(nativeSpawnAllowed(h,34,15,0),false);
assert.equal(make(145).spawnMob(false,0,{id:3,lvl:80,series:4,at:[400,400]}).series,4,'giữ override producer encounter');
const {QUAI_CHUNG}=await import('../src/phong/quai-chung.js'),old=Math.random;
try{
 for(const random of [0,.2,.9999]){
  Math.random=()=>random;const q={seq:0,mobs:new Map(),chu:'NativeSeries',bossCredit:250},sock={ten:'NativeSeries',zone:145},ph={qc:new Map([[145,q]]),socks:new Set(),env:{}};
  QUAI_CHUNG.sinh(ph,145,[[3,199,4,1,400,400,0,0]],sock);
  const mob=[...q.mobs.values()][0];assert.equal(mob.se,random<.2?1:2);assert.ok(nativeSpawnAllowed(cfg,3,mob.lvl,mob.se));
 }
}finally{Math.random=old;}
console.log('OK native spawn series: TuyetBao20/80, HoaSon joint level/series, authoritative shared spawns and explicit encounters');
