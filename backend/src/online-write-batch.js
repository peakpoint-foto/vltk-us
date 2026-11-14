export const ONLINE_WRITE_BATCH=Object.freeze({jobs:16,delayMs:5,preparePollMs:50,ackMs:30000});
const queues=new WeakMap();
const validAck=result=>result?.success!==false&&Number.isSafeInteger(result?.meta?.changes)&&result.meta.changes>=0;
async function commit(db,jobs){
  try{
    const results=await db.batch(jobs.map(job=>job.statement));
    if(!Array.isArray(results)||results.length!==jobs.length||results.some(result=>!validAck(result)))throw Error('online-write-batch-ack');
    for(const job of jobs)job.state='done';
  }catch(error){for(const job of jobs){job.error=error;job.state='failed';}}
}
function flush(db,queue){
  const jobs=queue.jobs.filter(job=>!job.closed);queue.jobs=[];
  for(const job of jobs)job.state='writing';
  if(jobs.length)void commit(db,jobs);
}
// Each caller still awaits its own acknowledgement. Only independent online
// metadata belongs here; character/receipt/inventory writes stay separate.
export function queueOnlineWrite(db,statement,context){
  if(typeof context?.waitUntil!=='function')return Promise.resolve(typeof statement==='function'?statement():statement)
    .then(st=>st.run()).then(result=>{if(!validAck(result))throw Error('online-write-batch-ack');});
  let queue=queues.get(db);if(!queue){queue={jobs:[]};queues.set(db,queue);}
  const job={state:'preparing',closed:false,statement:null,error:null};
  // Shared jobs contain state, never another request's resolve/reject callbacks.
  // Only this request's timer may settle its acknowledgement promise.
  const acknowledged=new Promise((resolve,reject)=>{
    let timer,poller;
    const finish=(error,failed=false)=>{job.closed=true;clearTimeout(timer);clearTimeout(poller);if(failed)reject(error);else resolve();};
    const drain=()=>{
      if(job.closed)return;
      if(job.state==='done'){finish();return;}
      if(job.state==='failed'){finish(job.error,true);return;}
      if(job.state==='ready')flush(db,queue);
      poller=setTimeout(drain,job.state==='preparing'?ONLINE_WRITE_BATCH.preparePollMs:ONLINE_WRITE_BATCH.delayMs);
    };
    poller=setTimeout(drain,ONLINE_WRITE_BATCH.delayMs);
    timer=setTimeout(()=>finish(Error('online-write-batch-timeout'),true),ONLINE_WRITE_BATCH.ackMs);
    const add=st=>{if(job.closed)return;job.statement=st;job.state='ready';queue.jobs.push(job);if(queue.jobs.length>=ONLINE_WRITE_BATCH.jobs)flush(db,queue);};
    const fail=error=>{if(!job.closed){job.error=error;job.state='failed';}};
    if(typeof statement==='function')Promise.resolve().then(statement).then(add,fail);else add(statement);
  });
  context.waitUntil(acknowledged.catch(()=>{}));return acknowledged;
}
