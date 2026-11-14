import assert from 'node:assert/strict';
import {TravelQueue} from '../../src/game/travel-queue.js';
import {sendTravel} from '../../src/game/travel-client.js';
const oldListener=globalThis.addEventListener;globalThis.addEventListener=()=>{};
const {Net}=await import('../../src/game/net.js');globalThis.addEventListener=oldListener;
const rows=new Map(),storage={getItem:k=>rows.get(k)??null,setItem:(k,v)=>rows.set(k,v)},stream='d4a67eae-098a-4302-a53a-0315f3ba0565';
const opened={drinks:{v:2,cid:17,stream,acks:{[stream]:0}},nv:{viTri:{z:319,x:1404,y:1158},srv:{travelEpoch:0}}};
const queue=()=>{const q=new TravelQueue(storage);q.open('client:0');q.bind(opened);if(!q.pending)q.prepare({kind:'phu',z:37,u:1},opened.nv);return q;};
let q=queue(),pending=q.pending;
await assert.rejects(()=>sendTravel(q,()=>new Promise(()=>{}),{timeoutMs:5}),/Chưa nhận/);assert.deepEqual(q.pending,pending);
q=queue();const reply={travel:{...pending.intent,replay:true},character:{cid:17,ver:3},nv:{viTri:{z:37,x:12,y:34}},di:{z:37,at:[12,34]}};
await sendTravel(q,async packet=>{assert.deepEqual(packet,pending);return reply;});assert.equal(q.pending,null);
q=queue();await assert.rejects(()=>sendTravel(q,async()=>({})),/xác nhận/);assert.ok(q.pending,'malformed HTTP200 remains unknown');
const denial={character:{cid:17,ver:3},nv:opened.nv,drinks:opened.drinks,loi:'Hãy đến gần Xa phu'};
await assert.rejects(()=>sendTravel(q,async()=>{throw Object.assign(Error(denial.loi),{status:403,response:denial});}),e=>e.reconciled===denial);assert.equal(q.pending,null);
const oldFetch=globalThis.fetch;let signal;
try{globalThis.fetch=async(url,opt)=>{assert.equal(url,'/api/travel');signal=opt.signal;return Response.json({...denial,ma:'stale-origin'},{status:409});};const controller=new AbortController();await assert.rejects(()=>Net.travel(0,pending,{signal:controller.signal}),e=>e.response.character.cid===17&&e.status===409);assert.equal(signal,controller.signal);}finally{globalThis.fetch=oldFetch;}
console.log('PASS bounded unknown request, unchanged reload replay, malformed ACK retention, canonical rejection and real Net transport contract');
