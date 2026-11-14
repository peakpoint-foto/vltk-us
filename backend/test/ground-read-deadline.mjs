import assert from 'node:assert/strict';
import {readGroundCohort,GROUND_READ_COHORT} from '../src/ground-read-cohort.js';
const tasks=[];let release,started;
const entered=new Promise(r=>started=r),gate=new Promise(r=>release=r);
let first=true;
const db={prepare(){return{bind(){return{async all(){if(first){first=false;started();await gate;}return{results:[{item:'{"g":"ok"}',expires:Date.now()+60000}]};}};}};}};
const ctx={waitUntil:p=>tasks.push(p)},before=performance.now();
const old=readGroundCohort(db,319,ctx);await entered;
try{
  await assert.rejects(old,/ground-read-timeout/);
  assert.ok(performance.now()-before>=GROUND_READ_COHORT.ackMs-100);
  let completed=false;tasks[1]?.then(()=>{completed=true;});await Promise.resolve();assert.equal(completed,false,'actual delayed query must still be retained');
  assert.deepEqual(await readGroundCohort(db,319,ctx),[{g:'ok'}]);
  release();await Promise.allSettled(tasks);assert.equal(completed,true);
  console.log('PASS real30s ground deadline, retained query completion, independent retry');
}finally{release();await Promise.allSettled(tasks);}
