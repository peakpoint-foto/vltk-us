import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {Phong} from '../src/phong/index.js';
const db=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));
let reads=0,release,entered,delay=false;
const tasks=[];
const env={REALM_COMPAT:'1',DB:{...db,prepare(sql){const st=db.prepare(sql);if(!sql.startsWith('SELECT item'))return st;
  return {...st,bind(...args){const bound=st.bind(...args);return {...bound,async all(){reads++;const result=await bound.all();if(delay){delay=false;entered();await new Promise(r=>release=r);}return result;}};}};}}};
const ph=new Phong({waitUntil:p=>tasks.push(p)},env);
const pulse=async(zone=319)=>{const response=await ph.fetch(new Request('https://room.test/nhip',{method:'POST',body:JSON.stringify({zone})}));assert.equal(response.status,200);return (await response.json()).dc.ds;};
const insert=async(id,zone,expires)=>db.prepare('INSERT INTO ground_items(id,zone,item,expires) VALUES(?,?,?,?)').bind(id,zone,JSON.stringify({g:id}),expires).run();
try{
  await insert('old',319,Date.now()+60000);
  const first=await Promise.all(Array.from({length:40},()=>pulse()));
  assert.ok(first.every(rows=>rows.length===1&&rows[0].g==='old'));
  assert.equal(reads,1,'40 waiting same-zone pulses should share one fresh read');
  first[0][0].g='changed';assert.equal(first[1][0].g,'old','callers must not share mutable items');
  delay=true;const started=new Promise(r=>entered=r),old=pulse();await started;
  await insert('new',319,Date.now()+60000);
  const newer=await pulse();assert.ok(newer.some(row=>row.g==='new'),'request arriving after query start needs a new snapshot');
  release();assert.deepEqual((await old).map(row=>row.g),['old']);
  await db.prepare("DELETE FROM ground_items WHERE id='old'").run();assert.deepEqual((await pulse()).map(row=>row.g),['new']);
  await insert('elsewhere',320,Date.now()+60000);
  assert.deepEqual((await pulse(320)).map(row=>row.g),['elsewhere']);
  console.log('PASS ground cohort reads, no completed/inflight cache, independent objects, zone isolation');
}finally{release?.();await Promise.allSettled(tasks);db.raw.close();}
