// Real wall clock. A timed-out ACK is indeterminate; CAS protects retries.
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {queueCharacterWrite,CHARACTER_WRITE_BATCH} from '../src/character-write-batch.js';
const db=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));
db.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'deadline','fixture','fixture'); INSERT INTO characters(user_id,slot,data) VALUES(1,0,'{}')");
const row=db.raw.prepare('SELECT id,data,ver FROM characters').get(),batch=db.batch;
let release,first=true,lateCompleted=false,lateChanges;const gate=new Promise(resolve=>release=resolve),retained=[],retainedState=[];
db.batch=async statements=>{const deferred=first;first=false;if(deferred)await gate;const results=await batch(statements);if(deferred){lateCompleted=true;lateChanges=results[0]?.meta?.changes;}return results;};
const context={waitUntil(promise){retained.push(promise);const state={settled:false};retainedState.push(state);void promise.then(()=>{state.settled=true;},()=>{state.settled=true;});}},started=performance.now();
try{
  await assert.rejects(queueCharacterWrite(db,1,0,'{"value":1}',row,context),/character-write-batch-timeout/);
  const elapsed=performance.now()-started;assert.ok(elapsed>=CHARACTER_WRITE_BATCH.ackMs-50,`deadline quá sớm: ms`);
  await new Promise(resolve=>setTimeout(resolve,0));assert.equal(lateCompleted,false);assert.ok(retainedState.some(state=>!state.settled),'the in-flight commit must remain retained after the caller ACK timed out');
  await queueCharacterWrite(db,1,0,'{"value":2}',row,context);
  release();await Promise.all(retained);
  assert.equal(lateCompleted,true);assert.equal(lateChanges,0,'the retained late UPDATE must complete and lose its stale CAS');
  assert.equal(JSON.parse(db.raw.prepare('SELECT data FROM characters').get().data).value,2);
  console.log('PASS real 30-second character ACK timeout retains the commit and CAS protects a newer retry');
}finally{release();db.raw.close();}
