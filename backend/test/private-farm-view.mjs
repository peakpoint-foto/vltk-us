import assert from 'node:assert/strict';
import {World} from '../../src/game/world.js';
import * as module from '../../src/game/private-farm-view.js';
const owner={uid:1,slot:0,characterId:10,zone:145},stream='11111111-1111-4111-8111-111111111111';
const row=(i=0)=>({i,hp:50,x:100,y:100,present:true,spawn:{id:`22222222-2222-4222-8222-${String(i).padStart(12,'0')}`,uid:1,slot:0,characterId:10,zone:145,actorSlot:i,generation:1,tpl:5,lvl:20,se:3,ta:1,boss:0,hpMax:100}});
function fixture(){const hero={},w={hero,zone:{id:145},map:{w:1000,h:1000},P:{mons:{5:{}}},mobs:[{alive:true},{dummy:true,alive:true}],player:{},spawnMob(b,dist,opt){const m={id:opt.id,lvl:opt.lvl,series:opt.series,x:opt.at[0],y:opt.at[1],hp:999,hpMax:999,alive:true,boss:b};this.mobs.push(m);return m;},setAct(m,a){m.act=a;}};return{w,v:new module.PrivateFarmView(w,owner)};}
const snapshot=(ack=0,actors=[row()])=>({owner,stream,ack,capacity:40,actors});
const {w,v}=fixture();assert.equal(v.apply(snapshot()),true);assert.equal(w.mobs.length,2);const m=w.mobs.find(m=>m.privateActor);assert.equal(m.hp,50);assert.equal(m.hpMax,100);assert.equal(m.lvl,20);assert.equal(m.series,3);assert.equal(m.ta,true);assert.equal(m.sv,1);assert.equal(w.privateFarmView,true);
m.x=130;assert.equal(v.apply(snapshot()),false);assert.equal(m.x,130,'duplicate snapshot cannot reset presentation movement');
const injured=row();injured.hp=12;v.apply(snapshot(1,[injured]));assert.equal(m.hp,12);assert.equal(w.mobs.find(a=>a.privateActor),m,'same UUID preserves render entity');
for(const mutate of [s=>s.owner={...owner,characterId:11},s=>s.stream='33333333-3333-4333-8333-333333333333',s=>s.ack=0,s=>s.actors[0].spawn.tpl=999,s=>s.actors[0].hp=101,s=>s.actors[0].spawn.se=5,s=>s.actors.push(structuredClone(s.actors[0])),s=>s.actors[0].spawn.generation=2,s=>s.actors[0].spawn.lvl=21,s=>s.actors[0].spawn.boss=1,s=>{s.actors[0].i=1;s.actors[0].spawn.actorSlot=1;},s=>s.capacity=41]){const s=snapshot(2);mutate(s);assert.throws(()=>v.apply(s),/private-view/);assert.equal(m.hp,12,'bad entire snapshot cannot partially mutate scene');}
v.apply(snapshot(2,[]));assert.equal(m.alive,false);assert.equal(m.hp,0);assert.equal(m.act,'die');assert.equal(w.mobs.some(m=>m.dummy),true,'training objects remain');
const swapped=fixture();swapped.w.hero={};assert.throws(()=>swapped.v.apply(snapshot()),/private-view/);
const far=fixture(),normal=row();normal.spawn.ta=0;far.v.apply(snapshot(0,[normal]));const managed=far.w.mobs.find(m=>m.privateActor);far.w.player.x=10000;far.w.player.y=10000;World.prototype.boQuaiXa.call(far.w);assert.ok(far.w.mobs.includes(managed),'local far-culling cannot lose a server actor');
v.close();assert.throws(()=>v.apply(snapshot(3)),/private-view/);
console.log('Private view: owner/World/stream/ack guards, full snapshot validation, source template/level/series/HP, entity identity and removal passed');
