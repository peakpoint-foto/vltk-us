import {XungDot} from './nguyentu.js';

export const CHARACTER_WRITE_BATCH=Object.freeze({jobs:16,bytes:512*1024,delayMs:5,ackMs:30000});
const queues=new WeakMap();
const encoder=new TextEncoder();

async function commit(db,jobs){
  try{
    const results=await db.batch(jobs.map(job=>job.statement));
    if(!Array.isArray(results)||results.length!==jobs.length)throw Error('character-write-batch-ack');
    if(results.some(result=>result?.success===false))throw Error('character-write-batch-failed');
    for(let index=0;index<jobs.length;index++){
      const result=results[index],changes=result?.meta?.changes;
      if(!Number.isSafeInteger(changes)||changes<0){
        jobs[index].error=Error('character-write-batch-ack');jobs[index].state='failed';
      }else if(changes===0){jobs[index].error=new XungDot();jobs[index].state='failed';}
      else jobs[index].state='done';
    }
  }catch(error){for(const job of jobs){job.error=error;job.state='failed';}}
}

function flush(db,queue,context){
  const jobs=queue.jobs;
  queue.jobs=[];queue.bytes=0;
  if(jobs.length){for(const job of jobs)job.state='writing';const task=commit(db,jobs);context.waitUntil(task);}
}

// Only independent single-character writes belong here. Receipts and inventory
// SQL stay in their original transaction. Each job acknowledges its own CAS.
export function queueCharacterWrite(db,uid,slot,data,row,context){
  const statement=db.prepare("UPDATE characters SET data = ?, sua_luc = datetime('now'), ver = ver + 1 WHERE user_id = ? AND slot = ? AND ver = ? AND id = ?")
    .bind(data,uid,slot,Number(row.ver)||0,row.id);
  const bytes=encoder.encode(data).byteLength;
  const job={statement,state:'ready',error:null};
  if(typeof context?.waitUntil!=='function')return commit(db,[job]).then(()=>{if(job.state==='failed')throw job.error;});
  let queue=queues.get(db);if(!queue){queue={jobs:[],bytes:0};queues.set(db,queue);}
  // Only plain job state crosses request boundaries. Each request settles its
  // own promise from its own timer, including a final partial batch.
  const acknowledged=new Promise((resolve,reject)=>{
    let timer,poller,closed=false;
    const finish=(error,failed=false)=>{closed=true;clearTimeout(timer);clearTimeout(poller);if(failed)reject(error);else resolve();};
    const drain=()=>{
      if(closed)return;
      if(job.state==='done'){finish();return;}
      if(job.state==='failed'){finish(job.error,true);return;}
      if(job.state==='ready')flush(db,queue,context);
      poller=setTimeout(drain,CHARACTER_WRITE_BATCH.delayMs);
    };
    poller=setTimeout(drain,CHARACTER_WRITE_BATCH.delayMs);
    timer=setTimeout(()=>{
      // An acknowledgement timeout is indeterminate, not a cancellation of
      // the write. Hand queued work to D1 and retain its commit separately.
      if(job.state==='ready')flush(db,queue,context);
      finish(Error('character-write-batch-timeout'),true);
    },CHARACTER_WRITE_BATCH.ackMs);
    if(bytes>CHARACTER_WRITE_BATCH.bytes){job.state='writing';context.waitUntil(commit(db,[job]));return;}
    if(queue.bytes+bytes>CHARACTER_WRITE_BATCH.bytes)flush(db,queue,context);
    queue.jobs.push(job);queue.bytes+=bytes;
    if(queue.jobs.length>=CHARACTER_WRITE_BATCH.jobs)flush(db,queue,context);
  });
  context.waitUntil(acknowledged.catch(()=>{}));
  return acknowledged;
}
