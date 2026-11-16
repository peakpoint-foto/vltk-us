import assert from 'node:assert/strict';
import {planPrivateDensity} from '../../src/game/private-farm-density.js';
import {PrivateFarmLifecycle} from '../../src/game/private-farm-lifecycle.js';
import {PrivateFarmStore} from '../src/private-farm-store.js';
import {World} from '../../src/game/world.js';

const distance=(a,b)=>Math.hypot(a.x-b.x,(a.y-b.y)*2);
const player={x:5000,y:5000,hp:100,hpMax:100,mp:100,mpMax:100};
function scene(){
 let spot=0;const offsets=[];
 for(let x=-550;x<=550;x+=110)for(let y=-550;y<=550;y+=110)if(Math.hypot(x,y)>=160&&Math.hypot(x,y)<=620)offsets.push([x,y/2]);
 return{hero:{slot:0},zone:{id:145},player:{...player},auto:false,map:{w:10000,h:10000,walkable:()=>true,clear:()=>true},P:{mons:{}},mobs:[],spotNear(x,y){const p=offsets[spot++%offsets.length];return[x+p[0],y+p[1]];},spawnMob(b,d,o){const m={id:o.id,x:o.at[0],y:o.at[1],alive:true,t:0};this.mobs.push(m);return m;},setAct(m,act){m.act=act;}};
}
const actor=(i,x=1000,y=1000)=>({i,x,y,present:true,hp:90,spawn:{id:`11111111-1111-4111-8111-${String(i).padStart(12,'0')}`,actorSlot:i,ta:0,boss:0}});
const w=scene(),rows=[actor(0),actor(1),actor(2),actor(3),actor(4),actor(5),actor(6),actor(7),actor(8,3760,5000),actor(9,3600,5000),actor(10,400,400)];
rows[1].spawn.ta=1;rows[2].spawn.boss=1;
w.player.target={privateActor:rows[3].spawn.id};w.mobs=[{privateActor:rows[4].spawn.id,alive:true,aggro:true,x:1000,y:1000},{privateActor:rows[5].spawn.id,alive:true,act:'attack',x:1000,y:1000},{privateActor:rows[6].spawn.id,alive:true,target:w.player,x:1000,y:1000},{privateActor:rows[7].spawn.id,alive:true,x:5000,y:5200}];
w.privateFarmViewport={x:300,y:300,w:300,h:300};
const source=structuredClone(rows),plan=planPrivateDensity(w,{capacity:12,actors:rows});
assert.deepEqual(plan.retire,[rows[0].spawn.id,rows[9].spawn.id],'compact idle actors outside the viewport must relocate before the legacy2700 cutoff');assert.deepEqual(plan.spawn.map(r=>r.i).sort((a,b)=>a-b),[0,9,11]);assert.deepEqual(rows,source,'planning cannot mutate server snapshots');
assert.ok(plan.spawn.every(r=>distance(r,w.player)>=140&&distance(r,w.player)<=620&&Object.keys(r).sort().join(',')==='i,x,y'));
assert.ok(distance(plan.spawn[0],plan.spawn[1])>=90);
for(const reject of ['walkable','clear']){const none=scene();none.map[reject]=()=>false;assert.deepEqual(planPrivateDensity(none,{capacity:1,actors:[actor(0)]}),{spawn:[],retire:[]},'no valid placement must not retire an actor');}
const edge=scene();edge.spotNear=()=>[-1,5000];assert.deepEqual(planPrivateDensity(edge,{capacity:1,actors:[]}),{spawn:[],retire:[]});edge.spotNear=()=>[NaN,5000];assert.deepEqual(planPrivateDensity(edge,{capacity:1,actors:[]}),{spawn:[],retire:[]});

