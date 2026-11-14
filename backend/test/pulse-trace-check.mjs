import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {traceMark,traceClose,traceQueue,traceBegin,traceEnd,takeTrace} from './pulse-trace.mjs';
import {traceSource} from './pulse-trace-build.mjs';
traceMark(1,'snapshot');traceMark(1,'claim');traceMark(2,'claim');
let view=takeTrace('pulse');assert.equal(view.stats[0].label,'snapshot');assert.equal(view.stats[0].count,1);assert.equal(view.active.claim.count,2);
traceMark(1,'done');traceMark(2,'done');view=takeTrace('pulse');assert.equal(view.stats[0].count,2);assert.deepEqual(view.active,{});
assert.deepEqual(takeTrace('pulse').stats,[]);
for(const fail of [false,true]){
  const finish=()=>{traceMark(3,'early');try{if(fail)throw Error('fixture');return 409;}finally{traceClose(3);}};
  if(fail)assert.throws(finish,/fixture/);else assert.equal(finish(),409);
  const view=takeTrace('pulse');assert.deepEqual(view.active,{});assert.equal(view.stats[0].label,'early-ended');
}
const ticket=traceQueue();assert.equal(takeTrace('qc').active.queued.count,1);
traceBegin(ticket);assert.equal(takeTrace('qc').active.service.count,1);
traceEnd(ticket);view=takeTrace('qc');assert.deepEqual(view.stats.map(r=>r.label),['service']);assert.deepEqual(view.active,{});
for(const path of ['/backend/src/api/nhip.js','/backend/src/phong/qc-storage.js','/backend/src/phong/index.js']){
  const source=readFileSync(new URL('..'+path.slice('/backend'.length),import.meta.url),'utf8');
  assert.notEqual(traceSource('E:/project'+path,source),source);
  assert.throws(()=>traceSource('E:/project'+path,''),/source-drift/);
}
console.log('PASS trace aggregate lifecycle, active waits, QC spans and guarded source hooks');
