import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {TravelQueue} from '../../src/game/travel-queue.js';
import {applyWorldHealth} from '../../src/game/canonical-health.js';
const stream='d4a67eae-098a-4302-a53a-0315f3ba0565',death=crypto.randomUUID(),rows=new Map(),storage={getItem:k=>rows.get(k)??null,setItem:(k,v)=>rows.set(k,v)};
const opened={drinks:{v:2,cid:17,stream,acks:{[stream]:0}},nv:{viTri:{z:319,x:1404,y:1158},srv:{travelEpoch:2}}};
const queue=()=>{const q=new TravelQueue(storage);assert.equal(q.open('revive-client'),true);assert.equal(q.bind(opened),true);return q;};
const q=queue(),body=q.prepare({kind:'revive',death,z:53},opened.nv);assert.deepEqual(body,{kind:'revive',death,z:53,intent:{cid:17,stream,seq:1,from:319,epoch:2}});assert.deepEqual(queue().pending,body,'unknown revive survives reload exactly');
const currentCorpse={...opened.nv,viTri:{z:53,x:12,y:34},srv:{travelEpoch:3,mau:{hp:0,mp:0},chet:{id:crypto.randomUUID()}}},reply={travel:{...body.intent,replay:true,kind:'revive'},character:{cid:17,ver:9,epoch:3},nv:currentCorpse,di:{z:53,at:[12,34]},health:{hp:0,hpMax:100,mp:0,mpMax:50}};
assert.equal(q.complete(reply).ok,true);assert.equal(q.pending,null);
let deaths=0;const w={player:{hp:100,hpMax:100,mp:50,mpMax:50,act:'stand',target:{},path:[1],goal:[1]},onDeath:()=>deaths++};
assert.equal(applyWorldHealth(w,reply.health),true);assert.equal(w.player.hp,0);assert.equal(w.player.act,'die');assert.equal(deaths,0,'restoring canonical corpse cannot charge another death');
w.player.reviving=true;w.player.deadT=10;w.player.potHp={};w.player.potMp={};
assert.equal(applyWorldHealth(w,{hp:10,hpMax:100,mp:5,mpMax:50}),true);assert.equal(w.player.hp,10);assert.equal(w.player.act,'stand');assert.equal(w.player.deadT,0);assert.equal(w.player.reviving,false);assert.equal(w.player.path,null);assert.equal(w.player.potHp,null);
const before=structuredClone(w.player);assert.equal(applyWorldHealth(w,{hp:NaN,hpMax:100,mp:0,mpMax:50}),false);assert.deepEqual(w.player,before);
for(const action of [{kind:'revive',death:12,z:53},{kind:'revive',death:'',z:53},{kind:'revive',death,z:-1}]){rows.clear();assert.throws(()=>queue().prepare(action,opened.nv));}
const main=readFileSync(new URL('../../src/game/main.js',import.meta.url),'utf8'),fn=name=>{const text=main.match(new RegExp(`(?:async )?function ${name}\\([^\\n]*\\) \\{[\\s\\S]*?\\n\\}`))?.[0];assert.ok(text,'actual Main '+name);return text;};
const adapter=fn('travelAction');assert.ok(adapter.includes('hp:')&&adapter.includes('mp:'),'transfer/death flush includes current health');assert.ok(adapter.indexOf("kind:'revive-info'")>adapter.indexOf('receivePulse('));assert.ok(adapter.indexOf("kind:'revive-info'")<adapter.indexOf('queue.prepare('));assert.ok(fn('deathBox').includes("kind:'revive'"));assert.ok(fn('loadZone').includes('applyWorldHealth('),'reload restores server corpse before ticking');
console.log('PASS durable revive packet, old-receipt/current-corpse ACK, canonical corpse without duplicate penalty, positive correction and actual Main consumer contracts');
