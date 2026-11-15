import assert from 'node:assert/strict';
import fs from 'node:fs';
import {privateResourceProfile} from '../src/private-resource-profile.js';
import {settlePrivateMana,privateManaSnapshot} from '../src/private-mana.js';
import {World} from '../../src/game/world.js';
import {ItemDB,weaponKind} from '../../src/game/itemdb.js';
import {suaVoCong} from '../../src/game/vocong.js';
import {heroStats} from '../../src/game/rules.js';
const read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url),'utf8'));
const raw=read('../../assets/web/skill/skills.json'),skills=suaVoCong(structuredClone(raw.skills)),limits=read('../src/skill-gioi-han.json'),chr=read('../../assets/data/char.json');
const fetchBefore=globalThis.fetch;globalThis.fetch=async p=>new Response(fs.readFileSync(new URL('../../'+p,import.meta.url),'utf8'));try{await ItemDB.load();}finally{globalThis.fetch=fetchBefore;}
const base=()=>({lvl:200,series:0,sex:'m',start:{str:35,dex:25,vit:25,eng:35},attr:{},equip:{},skills:{},oChieu:{},buff:{},srv:{mau:{hp:100,mp:10,t:1000}}});
function expected(h){const w=Object.create(World.prototype);Object.assign(w,{hero:h,P:{skillDb:skills,vc:{},chr},wk:weaponKind(h),vcOpen:true,vongDoi:()=>[],vongMinh:()=>[],tangIchDoi:()=>({toc:0,hoi:0})});const s=heroStats(h,chr,w.bonus(new Map()));return{hpMax:s.hpMax,mpMax:s.mpMax,manaPerSecond:Math.max(0,s.manaRegen*2)};}
let checked=0;
for(const [id,g]of Object.entries(limits.chieu))for(let level=1;level<=Math.min(g.max,200-g.req+1);level++){
 const h=base();h.skills[id]=level;if(skills[id]?.aura)h.oChieu.phai=+id;assert.deepEqual(privateResourceProfile(h),expected(h));checked++;
}
const cloth=ItemDB.pack.items.find(i=>i.t===2),ring=ItemDB.pack.items.find(i=>i.t===3);
for(let series=0;series<5;series++)for(const sex of ['m','f'])for(const active of [false,true])for(const broken of [false,true]){
 const h=base();h.series=series;h.sex=sex;h.equip={Cloth:{k:cloth.k,s:active?[2,3,1,4,0][series]:series,ben:broken?0:1,d:[['energy_v',7],['manareplenish_v',3],['manamax_v',11]]},Ring1:{k:ring.k,d:[['manareplenish_v',2]]}};assert.deepEqual(privateResourceProfile(h),expected(h));checked++;
}
const h=base();h.equip={Cloth:{k:cloth.k,d:[['manareplenish_v',2]]}};const p=privateResourceProfile(h),savedBase=ItemDB.base;ItemDB.base=()=>({});try{assert.deepEqual(privateResourceProfile(h),p,'server registry must not depend on mutable browser ItemDB singleton');}finally{ItemDB.base=savedBase;}
settlePrivateMana(h,10,1000,{initialize:true});settlePrivateMana(h,10,2000);assert.equal(h.srv.mau.mp,14);for(let n=0;n<10;n++)settlePrivateMana(h,10,2000);assert.equal(h.srv.mau.mp,14);settlePrivateMana(h,10,1500);assert.equal(h.srv.mau.mp,14);assert.equal(h.srv.privateMana.t,2000);
delete h.equip.Cloth;settlePrivateMana(h,10,3000);assert.equal(h.srv.mau.mp,14,'unknown writer cannot retroactively keep removed regeneration');
const r=base();settlePrivateMana(r,10,1000,{initialize:true});for(let n=0;n<100;n++){r.equip.Cloth={k:cloth.k,d:[['manamax_v',100]]};settlePrivateMana(r,10,1000);delete r.equip.Cloth;settlePrivateMana(r,10,1000);}assert.ok(Math.abs(r.srv.mau.mp-10)<1e-8,'max changes preserve ratios without rounding-mana pumping');
assert.equal(privateManaSnapshot(r,10).cid,10);assert.throws(()=>settlePrivateMana(r,11,1001),/private-mana/);
for(const mutate of [q=>q.srv.privateMana.v=999,q=>q.srv.privateMana.t=NaN,q=>q.srv.privateMana.rate=-1,q=>q.srv.mau.mp=NaN]){const q=structuredClone(r);mutate(q);assert.throws(()=>settlePrivateMana(q,10,2000),/private-mana/);}
for(const value of [null,0,false]){const q=structuredClone(r);q.srv.privateMana=value;assert.throws(()=>settlePrivateMana(q,10,2000),/private-mana/,'malformed present authority must not become a fresh ledger');}
for(const value of [null,0,false,{v:999}]){const q=base();q.srv.privateCastPayments=value;assert.throws(()=>settlePrivateMana(q,10,2000),/private-mana/);}
const missing=base();missing.srv.privateCastPayments={v:2};assert.throws(()=>settlePrivateMana(missing,10,2000),/private-mana-missing/);
console.log(`Native basal resource profile: ${checked} real World bonus/heroStats comparisons, hidden equipment lines/breakage and browser-registry isolation; source regen clock, no replay/min-dt credit, ratio preservation and strict ledger identity checked.`);
