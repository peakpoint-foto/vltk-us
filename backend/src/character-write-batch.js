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
        jobs[index].reject(Error('character-write-batch-ack'));
      }else if(changes===0){jobs[index].reject(new XungDot());}
      else jobs[index].resolve();
    }
  }catch(error){for(const job of jobs)job.reject(error);}
}

function flush(db,queue){
  if(queue.timer!==null)clearTimeout(queue.timer);
  queue.timer=null;
  const jobs=queue.jobs;
  queue.jobs=[];queue.bytes=0;
  if(jobs.length)void commit(db,jobs);
}

// Only independent single-character writes belong here. Receipts and inventory
// SQL stay in their original transaction. Each job acknowledges its own CAS.
export function queueCharacterWrite(db,uid,slot,data,row,context){
  const statement=db.prepare("UPDATE characters SET data = ?, sua_luc = datetime('now'), ver = ver + 1 WHERE user_id = ? AND slot = ? AND ver = ? AND id = ?")
    .bind(data,uid,slot,Number(row.ver)||0,row.id);
  const bytes=encoder.encode(data).byteLength;
  const owned=typeof context?.waitUntil==='function';
  const pending=new Promise((resolve,reject)=>{
    const job={statement,resolve,reject};
    if(!owned||bytes>CHARACTER_WRITE_BATCH.bytes){void commit(db,[job]);return;}
    let queue=queues.get(db);
    if(!queue){queue={jobs:[],bytes:0,timer:null};queues.set(db,queue);}
    if(queue.bytes+bytes>CHARACTER_WRITE_BATCH.bytes)flush(db,queue);
    queue.jobs.push(job);queue.bytes+=bytes;
    if(queue.jobs.length>=CHARACTER_WRITE_BATCH.jobs)flush(db,queue);
    else if(queue.timer===null)queue.timer=setTimeout(()=>flush(db,queue),CHARACTER_WRITE_BATCH.delayMs);
  });
  if(!owned)return pending;
  // A shared promise alone has no request-local I/O dependency in workerd.
  // Each caller owns its acknowledgement timer and retains the operation on exit.
  let timer;
  const acknowledged=Promise.race([pending,new Promise((resolve,reject)=>{
    timer=setTimeout(()=>reject(Error('character-write-batch-timeout')),CHARACTER_WRITE_BATCH.ackMs);
  })]).finally(()=>clearTimeout(timer));
  // Rejections still propagate through the returned promise to the caller.
  context.waitUntil(acknowledged.catch(()=>{}));
  return acknowledged;
}
