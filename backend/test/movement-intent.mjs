import assert from 'node:assert/strict';
import {beginMovementIntent,commitMovementIntent} from '../src/movement-intent.js';
import {serverTransfer} from '../src/server-transfer.js';
import {initializeMovementAnchor} from '../src/movement-anchor.js';
const stream='d4a67eae-098a-4302-a53a-0315f3ba0565',cid=17;
const hero=()=>({viTri:{z:53,x:7548,y:3966},srv:{drinks:{cid,streams:{[stream]:0}}}});
const packet=(extra={})=>({cid,stream,seq:1,from:53,epoch:0,...extra});
const fingerprint='["farm",319,0]';
let first=hero();const before=structuredClone(first),ticket=beginMovementIntent(first,cid,packet(),fingerprint);
assert.equal(ticket.ok,true);assert.equal(ticket.replay,false);assert.deepEqual(first,before,'validation does not mutate the character');
const di=serverTransfer(first,53,7548,3966,1000);commitMovementIntent(first,ticket,di);
assert.equal(first.srv.travelEpoch,1,'even same-zone server transfers invalidate old movement intentions');
first=JSON.parse(JSON.stringify(first)); // A retry reads the persisted D1 JSON.
const committed=structuredClone(first),replay=beginMovementIntent(first,cid,packet(),fingerprint);
assert.equal(replay.ok,true);assert.equal(replay.replay,true);assert.deepEqual(replay.result,di);assert.deepEqual(first,committed);
replay.result.at[0]=-1;assert.deepEqual(first,committed,'response cannot mutate the stored receipt');
assert.equal(beginMovementIntent(first,cid,packet(),fingerprint+'changed').ok,false,'sequence reuse with a changed request is rejected');
assert.equal(beginMovementIntent(first,cid,packet({seq:2}),fingerprint).ok,false,'new sequence cannot use old transfer epoch');
assert.equal(beginMovementIntent(first,cid,packet({seq:2,epoch:1}),fingerprint).ok,true);
assert.equal(beginMovementIntent(first,cid,packet({seq:3,epoch:1}),fingerprint).ok,false,'missing sequence is never skipped');
for(const extra of [{cid:18},{stream:'unregistered'},{seq:0},{seq:1.5},{from:'53'},{epoch:-1},{epoch:NaN},{from:37}])assert.equal(beginMovementIntent(hero(),cid,packet(extra),fingerprint).ok,false);
const retired=structuredClone(first);delete retired.srv.drinks.streams[stream];assert.equal(beginMovementIntent(retired,cid,packet(),fingerprint).ok,false,'a retired stream cannot replay or register itself');
const replaced=structuredClone(first);replaced.srv.drinks.cid=cid+1;assert.equal(beginMovementIntent(replaced,cid+1,packet(),fingerprint).ok,false);
for(const state of [null,false,{}, {cid,streams:null},{cid,streams:[]},{cid:18,streams:{}},...[null,false,0,undefined].map(value=>({cid,streams:{[stream]:value}}))]){
  const corrupt=hero();corrupt.srv.travel=state;const unchanged=structuredClone(corrupt);
  assert.equal(beginMovementIntent(corrupt,cid,packet(),fingerprint).ok,false,'present malformed receipts cannot reset a consumed sequence');assert.deepEqual(corrupt,unchanged);
}
const repaired={viTri:{z:53,x:7548,y:3966}};initializeMovementAnchor(repaired,1000);assert.equal(repaired.srv.travelEpoch,1);initializeMovementAnchor(repaired,2000);assert.equal(repaired.srv.travelEpoch,1,'opening a healthy anchor does not invalidate movement intent');
for(const invalid of [-1,'1',Number.MAX_SAFE_INTEGER]){
  const bad=hero();bad.srv.travelEpoch=invalid;const unchanged=structuredClone(bad);
  assert.throws(()=>serverTransfer(bad,53,7548,3966,1000),/movement-epoch/);assert.deepEqual(bad,unchanged);
}
console.log('PASS registered CID/stream sequential replay, conflict/stale/retired rejection, immutable receipt and transfer epochs');
