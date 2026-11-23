import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {ghiOnline} from '../src/solieu.js';
import {queueOnlineWrite} from '../src/online-write-batch.js';
const fixture=()=>{const db=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));db.raw.exec('CREATE TABLE IF NOT EXISTS online(user_id INTEGER PRIMARY KEY,ten TEXT,zone INTEGER,slot INTEGER,luc TEXT,c INTEGER NOT NULL DEFAULT 0)');return db;};
const db=fixture(),other=fixture(),context={waitUntil(promise){void promise;}};
const originalNow=Date.now;let now=originalNow();Date.now=()=>now;
let failed=0;const check=async(name,fn)=>{try{await fn();console.log('PASS',name);}catch(error){failed++;console.error('FAIL',name,error.message);}};
const calls={run:0,batch:[]},prepare=db.prepare,batch=db.batch;
db.prepare=sql=>{const st=prepare(sql);if(!sql.startsWith('INSERT INTO online'))return st;return {...st,bind(...args){const bound=st.bind(...args);return {...bound,async run(){calls.run++;return bound.run();}};}};};
db.batch=async entries=>{if(entries.every(entry=>entry._sql.startsWith('INSERT INTO online')))calls.batch.push(entries.length);return batch(entries);};
const write=(id,zone=319,ctx=context,target=db)=>ghiOnline({DB:target},{uid:id,ten:'online'+id,zone,slot:0},ctx);
try{
  await check('a burst of acknowledged online writes uses bounded batches instead of one D1 call each',async()=>{
    await Promise.all(Array.from({length:40},(_,i)=>write(i+1)));
    assert.equal(db.raw.prepare('SELECT COUNT(*) n FROM online').get().n,40);
    assert.equal(calls.run,0);assert.deepEqual(calls.batch,[16,16,8]);
  });
  await check('different D1 bindings do not suppress each other through a shared UID throttle',async()=>{
    await write(800,319,context,db);await write(800,37,context,other);
    assert.equal(other.raw.prepare('SELECT zone FROM online WHERE user_id=800').get()?.zone,37);
    db.raw.exec('UPDATE online SET zone=1 WHERE user_id=800');await write(800,319,context,db);assert.equal(db.raw.prepare('SELECT zone FROM online WHERE user_id=800').get().zone,1);
  });
  await check('a failed online write releases only its own throttle reservation for retry',async()=>{
    const p=other.prepare;let fail=true;
    other.prepare=sql=>{const st=p(sql);if(!sql.startsWith('INSERT INTO online'))return st;return {...st,bind(...args){const b=st.bind(...args);return {...b,async run(){if(fail)throw Error('fixture online unavailable');return b.run();}};}};};
    try{await write(801,319,null,other);assert.equal(other.raw.prepare('SELECT zone FROM online WHERE user_id=801').get(),undefined);fail=false;await write(801,319,null,other);assert.equal(other.raw.prepare('SELECT zone FROM online WHERE user_id=801').get()?.zone,319);}finally{other.prepare=p;}
  });
  await check('without request context the write remains awaited and cannot finish early',async()=>{
    const p=other.prepare;let release,entered;const gate=new Promise(r=>release=r),started=new Promise(r=>entered=r);let settled=false;
    other.prepare=sql=>{const st=p(sql);if(!sql.startsWith('INSERT INTO online'))return st;return {...st,bind(...args){const b=st.bind(...args);return {...b,async run(){entered();await gate;return b.run();}};}};};
    try{const pending=write(802,319,null,other).then(()=>{settled=true;});await started;assert.equal(settled,false);release();await pending;assert.equal(other.raw.prepare('SELECT zone FROM online WHERE user_id=802').get().zone,319);}finally{release();other.prepare=p;}
  });
  await check('an older delayed online write cannot overwrite a newer zone after the throttle interval',async()=>{
    const p=other.prepare;let release,entered;const gate=new Promise(r=>release=r),started=new Promise(r=>entered=r);let first=true;
    other.prepare=sql=>{const st=p(sql);if(!sql.startsWith('INSERT INTO online'))return st;return {...st,bind(...args){const b=st.bind(...args);return {...b,async run(){if(first){first=false;entered();await gate;}return b.run();}};}};};
    try{const old=write(803,319,null,other);await started;now+=61000;await write(803,37,null,other);release();await old;const row=other.raw.prepare('SELECT zone,luc FROM online WHERE user_id=803').get();assert.equal(row.zone,37);assert.ok(Number.isFinite(Date.parse(row.luc.replace(' ','T')+'Z')));assert.ok(other.raw.prepare("SELECT datetime(luc) d FROM online WHERE user_id=803").get().d);}finally{release();other.prepare=p;}
  });
  await check('missing or failed batch acknowledgements reject every affected job',async()=>{
    for(const result of [[],[{success:false,meta:{changes:1}}],[{meta:{changes:-1}}],[{}]]){
      const fake={async batch(){return result;}};
      await assert.rejects(queueOnlineWrite(fake,{},context),/online-write-batch-ack/);
    }
    const fake={async batch(entries){return entries.map(()=>({meta:{changes:0}}));}};
    await queueOnlineWrite(fake,{},context);
    await assert.rejects(queueOnlineWrite({}, {async run(){return {success:false};}},null),/online-write-batch-ack/);
  });
  await check('an older failed writer cannot clear the newer successful throttle reservation',async()=>{
    const p=other.prepare;let release,entered;const gate=new Promise(r=>release=r),started=new Promise(r=>entered=r);let first=true;
    other.prepare=sql=>{const st=p(sql);if(!sql.startsWith('INSERT INTO online'))return st;return {...st,bind(...args){const b=st.bind(...args);return {...b,async run(){if(first){first=false;entered();await gate;throw Error('old failed writer');}return b.run();}};}};};
    try{const old=write(804,319,null,other);await started;now+=61000;await write(804,37,null,other);release();await old;other.raw.exec('UPDATE online SET zone=1 WHERE user_id=804');await write(804,37,null,other);assert.equal(other.raw.prepare('SELECT zone FROM online WHERE user_id=804').get().zone,1);}finally{release();other.prepare=p;}
  });
  await check('a falsy preparation or storage rejection cannot be mistaken for a successful acknowledgement',async()=>{
    for(const factory of [false,true]){
      let rejected=false;
      const target={async batch(){throw undefined;}};
      await queueOnlineWrite(target,factory?async()=>{throw undefined;}: {},context).then(()=>{},error=>{rejected=true;assert.equal(error,undefined);});
      assert.equal(rejected,true);
    }
  });
}finally{Date.now=originalNow;db.raw.close();other.raw.close();}
process.exitCode=failed?1:0;
