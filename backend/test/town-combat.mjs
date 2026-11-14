import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {World} from '../../src/game/world.js';
import {docJson} from '../../tools/chuan-hoa/lib.mjs';
const main=fs.readFileSync('src/game/main.js','utf8'),start=main.indexOf('function diemQuai(zone) {'),end=main.indexOf('\n}',start)+2;
assert.ok(start>0&&end>start);
const full=docJson('assets/web/map/full/index.json'),base=docJson('assets/web/map/map.json'),mapNpcs=docJson('assets/data/mapnpcs.json');
const list=docJson('assets/data/maplist.json'),P={maps:{maps:full.maps,scale:.75},mapNpcs,maplist:list},DIEM=new Map();
const context=vm.createContext({P,DIEM,TOWN_KINDS:new Set(['thành','thôn']),diemVao:()=>[100,100]});
vm.runInContext(main.slice(start,end),context);
for(const id of [37,1,100]){
 const source=full.zones.find(z=>z.id===id)||base.zones.find(z=>z.id===id),zone={...source,m:[],boss:null};context.zone=zone;
 DIEM.set(id,[[20,20]]);
 assert.equal(vm.runInContext('diemQuai(zone)',context),null,'thôn/thành không được dùng cache điểm đặt thú để sinh quái thường');
 assert.equal(zone.m.length,0);assert.equal(zone.boss,null);assert.equal(DIEM.has(id),false);
}
context.zone={...full.zones.find(z=>z.id===53),m:[],boss:null};
assert.ok(vm.runInContext('diemQuai(zone)',context).length>0);assert.deepEqual(Array.from(context.zone.m),[31,42,43]);
assert.equal(context.zone.boss,null);
context.zone={id:9991,map:'c53',kind:'chính',m:[],lo:1,hi:5};
assert.ok(vm.runInContext('diemQuai(zone)',context).length>0);assert.ok(context.zone.m.length>0,'giữ fallback cho bãi luyện thật');
const mons=docJson('assets/data/monsters.json'),stats=docJson('assets/data/mobstats.json');
const make=zone=>Object.assign(Object.create(World.prototype),{zone,mobs:[],nextId:1,kills:0,demBoss:0,demTA:0,time:0,dev:{},hao:[0,0,0],hitLog:[],P:{mons:mons.mons,mobstats:stats,reach:mons.reach,maplist:{maps:{}},npc:{ensure(){},duration:()=>.5},audio:{npc(){},missile(){}}},text(){},setAct(n,a){n.act=a;},mapSeries:()=>0});
const bad=make({id:53,kind:'thôn',m:[42]});assert.equal(bad.spawnMob(false,0,{id:42,at:[100,100]}),null,'không tạo Hươu đốm khi thiếu dữ liệu cấp');
const native=make({id:53,kind:'thôn',m:[42]});native.P.maplist=list;
for(let i=0;i<20;i++){const deer=native.spawnMob(false,0,{id:42,at:[100,100]});assert.ok(deer.lvl>=1&&deer.lvl<=5);assert.ok(Number.isFinite(deer.hp)&&deer.hp>0&&deer.dmg.every(Number.isFinite));}
const w=make({id:140,kind:'chính',m:[42],boss:null,lo:5,hi:5});
const mob=w.spawnMob(false,0,{id:42,at:[100,100]});assert.ok(Number.isFinite(mob.hp)&&mob.hp>0);mob.aggro=true;
const hero=w.player={kind:'hero',hp:20,hpMax:213,mp:10,mpMax:41,t:0,deadT:0,target:mob};
let killed=0,dead=0,revived=0;w.onKill=()=>killed++;w.onDeath=()=>dead++;w.onRevive=()=>revived++;
w.hit(mob,hero,{v:NaN});assert.equal(hero.hp,20,'sát thương không hợp lệ không được làm hỏng máu');
w.hit(hero,mob,{v:mob.hp});assert.equal(mob.alive,false);assert.equal(mob.hp,0);assert.equal(killed,1,'quái thật vẫn chết khi đủ sát thương');
w.hit(mob,hero,{v:20});assert.equal(hero.hp,0);assert.equal(dead,1);assert.equal(hero.act,'die');
w.updateHero(1.3);assert.equal(revived,1,'máu0 phải vào luồng trọng thương/hồi sinh');
console.log('OK town spawn cache guard/no NaN creatures or damage/real mob death/player zeroHP death and revive callback');
