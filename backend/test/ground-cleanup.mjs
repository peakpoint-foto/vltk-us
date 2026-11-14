import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {groundDB,cleanupExpiredGround} from '../src/dat-ben.js';

const db=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));
try{
  await groundDB({DB:db});
  const insert=db.raw.prepare('INSERT INTO ground_items(id,zone,item,expires) VALUES(?,319,?,?)');
  for(let id=0;id<101;id++)insert.run('expired'+id,JSON.stringify({g:'expired'+id}),1000);
  insert.run('live',JSON.stringify({g:'live'}),5000);
  const count=()=>db.raw.prepare('SELECT COUNT(*) n FROM ground_items').get().n;
  const responses=await Promise.all(Array.from({length:100},()=>cleanupExpiredGround(db,1000)));
  assert.equal(responses.filter(Boolean).length,1,'one cleanup may run for a same-time burst');
  assert.equal(count(),2,'cleanup removes at most 100 expired rows');
  assert.equal(await cleanupExpiredGround(db,1999),false);
  const visible=await db.prepare('SELECT item FROM ground_items WHERE zone=? AND expires>?').bind(319,1999).all();
  assert.deepEqual(visible.results.map(row=>JSON.parse(row.item).g),['live'],'unpruned expired rows remain invisible');
  assert.equal(await cleanupExpiredGround(db,2000),true);assert.equal(count(),1);
  const other={prepare:db.prepare};
  assert.equal(await cleanupExpiredGround(other,2000),true,'a separate binding has its own cleanup budget');
  assert.equal(await cleanupExpiredGround(db,1500),true,'clock rollback starts a fresh cleanup interval');

  let attempts=0;
  const unavailable={prepare:()=>({bind:()=>({run:async()=>{attempts++;throw Error('cleanup unavailable');}})})};
  await assert.rejects(()=>cleanupExpiredGround(unavailable,3000),/cleanup unavailable/);
  await assert.rejects(()=>cleanupExpiredGround(unavailable,3000),/cleanup unavailable/);
  assert.equal(attempts,2,'a failed cleanup may be retried without waiting');

  let rejectOld,concurrentCalls=0;
  const slow={prepare:()=>({bind:()=>({run:()=>{
    concurrentCalls++;
    return concurrentCalls===1?new Promise((resolve,reject)=>rejectOld=reject):Promise.resolve();
  }})})};
  const old=cleanupExpiredGround(slow,4000);const observed=assert.rejects(()=>old,/old cleanup failed/);
  assert.equal(await cleanupExpiredGround(slow,4000),false,'a pending call reserves its interval');
  assert.equal(await cleanupExpiredGround(slow,5000),true);
  rejectOld(Error('old cleanup failed'));await observed;
  assert.equal(await cleanupExpiredGround(slow,5000),false,'old failure cannot clear a newer reservation');
  assert.equal(concurrentCalls,2);
  console.log('PASS bounded cleanup burst, expiry, independent binding, retry, clock and overlapping calls');
}finally{db.raw.close();}
