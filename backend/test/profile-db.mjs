const wrappers=new WeakMap();
const statements=new WeakMap();
const metrics=new Map();

async function measure(role,operation,sql,run){
  const key=JSON.stringify([role,operation,sql]);
  const row=metrics.get(key)||{role,operation,sql,count:0,failed:0,totalMs:0,maxMs:0};
  metrics.set(key,row);
  const started=performance.now();
  try{return await run();}
  catch(error){row.failed++;throw error;}
  finally{
    const elapsed=performance.now()-started;
    row.count++;row.totalMs+=elapsed;row.maxMs=Math.max(row.maxMs,elapsed);
  }
}
export function instrumentDb(db,role){
  let roles=wrappers.get(db);
  if(!roles){roles=new Map();wrappers.set(db,roles);}
  if(roles.has(role))return roles.get(role);
  function statement(original,sql){
    const wrapped={bind:(...values)=>statement(original.bind(...values),sql)};
    for(const operation of ['first','all','run','raw']){
      if(typeof original[operation]==='function')wrapped[operation]=(...args)=>measure(role,operation,sql,()=>original[operation](...args));
    }
    statements.set(wrapped,{original,sql});return wrapped;
  }
  const wrapped={
    prepare:sql=>statement(db.prepare(sql),sql),
    batch:items=>{
      const entries=items.map(item=>statements.get(item)||{original:item,sql:'unwrapped statement'});
      return measure(role,'batch',entries.map(entry=>entry.sql).join('\n'),()=>db.batch(entries.map(entry=>entry.original)));
    },
    exec:sql=>measure(role,'exec',sql,()=>db.exec(sql)),
  };
  roles.set(role,wrapped);return wrapped;
}
export function takeProfile(role){
  const rows=[];
  for(const [key,row] of metrics)if(row.role===role){rows.push({...row});metrics.delete(key);}
  return rows.sort((a,b)=>b.totalMs-a.totalMs);
}
