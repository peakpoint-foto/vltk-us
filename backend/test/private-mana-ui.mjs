import assert from 'node:assert/strict';
import fs from 'node:fs';
import {applyResourceReply} from '../../src/game/resource-sync.js';
const hero={srv:{}},world={hero,player:{hp:100,hpMax:100,mp:80,mpMax:100}},s=(rev,mp=50,cid=10)=>({v:1,cid,rev,mp,mpMax:100});
assert.equal(applyResourceReply(hero,world,10,{mana:s(2)}),true);assert.equal(world.player.mp,50);
world.player.mp=40;assert.equal(applyResourceReply(hero,world,10,{mana:s(2)}),false);assert.equal(world.player.mp,40,'replayed snapshot cannot erase a newer local prediction');
assert.equal(applyResourceReply(hero,world,10,{mana:s(1,99)}),false);assert.equal(world.player.mp,40);
assert.equal(applyResourceReply(hero,world,10,{mana:s(3,35)}),true);assert.equal(world.player.mp,35);
applyResourceReply(hero,world,10,{hp:{hp:90,hpMax:100,mp:99,mpMax:100},mana:s(1,99)});assert.equal(world.player.hp,90);assert.equal(world.player.mp,35,'an old full HP reply cannot bypass the mana revision guard');
applyResourceReply(hero,world,10,{hp:{hp:80,hpMax:100,mp:99,mpMax:100}});assert.equal(world.player.mp,35,'legacy in-flight reply cannot override established mana authority');
hero.srv.privateMana={cid:10,rev:5};assert.equal(applyResourceReply(hero,world,10,{mana:s(4,99)}),false);
assert.equal(applyResourceReply(hero,world,10,{mana:s(6,20,11)}),false);assert.equal(world.player.mp,35);
const other={hero:{},player:{...world.player}};assert.equal(applyResourceReply(hero,other,10,{mana:s(6,20)}),false);
for(const change of [q=>q.rev=0,q=>q.mp=NaN,q=>q.mp=101,q=>q.mpMax=0,q=>q.cid='10',q=>q.v=999]){const q=s(6,20);change(q);assert.equal(applyResourceReply(hero,world,10,{mana:q}),false);}
const next={hero,player:{hp:100,hpMax:100,mp:100,mpMax:100}};assert.equal(applyResourceReply(hero,next,10,{mana:s(6,20)}),true);assert.equal(next.player.mp,20,'new world gets the latest global character resource snapshot');
const oldHero={srv:{}},oldWorld={hero:oldHero,player:{}};applyResourceReply(oldHero,oldWorld,10,{hp:{hp:0,hpMax:100,mp:25,mpMax:50}});assert.equal(oldWorld.player.hp,0);assert.equal(oldWorld.player.mp,25,'legacy HP0/death and MP path remains supported');
const main=fs.readFileSync(new URL('../../src/game/main.js',import.meta.url),'utf8');assert.ok(main.includes('applyResourceReply(hero,world,pending.uong.cid,j.nhipBo)'),'actual main response path must use the guarded helper');
console.log('Resource response: CID/world identity, monotonic revision, replay/prediction, old full HP packet, server-hero floor, malformed values and existing HP0/legacy behavior checked');
