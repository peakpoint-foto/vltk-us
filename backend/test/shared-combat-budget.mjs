import assert from 'node:assert/strict';
import {SAN_NHIM as SN} from '../src/phong/san-nhim.js';
import {QUAI_CANH as MCV} from '../src/phong/quai-canh.js';
import {QUAI_CHUNG as QC} from '../src/phong/quai-chung.js';
import {qcEvent,loadQc} from '../src/phong/qc-storage.js';
import {ymdVN} from '../src/gio.js';
const wall=Date.now;let now=1000000,failed=0;Date.now=()=>now;
const actor=zone=>({uid:1,o:0,characterId:1,tk:'budget',ten:'Hero',lvl:75,zone,chiso:{dmg:[100,100]},ws:{send(){}}});
const quota=()=>({uid:1,slot:0,characterId:1,ngay:ymdVN(),dem:0,toiDa:3,doiSoat:false});
function setup(source,ph={env:{},socks:new Set()}){const sock=actor(source===SN?37:53);ph.socks.add(sock);const state=source.mo(ph);for(const mob of state.ds.values())mob.mau=mob.mauMax=1e9;return {ph,sock,state,hit:(s=sock,u=1)=>source.dam(ph,s,{u,d:1000000,ts:1e15},quota())};}
async function test(name,fn){now=1000000;try{await fn();console.log('PASS',name);}catch(e){failed++;console.error('FAIL',name,e.message);}}
try{
 for(const source of [SN,MCV]){
  const label=source===SN?'SN':'MCV';
  await test(label+' packet spam, extra sockets and reconnects share one two-hit burst',async()=>{const {ph,sock,state,hit}=setup(source);for(let i=0;i<100;i++)await hit({...sock});assert.equal(1e9-state.ds.get(1).mau,20000);assert.equal(ph.qcDon.size,1);});
  await test(label+' refills only from server time and separates replacement waves',async()=>{const {sock,state,hit,ph}=setup(source);await hit();await hit();await hit();assert.equal(1e9-state.ds.get(1).mau,20000);now+=125;await hit();assert.equal(1e9-state.ds.get(1).mau,30000);now-=1000;await hit();assert.equal(1e9-state.ds.get(1).mau,30000);state.het=0;if(source===SN)state.ket=1;const next=source.mo(ph);for(const m of next.ds.values())m.mau=m.mauMax=1e9;await source.dam(ph,sock,{u:1,d:1000000},quota());assert.equal(1e9-next.ds.get(1).mau,10000);});
 }
 await test('SN and MCV consume one character total budget instead of separate source bursts',async()=>{const a=setup(SN),b=setup(MCV,a.ph);for(const m of a.state.ds.values()){await a.hit(a.sock,m.u);await a.hit(a.sock,m.u);}for(const m of b.state.ds.values()){await b.hit(b.sock,m.u);await b.hit(b.sock,m.u);}const damage=[...a.state.ds.values(),...b.state.ds.values()].reduce((n,m)=>n+1e9-m.mau,0);assert.equal(damage,160000);});
 await test('QC target insertion cannot erase a live SN target budget',async()=>{const a=setup(SN);await a.hit();await a.hit();const q=QC.lay(a.ph,37);q.mobs.set(100,{u:100,hp:1e9,hpMax:1e9,dmg:new Map()});QC.dam(a.ph,a.sock,37,{d:[[100,1]]});await a.hit();assert.equal(1e9-a.state.ds.get(1).mau,20000);});
 await test('missing identity or server stats cannot damage SN/MCV',async()=>{for(const source of [SN,MCV]){const {state,sock,hit}=setup(source);await hit({...sock,uid:0});await hit({...sock,chiso:null});assert.equal(state.ds.get(1).mau,1e9);}});
 await test('spent SN and MCV credits survive room storage reload',async()=>{for(const source of [SN,MCV]){let rows=new Map();const storage={list:async()=>structuredClone(rows),transaction:async fn=>{const next=structuredClone(rows);await fn({put:async(k,v)=>next.set(k,structuredClone(v)),delete:async k=>next.delete(k),setAlarm:async()=>{},deleteAlarm:async()=>{}});rows=next;}};const ph={state:{storage},env:{},socks:new Set()};let a;await qcEvent(ph,()=>{a=setup(source,ph);});await qcEvent(ph,()=>a.hit());await qcEvent(ph,()=>a.hit());const next={state:{storage},env:{},socks:new Set()};await loadQc(next);const s=source===SN?next.snh:next.mcv;await qcEvent(next,()=>source.dam(next,a.sock,{u:1,d:1000000},quota()));assert.equal(1e9-s.ds.get(1).mau,20000);}});
}finally{Date.now=wall;}
if(failed)process.exitCode=1;
