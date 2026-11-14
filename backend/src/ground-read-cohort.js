export const GROUND_READ_COHORT=Object.freeze({jobs:128,pollMs:5,ackMs:30000});
// Durable Object requests share an I/O context; Worker invocations do not.
// Keep promises inside the actual state/context owner as well as the DB.
const owners=new WeakMap();
async function read(db,zone){
  const result=await db.prepare('SELECT item, expires FROM ground_items WHERE zone = ? AND expires > ?').bind(zone,Date.now()).all();
  if(result?.success===false||!Array.isArray(result?.results)||result.results.some(row=>typeof row.item!=='string'||!Number.isFinite(row.expires)))throw Error('ground-read-ack');
  return result.results;
}
const visible=rows=>{const now=Date.now();return rows.filter(row=>row.expires>now).map(row=>JSON.parse(row.item));};
function flush(db,zone,zones,queue,context){
  if(zones.get(zone)!==queue)return;
  zones.delete(zone);clearTimeout(queue.timer);
  const task=read(db,zone).then(queue.resolve,queue.reject);
  context.waitUntil(task);
}
// No completed or in-flight cache. A caller may share only a query that has
// not started yet, so a later committed drop/pickup gets a fresh D1 snapshot.
export async function readGroundCohort(db,zone,context){
  if(typeof context?.waitUntil!=='function')return visible(await read(db,zone));
  let databases=owners.get(context);if(!databases){databases=new WeakMap();owners.set(context,databases);}
  let zones=databases.get(db);if(!zones){zones=new Map();databases.set(db,zones);}
  let queue=zones.get(zone);
  if(!queue){
    queue={jobs:0,promise:null,resolve:null,reject:null,timer:null};
    queue.promise=new Promise((resolve,reject)=>{queue.resolve=resolve;queue.reject=reject;});
    void queue.promise.catch(()=>{});
    zones.set(zone,queue);
    queue.timer=setTimeout(()=>flush(db,zone,zones,queue,context),GROUND_READ_COHORT.pollMs);
  }
  queue.jobs++;
  const acknowledged=new Promise((resolve,reject)=>{
    let closed=false;
    const timer=setTimeout(()=>{closed=true;flush(db,zone,zones,queue,context);reject(Error('ground-read-timeout'));},GROUND_READ_COHORT.ackMs);
    queue.promise.then(rows=>{
      if(closed)return;closed=true;clearTimeout(timer);
      try{resolve(visible(rows));}catch(error){reject(error);}
    },error=>{if(!closed){closed=true;clearTimeout(timer);reject(error);}});
  });
  context.waitUntil(acknowledged.catch(()=>{}));
  if(queue.jobs>=GROUND_READ_COHORT.jobs)flush(db,zone,zones,queue,context);
  return acknowledged;
}
