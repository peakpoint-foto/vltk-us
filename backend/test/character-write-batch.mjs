import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {XungDot} from '../src/nguyentu.js';
import {queueCharacterWrite,CHARACTER_WRITE_BATCH} from '../src/character-write-batch.js';
const db=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));
for(let id=1;id<=20;id++){
  db.raw.prepare('INSERT INTO users(id,ten,muoi,bam) VALUES(?,?,?,?)').run(id,'batch'+id,'fixture','fixture');
  db.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(?,0,?)').run(id,JSON.stringify({name:'BatchHero'+id}));
}
const read=id=>db.raw.prepare('SELECT id,data,ver FROM characters WHERE user_id=? AND slot=0').get(id);
const calls=[],batch=db.batch;
db.batch=async statements=>{calls.push(statements.length);return batch(statements);};
const write=(id,value,row=read(id))=>queueCharacterWrite(db,id,0,JSON.stringify({name:'BatchHero'+id,value}),row);
try{
  await Promise.all([write(1,10),write(2,20)]);
  assert.deepEqual(calls,[2]);
  assert.equal(JSON.parse(read(1).data).value,10);assert.equal(JSON.parse(read(2).data).value,20);
  const same=read(1);
  const results=await Promise.allSettled([write(1,11,same),write(1,12,same),write(2,21)]);
  assert.equal(results.filter(result=>result.status==='fulfilled').length,2);
  assert.ok(results.some(result=>result.status==='rejected'&&result.reason instanceof XungDot));
  assert.equal(JSON.parse(read(2).data).value,21);
  const old=read(1);await write(1,13);
  const mixed=await Promise.allSettled([write(1,99,old),write(2,22)]);
  assert.equal(mixed[0].status,'rejected');assert.equal(mixed[1].status,'fulfilled');
  assert.equal(JSON.parse(read(1).data).value,13);assert.equal(JSON.parse(read(2).data).value,22);
  calls.length=0;
  await Promise.all(Array.from({length:17},(_,index)=>write(index+3,index)));
  assert.deepEqual(calls,[CHARACTER_WRITE_BATCH.jobs,1]);
  calls.length=0;
  await Promise.all([write(1,'x'.repeat(CHARACTER_WRITE_BATCH.bytes+1)),write(2,23)]);
  assert.deepEqual(calls,[1,1]);
  const before=read(1);
  db.batch=async()=>{throw Error('database unavailable');};
  await assert.rejects(()=>write(1,14),/database unavailable/);assert.deepEqual(read(1),before);
  db.batch=async statements=>{await batch(statements);throw Error('lost acknowledgement');};
  await assert.rejects(()=>write(1,15,before),/lost acknowledgement/);
  db.batch=batch;
  await assert.rejects(()=>write(1,16,before),XungDot);
  assert.equal(JSON.parse(read(1).data).value,15);
  db.batch=async statements=>{const results=await batch(statements);for(const result of results)result.meta.changes*=2;return results;};
  await write(2,24);assert.equal(JSON.parse(read(2).data).value,24);
  console.log('PASS coalescing, per-job CAS, independent success, limits, failure and lost acknowledgement');
}finally{db.raw.close();}
