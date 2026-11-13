// Test-only pause after an acknowledged D1 statement, before its caller resumes.
import worker from '../src/index.js';
export {Phong} from '../src/index.js';
export default {
 fetch:(...args)=>worker.fetch(...args),
 async scheduled(controller,env,ctx){
  const point=env.RETENTION_CRASH_POINT;
  if(!['delete','cursor'].includes(point))return worker.scheduled(controller,env,ctx);
  const raw=env.DB,originals=new WeakMap();let signalled=false;
  async function pause(stage){
   if(signalled)return;signalled=true;
   await raw.prepare('INSERT INTO retention_crash_probe(stage,at) VALUES(?,?)').bind(stage,Date.now()).run();
   await new Promise(resolve=>setTimeout(resolve,60000));
  }
  function wrap(stmt,sql){
   const proxy={
    bind:(...args)=>wrap(stmt.bind(...args),sql),
    run:(...args)=>stmt.run(...args),
    all:async(...args)=>{const result=await stmt.all(...args);if(point==='delete'&&sql.startsWith('DELETE FROM room_rewards')&&result.results.length)await pause('delete');return result;},
    first:async(...args)=>{const result=await stmt.first(...args);if(point==='cursor'&&sql.startsWith('UPDATE room_reward_retention_job SET cursor_at')&&result)await pause('cursor');return result;}
   };
   originals.set(proxy,stmt);return proxy;
  }
  const DB={prepare:sql=>wrap(raw.prepare(sql),sql),batch:statements=>raw.batch(statements.map(stmt=>originals.get(stmt)||stmt))};
  return worker.scheduled(controller,{...env,DB},ctx);
 }
};
