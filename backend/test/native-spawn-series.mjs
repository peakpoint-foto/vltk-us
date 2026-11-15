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
const {sinhQuaiNguon}=await import('../src/native-spawns.js');
const cfg=list.maps[145].nativeSpawns;
assert.equal(pickNativeSpawn(cfg,3,()=>0).series,1);assert.equal(pickNativeSpawn(cfg,3,()=>.1999).series,1);
assert.equal(pickNativeSpawn(cfg,3,()=>.2).series,2);assert.equal(pickNativeSpawn(cfg,3,()=>.9999).series,2);
assert.equal(nativeSpawnAllowed(cfg,3,31,0),false);assert.equal(nativeSpawnAllowed(cfg,3,31,1),true);
const h=list.maps[2].nativeSpawns;
for(const r of [0,.5,.9999])assert.deepEqual(pickNativeSpawn(h,34,()=>r),{level:15,series:2});
assert.equal(nativeSpawnAllowed(h,34,15,0),false);
assert.equal(nativeSpawnAllowed(h,34,15,2.5),false);assert.equal(nativeSpawnAllowed(h,34,15.5,2),false);
assert.equal(pickNativeSpawn(null,34),null);assert.equal(nativeSpawnAllowed(h,99999,15,2),null);
for(const weights of [[0,0,0,0,0],[0,0,1,0,0]])assert.equal(pickNativeSpawn({...h,autoSeries:weights},34,()=>.9).series,0,'engine tổng trọng số<=1 trả hệ0');
const source=docJson('docs/CHUAN-HOA/map-native-spawn-records.json'),server=docJson('backend/src/native-spawns.json');
assert.equal(Object.keys(server.maps).length,39);assert.deepEqual(source.missingMaps,[]);
let profiles=0;
for(const[zone,config]of Object.entries(server.maps)){
 assert.deepEqual(list.maps[zone].nativeSpawns,config);
 for(const[tpl,rows]of Object.entries(config.records)){
  assert.deepEqual(rows,source.maps[zone].records[tpl]);
  const total=rows.reduce((n,r)=>n+r[2],0);let offset=0;
  for(const[level,series,count]of rows){
   const raw={...config,autoLevel:null,autoSeries:null};
   assert.deepEqual(pickNativeSpawn(raw,tpl,()=>(offset+.25)/total),{level,series});
   assert.deepEqual(pickNativeSpawn(raw,tpl,()=>(offset+count-.5)/total),{level,series});offset+=count;
  }
  for(const r of [0,.1999,.2,.5,.9999]){const m=pickNativeSpawn(config,tpl,()=>r);assert.equal(nativeSpawnAllowed(config,tpl,m.level,m.series),true);}
  profiles++;
 }
}
assert.ok(profiles>100);
assert.equal(make(145).spawnMob(false,0,{id:3,lvl:80,series:4,at:[400,400]}).series,4,'giữ override producer encounter');
const {QUAI_CHUNG}=await import('../src/phong/quai-chung.js'),old=Math.random;
try{
 for(const random of [0,.2,.9999]){
  Math.random=()=>random;const q={seq:0,mobs:new Map(),chu:'NativeSeries',bossCredit:250},sock={ten:'NativeSeries',zone:145},ph={qc:new Map([[145,q]]),socks:new Set(),env:{}};
  QUAI_CHUNG.sinh(ph,145,[[3,199,4,1,400,400,0,0]],sock);
  // Map 145 ngoài QC_ENABLED_ZONES: phải bị từ chối; chuỗi hệ vẫn kiểm bằng nguồn native bên dưới.
  assert.equal(q.mobs.size,0,'map145: bãi ngoài policy phải bị từ chối');
  const mau=sinhQuaiNguon(145,3,()=>random);assert.equal(mau.series,random<.2?1:2);assert.ok(nativeSpawnAllowed(cfg,3,mau.level,mau.series));
 }
}finally{Math.random=old;}
console.log(`OK native spawn series: 39 maps/${profiles} profiles/source row boundaries/TuyetBao20/80/HoaSon joint pairs/shared spawns/explicit encounters`);
