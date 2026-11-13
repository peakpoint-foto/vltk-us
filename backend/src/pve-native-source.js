import CATALOG from './pve-catalog.json';
import {PveWorldError} from './pve-world.js';
const caches=new WeakMap(),MAX_BYTES=4*1024*1024,MAX_LOADS=4,LOAD_MS=15000;
const fail=()=>{throw new PveWorldError('Nguồn NPC native chưa đủ hoặc không khớp — chưa thể mở world thử','pve-source',503);};
const freeze=value=>{if(value&&typeof value==='object'){for(const child of Object.values(value))freeze(child);Object.freeze(value);}return value;};
export async function loadNativePveSource(env,zone){
  const ref=Number.isSafeInteger(zone)&&CATALOG.zones[String(zone)]?.nativeSpawns,binding=env.ASSETS;
  if(!ref||ref.status!=='region-data'||ref.regions<=0||!binding?.fetch||ref.file!==`assets/data/pve-native/${zone}.json`||!Number.isSafeInteger(ref.bytes)||ref.bytes<=0||ref.bytes>MAX_BYTES)fail();
  let cache=caches.get(binding);if(!cache){cache=new Map();caches.set(binding,cache);}
  if(cache.has(zone)){const entry=cache.get(zone);cache.delete(zone);cache.set(zone,entry);return entry.promise;}
  if(cache.size>=MAX_LOADS){const oldest=[...cache].find(([,entry])=>entry.settled);if(!oldest)fail();cache.delete(oldest[0]);}
  const controller=new AbortController(),entry={settled:false};let timer;
  const work=(async()=>{
    const response=await binding.fetch(new Request('https://assets/'+ref.file,{signal:controller.signal}));
    if(controller.signal.aborted){void response.body?.cancel().catch(()=>{});fail();}
    if(!response.ok||!response.body)fail();
    const reader=response.body.getReader(),parts=[];let size=0,complete=false;
    const cancel=()=>{void reader.cancel().catch(()=>{});};controller.signal.addEventListener('abort',cancel,{once:true});
    try{for(;;){const {done,value}=await reader.read();if(done){complete=true;break;}size+=value.byteLength;if(size>ref.bytes)fail();parts.push(value);}}
    finally{controller.signal.removeEventListener('abort',cancel);if(!complete)cancel();reader.releaseLock();}
    if(size!==ref.bytes)fail();
    const bytes=new Uint8Array(size);let offset=0;for(const part of parts){bytes.set(part,offset);offset+=part.length;}
    const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(v=>v.toString(16).padStart(2,'0')).join('');if(hash!==ref.sha256)fail();
    let data;try{data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}catch{fail();}
    if(data?.v!==1||data.zone!==zone||!Array.isArray(data.spawns)||data.spawns.length!==ref.count||data.spawns.length>4000||!data.templates||!data.worldPolicy||data.worldPolicy.path!==data.nativePath)fail();
    return freeze(data);
  })();
  const deadline=new Promise((_,reject)=>{timer=setTimeout(()=>{reject(new PveWorldError('Nguồn NPC native phản hồi quá hạn','pve-source',503));controller.abort();},LOAD_MS);});
  entry.promise=Promise.race([work,deadline]).finally(()=>clearTimeout(timer));cache.set(zone,entry);
  entry.promise.then(()=>{entry.settled=true;},()=>{controller.abort();if(cache.get(zone)===entry)cache.delete(zone);});
  return entry.promise;
}
