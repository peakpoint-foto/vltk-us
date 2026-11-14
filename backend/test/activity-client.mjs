import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {TravelQueue} from '../../src/game/travel-queue.js';
const stream=crypto.randomUUID(),run=crypto.randomUUID(),rows=new Map(),storage={getItem:k=>rows.get(k)??null,setItem:(k,v)=>rows.set(k,v)},opened={drinks:{v:2,cid:17,stream,acks:{[stream]:0}},nv:{viTri:{z:853,x:12,y:34},srv:{travelEpoch:3}}};
const queue=()=>{const q=new TravelQueue(storage);assert.equal(q.open('activity-client'),true);assert.equal(q.bind(opened),true);return q;};
for(const kind of ['revive','activity-exit']){
  rows.clear();const q=queue(),action={kind,...(kind==='revive'?{death:crypto.randomUUID()}:{}),activity:'vd',run},packet=q.prepare(action,opened.nv);assert.deepEqual(queue().pending,packet);assert.equal(packet.activity,'vd');assert.equal(packet.run,run);
  const reply={travel:{...packet.intent,kind,replay:true},character:{cid:17,ver:7,epoch:4},nv:{viTri:{z:37,x:5052,y:5022}},di:{z:37,at:[5052,5022]},health:{hp:123,hpMax:200,mp:4,mpMax:50}};
  assert.equal(q.complete({...reply,health:undefined}).ok,false,'private exit/revive cannot ACK without canonical health');assert.deepEqual(q.pending,packet);assert.equal(q.complete(reply).ok,true);assert.equal(q.pending,null);
}
for(const action of [{kind:'activity-exit'},{kind:'activity-exit',activity:'va',run:''},{kind:'revive',death:crypto.randomUUID(),activity:'bad',run}]){rows.clear();assert.throws(()=>queue().prepare(action,opened.nv));}
const main=readFileSync(new URL('../../src/game/main.js',import.meta.url),'utf8'),vd=readFileSync(new URL('../../src/game/viemde.js',import.meta.url),'utf8');
const fn=name=>{const text=main.match(new RegExp(`(?:async )?function ${name}\\([^\\n]*\\) \\{[\\s\\S]*?\\n\\}`))?.[0];assert.ok(text,'actual Main '+name);return text;};
assert.ok(fn('vuotAi').includes("kind:b.viec==='chet'?'revive':'activity-exit'"),'VA auto/manual exits use durable adapter');assert.ok(vd.includes("kind:b.viec==='chet'?'revive':'activity-exit'"),'VD auto/manual exits use durable adapter');assert.ok(fn('deathBox').includes("activity:'va'")&&fn('deathBox').includes("activity:'vd'"));assert.ok(fn('travelAction').includes('info.activity.run'));assert.ok(fn('travelAction').includes('requestOrigin.epoch'),'pre-flush caller cannot silently retarget a replacement run');
console.log('PASS durable private exit/revive action, exact reload recovery, required canonical health and actual VA/VD caller contracts');
