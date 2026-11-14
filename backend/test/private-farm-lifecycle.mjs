import assert from 'node:assert/strict';
import fs from 'node:fs';
import {PrivateFarmLifecycle} from '../../src/game/private-farm-lifecycle.js';
const uuid=n=>`11111111-1111-4111-8111-${String(n).padStart(12,'0')}`;
function fixture(){
 const hero={slot:0},calls=[],errors=[];let current,stream=0,seq=0,actors=[],gens=[0,0];
 const owner={uid:1,slot:0,characterId:10,zone:145},snapshot=()=>({owner,stream:uuid(stream),ack:seq,capacity:2,actors:structuredClone(actors)});
 const net={_privatePosition:null,async pulse(o,s){calls.push(['pulse',s.zone]);return{tin:[]};},usePrivatePosition(p,o){this._privatePosition={...p,slot:o};},async call(method,path,body){calls.push([path,body]);if(path==='private-position')return{position:{v:1,cid:10,stream:uuid(900),seq:0,zone:145,epoch:1}};if(body.viec==='vao'){stream++;seq=0;return{pve:snapshot()};}seq=body.packet.seq;for(const p of body.packet.spawn||[]){gens[p.i]++;actors.push({...p,hp:100,present:true,spawn:{id:uuid(100+p.i+gens[p.i]*10),actorSlot:p.i,generation:gens[p.i],uid:1,slot:0,characterId:10,zone:145,tpl:5,lvl:20,se:3,ta:0,hpMax:100}});}return{pve:snapshot()};}};
 function world(zone=145){let spot=0;return{hero,zone:{id:zone},map:{w:1000,h:1000,walkable:()=>true},P:{mons:{5:{}}},player:{hp:100,x:100,y:100},mobs:[{alive:true},{dummy:true,alive:true}],auto:true,spotNear:()=>[250+spot++*150,200],setAct(m,a){m.act=a;},spawnMob(b,d,o){const m={id:o.id,lvl:o.lvl,series:o.series,x:o.at[0],y:o.at[1],alive:true};this.mobs.push(m);return m;}};}
 const life=new PrivateFarmLifecycle({net,eligible:w=>w.zone.id===145,isCurrent:w=>w===current,onError:e=>errors.push(e.message)});
 return{hero,net,life,calls,errors,world,set:w=>current=w,remove:()=>actors.shift(),snapshot};
}
const f=fixture(),w=f.world();f.set(w);assert.equal(await f.life.enter(w,{onPulse:()=>{}}),true);assert.equal(w.mobs.filter(m=>m.privateActor).length,2);assert.ok(w.mobs.some(m=>m.dummy));assert.equal(w.auto,true);assert.equal(f.calls.filter(c=>c[0]==='private-position').length,1);
const copy=f.life.client.snapshot;copy.actors.length=0;assert.equal(f.life.client.snapshot.actors.length,2,'public snapshots cannot mutate session state');
f.remove();await f.life.client.submit({hits:[]});await f.life.tick(w,2000);assert.equal(f.life.client.snapshot.actors.length,2,'dead missing slot is refilled via server command');
f.life.leave(w);assert.equal(w.onPrivateAttack,undefined);assert.equal(w.auto,false);const city=f.world(53);f.set(city);const before=f.calls.length;assert.equal(await f.life.enter(city,{onPulse:()=>{}}),false);assert.equal(f.calls.length,before,'city NPC/wildlife has no private calls');assert.equal(city.mobs.length,2);
const back=f.world();f.set(back);assert.equal(await f.life.enter(back,{onPulse:()=>{}}),true);assert.equal(f.calls.filter(c=>c[0]==='private-position').length,1,'same hero reuses existing position cursor across maps');
const raced=fixture(),a=raced.world(),b=raced.world(),original=raced.net.call.bind(raced.net);let release;
raced.net.call=async(...args)=>{if(args[1]==='private-farm'&&!release)return new Promise(r=>release=()=>original(...args).then(r));return original(...args);};raced.set(a);const pending=raced.life.enter(a,{onPulse:()=>{}});await new Promise(r=>setImmediate(r));raced.life.leave(a);raced.set(b);assert.equal(await raced.life.enter(b,{onPulse:()=>{}}),true);release();assert.equal(await pending,false,'departed World response cannot attach its view/bridge');assert.equal(a.onPrivateAttack,undefined);assert.deepEqual(raced.errors,[]);
const main=fs.readFileSync(new URL('../../src/game/main.js',import.meta.url),'utf8');assert.ok(main.includes('Net.privateFarmLifecycle?.leave(world)'));assert.ok(main.includes('Net.privateFarmLifecycle?.enter(w,'));assert.ok(main.includes('Net.privateFarmLifecycle?.tick(w)'));
console.log('Opt-in private lifecycle: epoch handshake, server pool/refill, immutable snapshots, city isolation, same-hero cursor reuse and stale-World cancellation passed');
