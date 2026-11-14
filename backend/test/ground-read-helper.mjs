import assert from 'node:assert/strict';
import {readGroundCohort,GROUND_READ_COHORT} from '../src/ground-read-cohort.js';
const tasks=[],ctx={waitUntil:p=>tasks.push(p)},rows=()=>[{item:'{"g":"item"}',expires:Date.now()+60000}];
let reads=0,fail=false;
const db={prepare(){return{bind(){return{async all(){reads++;if(fail)throw null;return{results:rows()};}};}};}};
const get=(zone=319,other=db,context=ctx)=>readGroundCohort(other,zone,context);
try{
  const result=await Promise.all(Array.from({length:GROUND_READ_COHORT.jobs+1},()=>get()));
  assert.equal(reads,2);assert.ok(result.every(items=>items[0].g==='item'));
  const before=reads;await Promise.all([get(319),get(320),get(319,{...db})]);assert.equal(reads-before,3);
  const beforeOwners=reads;await Promise.all([get(319,db,{waitUntil:p=>tasks.push(p)}),get(319,db,{waitUntil:p=>tasks.push(p)})]);assert.equal(reads-beforeOwners,2,'different invocation/DO owners must never share a promise');
  fail=true;const failures=await Promise.allSettled([get(),get()]);assert.ok(failures.every(r=>r.status==='rejected'&&r.reason===null));
  fail=false;assert.equal((await get())[0].g,'item');
  const bad={prepare(){return{bind(){return{async all(){return{success:false,results:[]};}};}};}};
  await assert.rejects(get(319,bad),/ground-read-ack/);
  const invalid={prepare(){return{bind(){return{async all(){return{results:[{item:'bad',expires:Date.now()+60000}]};}};}};}};
  await assert.rejects(get(319,invalid),SyntaxError);
  const now=Date.now,expiry=now()+100;let release,entered;
  const started=new Promise(r=>entered=r);
  const slow={prepare(){return{bind(){return{async all(){entered();await new Promise(r=>release=r);return{results:[{item:'{}',expires:expiry}]};}};}};}};
  const pending=get(319,slow);await started;
  try{Date.now=()=>expiry;release();assert.deepEqual(await pending,[]);}finally{Date.now=now;release();}
  const beforeDirect=reads;await get(319,db,null);await get(319,db,null);assert.equal(reads-beforeDirect,2);
  console.log('PASS ground helper job cap, DB/zone isolation, falsy failure/retry, malformed ACK/JSON, delivery expiry, direct fallback');
}finally{await Promise.allSettled(tasks);}
