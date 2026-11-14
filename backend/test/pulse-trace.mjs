// Test instrumentation only: aggregate timings, no cookies/character data.
const scopes=new Map();
const scope=role=>{let s=scopes.get(role);if(!s){s={active:new Map(),stats:new Map()};scopes.set(role,s);}return s;};
function record(s,label,ms){const row=s.stats.get(label)||{label,count:0,totalMs:0,maxMs:0};row.count++;row.totalMs+=ms;row.maxMs=Math.max(row.maxMs,ms);s.stats.set(label,row);}
export function traceMark(id,label,role='pulse'){
  const s=scope(role),now=performance.now(),before=s.active.get(id);
  if(before)record(s,before.label,now-before.at);
  if(label==='done')s.active.delete(id);else s.active.set(id,{label,at:now});
}
export function traceClose(id,role='pulse'){const s=scope(role),before=s.active.get(id);if(before){record(s,before.label+'-ended',performance.now()-before.at);s.active.delete(id);}}
export function traceQueue(){const ticket={queuedAt:performance.now(),startedAt:null};scope('qc').active.set(ticket,{label:'queued',at:ticket.queuedAt});return ticket;}
export function traceBegin(ticket){ticket.startedAt=performance.now();const s=scope('qc');record(s,'wait',ticket.startedAt-ticket.queuedAt);s.active.set(ticket,{label:'service',at:ticket.startedAt});}
export function traceEnd(ticket){const s=scope('qc');record(s,'service',performance.now()-ticket.startedAt);s.active.delete(ticket);}
export function takeTrace(role){
  const s=scope(role),now=performance.now(),active={};
  for(const value of s.active.values()){const row=active[value.label]||(active[value.label]={count:0,oldestMs:0});row.count++;row.oldestMs=Math.max(row.oldestMs,now-value.at);}
  const stats=[...s.stats.values()].map(r=>({...r}));s.stats.clear();return{stats,active};
}
