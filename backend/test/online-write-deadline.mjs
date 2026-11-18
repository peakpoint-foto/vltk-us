// Real wall-clock acknowledgement deadline; no fake timers or shorter mode.
import assert from 'node:assert/strict';
import {queueOnlineWrite,ONLINE_WRITE_BATCH} from '../src/online-write-batch.js';
let release;
const factory=new Promise(resolve=>release=resolve),calls=[];
const db={async batch(entries){calls.push(entries.map(entry=>entry.id));return entries.map(()=>({meta:{changes:1}}));}};
const context={waitUntil(promise){void promise;}},started=performance.now();
await assert.rejects(queueOnlineWrite(db,()=>factory,context),/online-write-batch-timeout/);
const elapsed=performance.now()-started;
assert.ok(elapsed>=ONLINE_WRITE_BATCH.ackMs-50,`deadline quá sớm: ${elapsed}ms`);
release({id:'expired'});await new Promise(resolve=>setTimeout(resolve,100));
await queueOnlineWrite(db,{id:'current'},context);
assert.deepEqual(calls,[['current']]);
console.log('PASS real 30-second online acknowledgement deadline rejects and never enqueues late preparation');
