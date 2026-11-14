import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as sync from '../../src/game/resource-sync.js';
assert.equal(typeof sync.initializeMana,'function','map entry needs saved server mana before the first pulse');
const saved=(mp=0,rev=3)=>({srv:{mau:{mp},privateMana:{v:1,cid:10,rev,max:140}}});
const world=hero=>({hero,player:{hp:100,mp:140,mpMax:140}});
for(const mp of [0,18.25,140]){
 const h=saved(mp),w=world(h);
 assert.equal(sync.initializeMana(h,w,10),true);assert.equal(w.player.mp,mp);assert.equal(w.player.mpMax,140);
 w.player.mp=0;assert.equal(sync.initializeMana(h,w,10),false);assert.equal(w.player.mp,0,'same World initialization cannot refund prediction');
}
const h=saved(118),w=world(h);sync.initializeMana(h,w,10);
w.player.mp=110.25;
const next=world(h);assert.equal(sync.initializeMana(h,next,10,w),true);assert.equal(next.player.mp,110.25,'travel keeps current prediction rather than refunding to saved balance');
assert.equal(sync.applyManaSnapshot(h,next,10,{v:1,cid:10,rev:3,mp:118,mpMax:140}),false,'same revision cannot refund carried prediction');
next.player.mp=0;const zero=world(h);sync.initializeMana(h,zero,10,next);assert.equal(zero.player.mp,0,'zero survives travel');
sync.applyManaSnapshot(h,zero,10,{v:1,cid:10,rev:4,mp:90,mpMax:180});
const reentered=world(h);sync.initializeMana(h,reentered,10);assert.equal(reentered.player.mp,90);assert.equal(reentered.player.mpMax,180,'latest accepted snapshot wins over stale saved hero');
h.srv.privateMana.rev=5;h.srv.mau.mp=42.5;
const newer=world(h);sync.initializeMana(h,newer,10,reentered);assert.equal(newer.player.mp,42.5,'newer saved authority wins over previous world prediction');assert.equal(newer.player.mpMax,140);
for(const mutate of [q=>q.srv.privateMana.cid=11,q=>q.srv.privateMana.v=2,q=>q.srv.privateMana.rev=0,q=>q.srv.privateMana.max=0,q=>q.srv.mau.mp=NaN,q=>q.srv.mau.mp=141]){
 const bad=saved(10);mutate(bad);const bw=world(bad);assert.equal(sync.initializeMana(bad,bw,10),false);assert.equal(bw.player.mp,140,'invalid saved state is not applied');
}
const legacy={srv:{mau:{mp:0}}},lw=world(legacy);assert.equal(sync.initializeMana(legacy,lw,10),false);assert.equal(lw.player.mp,140,'unmanaged entry follows existing native path');
const wrong=world({});assert.equal(sync.initializeMana(h,wrong,10),false);assert.equal(sync.initializeMana(h,world(h),undefined),false);
const stranger=saved(9),sw=world(stranger);sync.initializeMana(stranger,sw,10,zero);assert.equal(sw.player.mp,9,'another hero cannot carry the previous character balance');
const main=fs.readFileSync(new URL('../../src/game/main.js',import.meta.url),'utf8'),load=main.slice(main.indexOf('async function loadZone('),main.indexOf('function townZone('));
assert.ok(load.includes('initializeMana(hero,w,pending.uong.cid,world)'),'actual map entry must hydrate managed MP');
assert.ok(load.indexOf('initializeMana(hero,w,pending.uong.cid,world)')<load.indexOf('world = w;'),'carry the outgoing World before publishing the new one');
console.log('Managed map entry: saved zero/fractional mana, travel predictions, revision order, identity, malformed state and legacy isolation passed');
