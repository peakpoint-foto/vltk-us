import assert from 'node:assert/strict';
import {QUAI_CHUNG as QC} from '../src/phong/quai-chung.js';
import {qcEvent,loadQc} from '../src/phong/qc-storage.js';
import {makeQcLoot,newQcLootGrant,QC_LOOT} from '../src/qc-loot.js';
globalThis.addEventListener=()=>{};globalThis.document={addEventListener(){}};
const {QuaiChung}=await import('../../src/game/quaichung.js');
const realRandom=Math.random;
function storage(){return{rows:new Map(),mode:'',async list(){return structuredClone(this.rows);},async transaction(fn){const next=structuredClone(this.rows);await fn({put:async(k,v)=>next.set(k,structuredClone(v)),delete:async k=>next.delete(k),setAlarm:async()=>{},deleteAlarm:async()=>{}});if(this.mode==='reject')throw Error('storage-rejected');this.rows=next;if(this.mode==='committed')throw Error('response-lost');}};}
const socket=()=>({ten:'Owner',tk:'account',uid:1,o:0,characterId:1,zone:319,lvl:75,lootLuck:0,chiso:{dmg:[10000000,10000000]},ws:{send(){}}});
const room=store=>{const sock=socket();return{state:{storage:store},env:{},socks:new Set([sock]),sock};};
const spawn=ph=>QC.sinh(ph,319,[[588,1,0,1,400,400,0,0]],ph.sock);
try{
 // Idle normal cleanup must keep a losing ticket across replacement and restart.
 const normalStore=storage(),normal=room(normalStore);Math.random=()=>.999999;
 await qcEvent(normal,()=>{QC.vao(normal,normal.sock,319);spawn(normal);});
 const firstNormal=[...normal.qc.get(319).mobs.values()][0];assert.equal(firstNormal.ta,0);
 await qcEvent(normal,()=>QC.bo(normal,319,[firstNormal.u],normal.sock));
 const normalCold=room(normalStore);Math.random=()=>0;
 await qcEvent(normalCold,()=>{QC.vao(normalCold,normalCold.sock,319);spawn(normalCold);});
 const again=[...normalCold.qc.get(319).mobs.values()][0];assert.equal(again.ta,0);assert.equal(again.eliteSlot,firstNormal.eliteSlot);
 const store=storage(),ph=room(store);await qcEvent(ph,()=>QC.vao(ph,ph.sock,319));
 Math.random=()=>0;store.mode='reject';await assert.rejects(qcEvent(ph,()=>spawn(ph)),/storage-rejected/);assert.equal(ph.qc.get(319).mobs.size,0);assert.ok(ph.qc.get(319).eliteSlots.every(t=>t===null));
 store.mode='committed';await assert.rejects(qcEvent(ph,()=>{QC.vao(ph,ph.sock,319);spawn(ph);}),/response-lost/);
 store.mode='';const cold=room(store);Math.random=()=>{throw Error('cold restore may not reroll');};await qcEvent(cold,()=>QC.vao(cold,cold.sock,319));
 const q=cold.qc.get(319),elite=[...q.mobs.values()][0];assert.equal(elite.ta,1);assert.equal(q.eliteSlots[elite.eliteSlot],1);
 // Source migration may remove an invalid actor, but its ticket survives.
 elite.lvl=199;delete q.nativeSpawnStamp;QC.lay(cold,319);assert.equal(q.mobs.size,0);assert.equal(q.eliteSlots[elite.eliteSlot],1);
 Math.random=()=>.999999;spawn(cold);const replacement=[...q.mobs.values()][0];assert.equal(replacement.ta,1);assert.equal(replacement.eliteSlot,elite.eliteSlot);
 // Owner handoff does not release any slot or choose new elite flags.
 await qcEvent(cold,()=>{QC.roi(cold,cold.sock,319);cold.sock.closed=true;const next={...socket(),ten:'Next'};cold.sock=next;cold.socks=new Set([next]);QC.vao(cold,next,319);QC.bo(cold,319,[replacement.u],next);});assert.equal(q.mobs.size,1);
 // A backpressured lethal hit cannot free the elite slot or lose the victim.
 const metadata=makeQcLoot(replacement,319,0,123),grant=newQcLootGrant('account',cold.sock,319,metadata);
 cold.qcDrops=new Map(Array.from({length:QC_LOOT.pending},(_,i)=>['blocked'+i,grant]));const hp=replacement.hp;
 QC.dam(cold,cold.sock,319,{d:[[replacement.u,1]]});assert.equal(replacement.hp,hp);assert.equal(q.eliteSlots[replacement.eliteSlot],1);assert.equal(q.mobs.size,1);
 delete cold.qcDrops;
 // Full cap includes elites. Forged requests and unauthorized hosts draw nothing.
 Math.random=()=>0;for(let i=0;i<10;i++)spawn(cold);assert.equal(q.mobs.size,8);
 Math.random=()=>{throw Error('rejected spawn must not draw');};spawn(cold);QC.sinh(cold,319,[[588,1,0,1,400,400,0,1]],cold.sock);QC.sinh(cold,319,[[588,1,0,1,400,400,0,0]],{...cold.sock,ten:'intruder'});
 // Cold loader rejects corrupt persisted slot ownership without random repair.
 await qcEvent(cold,()=>{});const metaKey='qc:meta:319',original=structuredClone(store.rows.get(metaKey));
 for(const tickets of [[0],Array(8).fill(2),Array(8).fill(null)]){store.rows.set(metaKey,{...original,value:{...original.value,eliteSlots:tickets}});await assert.rejects(loadQc(room(store)),/qc-elite-/);}store.rows.set(metaKey,original);
 const mobs=[...store.rows].filter(([,r])=>r.type==='mob'),[key,row]=mobs[1];store.rows.set(key,{...row,value:{...row.value,eliteSlot:mobs[0][1].value.eliteSlot}});await assert.rejects(loadQc(room(store)),/slot-owner-invalid/);
 // The real client replenisher must count server elites as ordinary capacity.
 const client={mob:new Map(Array.from({length:8},(_,i)=>[i,{alive:true,ta:true}])),p:{cap:8},thu(){throw Error('full elite roster must not request more actors');}};
 QuaiChung.boSung.call(client);
 console.log('Elite slot rollback/ambiguous commit/cold restore/source cleanup/handoff/capacity/corruption/backpressure and client capacity checked');
}finally{Math.random=realRandom;}
