import assert from 'node:assert/strict';
import {QUAI_CHUNG as QC} from '../src/phong/quai-chung.js';
import {rollNativeElite} from '../src/native-elite-spawns.js';
import SOURCE from '../src/native-elite-spawns.json';
import {iniPc,docJson} from '../../tools/chuan-hoa/lib.mjs';
const native=iniPc('settings/maplist.ini').List,profiles=docJson('backend/src/quai-chung-config.json').zones;
for(const[id,p]of Object.entries(SOURCE.maps)){assert.equal(p.rate,+native[id+'_AutoGoldenNpc']||0);assert.equal(p.type,+native[id+'_GoldenType']||0);}
assert.equal(Object.keys(SOURCE.maps).length,Object.keys(profiles).length);
for(const[id,rate]of [[2,1],[319,2000],[42,3000],[341,1000000]]){
 assert.equal(rollNativeElite(id,()=>0),1);assert.equal(rollNativeElite(id,()=>(rate-1)/1000000),1);
 if(rate<1000000)assert.equal(rollNativeElite(id,()=>rate/1000000),0);
}
assert.equal(rollNativeElite(336,()=>{throw Error('disabled map must not draw');}),0);
const sock={ten:'Owner',tk:'account',uid:1,o:0,characterId:1,zone:319,lvl:75,lootLuck:0,chiso:{dmg:[10000000,10000000]},ws:{send(){}}},ph={env:{},socks:new Set([sock])};
const q=QC.lay(ph,319);q.chu=sock.ten;
const spawn=()=>QC.sinh(ph,319,[[588,199,4,1,400,400,0,0]],sock),old=Math.random;let draws=0;
try{
 Math.random=()=>{draws++;return .999999;};spawn();assert.equal(q.mobs.size,1);const normal=[...q.mobs.values()][0];assert.equal(normal.ta,0);const slot=normal.eliteSlot;
 Math.random=()=>0;
 for(let i=0;i<30;i++){QC.bo(ph,319,[...q.mobs.keys()],sock);spawn();}
 assert.equal([...q.mobs.values()][0].eliteSlot,slot);assert.equal([...q.mobs.values()][0].ta,0,'normal replacement reuses its ticket');
 Math.random=()=>0;const target=[...q.mobs.keys()][0];QC.dam(ph,sock,319,{d:[[target,1]]});assert.equal(q.mobs.size,0);spawn();
 const elite=[...q.mobs.values()][0];assert.equal(elite.ta,1);assert.equal(q.eliteSlots[elite.eliteSlot],1);
 QC.bo(ph,319,[elite.u],sock);assert.equal(q.mobs.size,1,'host cannot erase elite');
 assert.ok(QC.trangThai(q,319).q[0][8]);
}finally{Math.random=old;}
console.log('Native shared elite chance and persistent anti-reroll slots checked');