// Real durable store and view: no fake source selection, retire, or replay semantics.
const owner={uid:1,slot:0,characterId:10,zone:145};let draws=0,roll=.5,lost=false;const sent=[];
const disk={rows:new Map(),async list({prefix}){return structuredClone(new Map([...this.rows].filter(([k])=>k.startsWith(prefix))));},async transaction(fn){const next=structuredClone(this.rows);await fn({put:async(k,v)=>next.set(k,structuredClone(v)),delete:async k=>next.delete(k),setAlarm:async()=>{},deleteAlarm:async()=>{}});this.rows=next;}};
const farm=new PrivateFarmStore(disk,owner,{random:()=>{draws++;return roll;}}),start=await farm.enter();
await farm.command({stream:start.stream,seq:1,spawn:Array.from({length:39},(_,i)=>({i,x:800+i*4,y:1000}))});roll=0;
await farm.command({stream:start.stream,seq:2,spawn:[{i:39,x:900,y:1000}]});roll=.5;
const meta=disk.rows.get('pve:v2:zone:145:meta');meta.bossCredit=(await farm.peek()).bossEvery;
await farm.command({stream:start.stream,seq:3,boss:{x:950,y:1000}});
disk.rows.get('pve:v2:zone:145:actor:0').hp-=7;
const world=scene();world.player.x=1000;world.player.y=1000;const saved=await farm.peek();for(const a of saved.actors)world.P.mons[a.spawn.tpl]={};
const net={_privatePosition:null,usePrivatePosition(p,o){this._privatePosition=p?{...p,slot:o}:null;},pulse:async()=>({tin:[]}),async call(method,path,body){
 if(path==='private-position')return{position:{v:1,cid:10,stream:'99999999-9999-4999-8999-999999999999',seq:0,zone:145,epoch:1}};
 const result=body.viec==='vao'?await farm.enter():await farm.command(body.packet);if(body.packet)sent.push(structuredClone(body.packet));
 if(lost){lost=false;throw Object.assign(Error('response-lost'),{net:true});}return{pve:{owner,...result}};
}};
const errors=[],life=new PrivateFarmLifecycle({net,eligible:()=>true,isCurrent:v=>v===world,onError:e=>errors.push(e.message)});assert.equal(await life.enter(world,{onPulse:()=>{}}),true);
const before=await farm.read(),identities=before.actors.map(r=>structuredClone(r.spawn)),original=world.mobs.find(m=>m.privateActor===before.actors[0].spawn.id),protectedIds=[1,2,39,40].map(i=>before.actors[i].spawn.id);
world.player.target=world.mobs.find(m=>m.privateActor===protectedIds[0]);world.mobs.find(m=>m.privateActor===protectedIds[1]).aggro=true;
world.player.x=5000;world.player.y=5000;const calls=sent.length,drawsBefore=draws;lost=true;
assert.equal(await life.tick(world,2000),false,'lost density ACK is surfaced');assert.deepEqual(errors,['response-lost']);assert.equal(world.auto,false);assert.ok(sent.at(-1).retire.length>0,'lifecycle must send atomic retire/reposition when player moves');
const committed=await farm.read();
// Failure intentionally clears target; select it again before retry to keep it protected.
world.player.target=world.mobs.find(m=>m.privateActor===protectedIds[0]);
assert.equal(await life.retry(),true);assert.deepEqual(sent[calls],sent[calls+1],'retry sends the exact committed density packet');
const after=await farm.read();assert.equal(draws,drawsBefore);assert.deepEqual(after.actors.map(r=>r.spawn),identities);assert.deepEqual(after.meta.generations,before.meta.generations);assert.deepEqual(after.budget,before.budget);assert.deepEqual(after.deaths,before.deaths);assert.deepEqual(after.actors,committed.actors);
assert.equal(after.actors[0].hp,before.actors[0].hp,'wounded normal cannot heal during relocation');assert.equal(world.mobs.find(m=>m.privateActor===original.privateActor),original,'view reuses the render entity, without a fake death');assert.equal(original.alive,true);
World.prototype.svTick.call(world,original,.016);assert.ok(distance(original,world.player)<=620);
for(const i of [1,2,39,40]){assert.equal(after.actors[i].x,before.actors[i].x);assert.equal(after.actors[i].y,before.actors[i].y);}
assert.equal(after.actors[39].spawn.ta,1);assert.equal(after.actors[40].spawn.boss,1);
const idleCalls=sent.length;await life.tick(world,4000);assert.equal(sent.length,idleCalls,'standing still must not create repeated relocation commands');
console.log('Private density: bounded placement, protected target/aggro/attack/elite/boss, wounded source identity and budget retention, real lifecycle/store/view movement and exact lost-ACK retry passed');
