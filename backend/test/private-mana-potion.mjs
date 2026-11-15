import assert from 'node:assert/strict';
import {consumeDrinks} from '../src/drink.js';
import {issueDrinkStream} from '../src/drink-stream.js';
import {settlePrivateMana,privateManaSnapshot} from '../src/private-mana.js';
const original=Date.now;let now=100000;Date.now=()=>now;
const make=()=>{const h={lvl:40,series:0,sex:'m',start:{eng:1000},skills:{},equip:{},bag:[{u:1,k:'potion:6',n:10}],srv:{mau:{hp:100,mp:50.25,t:now}}};settlePrivateMana(h,10,now,{initialize:true});const q=issueDrinkStream(h,10);return{h,q,drink:seq=>consumeDrinks(h,[[1,1,q.stream,seq,10]],undefined,10)};};
try{
 const {h,drink}=make();assert.equal(drink(1).count,1);assert.equal(h.srv.mau.mp,55.25,'only the first native potion tick is immediate, not the whole duration');
 assert.equal(drink(1).count,0);assert.equal(h.srv.mau.mp,55.25,'replayed ACK cannot restart or heal the potion');
 now+=499;settlePrivateMana(h,10);assert.equal(h.srv.mau.mp,55.25);
 now++;settlePrivateMana(h,10);assert.equal(h.srv.mau.mp,60.25);settlePrivateMana(h,10);assert.equal(h.srv.mau.mp,60.25);
 now-=250;settlePrivateMana(h,10);assert.equal(h.srv.mau.mp,60.25,'clock rollback does not replay tick');now+=250;
 now+=9000;settlePrivateMana(h,10);assert.equal(h.srv.mau.mp,150.25,'exactly20 ticks total across gaps');assert.equal(h.srv.privateManaPotion,undefined);
 now+=50000;settlePrivateMana(h,10);assert.equal(h.srv.mau.mp,150.25,'finished effect does not produce more');
 const replace=make();replace.drink(1);now+=750;replace.drink(2);assert.equal(replace.h.srv.mau.mp,65.25,'old due tick settles before new potion replaces its remaining schedule');now+=9500;settlePrivateMana(replace.h,10);assert.equal(replace.h.srv.mau.mp,160.25,'replaced tail cannot stack');
 const batch=make();assert.equal(consumeDrinks(batch.h,[[1,3,batch.q.stream,1,10]],undefined,10).count,3);assert.equal(batch.h.srv.mau.mp,65.25,'accepted quantity grants each initial tick, retains only final tail');assert.equal(batch.h.bag[0].n,7);now+=9500;settlePrivateMana(batch.h,10);assert.equal(batch.h.srv.mau.mp,160.25);
 const dead=make();dead.drink(1);dead.h.srv.mau.hp=0;now+=500;settlePrivateMana(dead.h,10);assert.equal(dead.h.srv.mau.mp,55.25);assert.equal(dead.h.srv.privateManaPotion,undefined,'death cancels remaining effect');dead.h.srv.mau.hp=100;now+=1000;settlePrivateMana(dead.h,10);assert.equal(dead.h.srv.mau.mp,55.25);
 const cap=make();cap.h.srv.mau.mp=cap.h.srv.privateMana.max-1;cap.drink(1);now+=9500;settlePrivateMana(cap.h,10);assert.equal(cap.h.srv.mau.mp,cap.h.srv.privateMana.max);assert.equal(cap.h.srv.privateManaPotion,undefined,'capped ticks still expire');
 const pending=make();pending.drink(1);const shot=privateManaSnapshot(pending.h,10);assert.deepEqual(shot.potion,{value:5,left:19,delayMs:500});
 for(const value of [null,0,{v:1,cid:11,value:5,left:19,next:now+500},{v:1,cid:10,value:-1,left:19,next:now+500},{v:1,cid:10,value:5,left:0,next:now+500}]){const bad=make();bad.h.srv.privateManaPotion=value;assert.throws(()=>settlePrivateMana(bad.h,10),/private-mana-potion/);}
 const orphan=make();orphan.drink(1);delete orphan.h.srv.privateMana;assert.throws(()=>consumeDrinks(orphan.h,[],undefined,10),/private-mana-missing/,'orphan potion marker cannot bypass managed validation');
 console.log('Managed mana potion: immediate first tick,500ms boundaries,replay,rollback,catchup,replacement,death,max and strict CID schedule passed');
}finally{Date.now=original;}
