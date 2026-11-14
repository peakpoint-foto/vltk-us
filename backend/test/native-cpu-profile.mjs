import assert from 'node:assert/strict';
export async function startNativeCpu(mf,workerName){
  const base=await mf.getInspectorURL();base.protocol='http:';base.pathname='/json';
  const response=await fetch(base,{signal:AbortSignal.timeout(10000)});assert.ok(response.ok,'native CPU discovery HTTP '+response.status);
  const targets=await response.json(),target=targets.find(t=>t.id==='core:user:'+workerName);
  assert.ok(target,'native CPU target missing');
  const url=new URL(target.webSocketDebuggerUrl);
  assert.equal(url.hostname,base.hostname);assert.equal(url.port,base.port);
  const socket=new WebSocket(url),pending=new Map();let sequence=0;
  const close=()=>{for(const item of pending.values()){clearTimeout(item.timer);item.reject(Error('native-cpu-closed'));}pending.clear();};
  socket.addEventListener('close',close);socket.addEventListener('error',close);
  socket.addEventListener('message',event=>{
    const data=JSON.parse(event.data),item=pending.get(data.id);if(!item)return;
    pending.delete(data.id);clearTimeout(item.timer);
    if(data.error)item.reject(Error('native-cpu-command: '+data.error.message));else item.resolve(data.result);
  });
  const command=(method,params={})=>new Promise((resolve,reject)=>{
    const id=++sequence,timer=setTimeout(()=>{pending.delete(id);reject(Error('native-cpu-timeout: '+method));},10000);
    pending.set(id,{resolve,reject,timer});socket.send(JSON.stringify({id,method,params}));
  });
  try{
    await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('native-cpu-connect-timeout')),10000);socket.addEventListener('open',()=>{clearTimeout(timer);resolve();},{once:true});socket.addEventListener('error',()=>{clearTimeout(timer);reject(Error('native-cpu-connect'));},{once:true});});
    await command('Profiler.enable');await command('Profiler.setSamplingInterval',{interval:1000});await command('Profiler.start');
  }catch(error){socket.close();throw error;}
  let stopped=false;
  return{async stop(){if(stopped)return null;stopped=true;try{return(await command('Profiler.stop')).profile;}finally{socket.close();}}};
}
export function summarizeCpu(profile){
  const nodes=new Map(profile.nodes.map(node=>[node.id,node])),parents=new Map(),rows=new Map();
  for(const node of profile.nodes)for(const id of node.children||[])parents.set(id,node.id);
  const add=(node,selfUs,inclusiveUs)=>{const f=node.callFrame,key=JSON.stringify([f.functionName,f.url,f.lineNumber]);let row=rows.get(key);if(!row){row={name:f.functionName||'(anonymous)',url:f.url,line:f.lineNumber+1,selfUs:0,inclusiveUs:0};rows.set(key,row);}row.selfUs+=selfUs;row.inclusiveUs+=inclusiveUs;};
  for(let i=0;i<(profile.samples||[]).length;i++){
    let id=profile.samples[i],first=true;const us=profile.timeDeltas?.[i]||0,seen=new Set(),frames=new Set();
    while(nodes.has(id)&&!seen.has(id)){seen.add(id);const node=nodes.get(id),f=node.callFrame,key=JSON.stringify([f.functionName,f.url,f.lineNumber]);if(!frames.has(key)){frames.add(key);add(node,first?us:0,us);}first=false;id=parents.get(id);}
  }
  const values=[...rows.values()];return{samples:profile.samples?.length||0,durationUs:profile.endTime-profile.startTime,self:values.sort((a,b)=>b.selfUs-a.selfUs).slice(0,20),inclusive:[...values].sort((a,b)=>b.inclusiveUs-a.inclusiveUs).slice(0,20)};
}
