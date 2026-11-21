// Local real HTTP/WS/D1/DO at 30/60/100 concurrent users. Credentials are fixtures.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {join,resolve,basename} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readFileSync,writeFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {createHash,randomUUID} from 'node:crypto';
import {ky} from '../src/util.js';
import {pulseTracePlugin} from './pulse-trace-build.mjs';
import {startNativeCpu,summarizeCpu} from './native-cpu-profile.mjs';

const tooling=process.env.AUDIT_TOOL_MODULES;
assert.ok(tooling,'AUDIT_TOOL_MODULES is required');
const require=createRequire(join(resolve(tooling),'_audit.cjs'));
const {Miniflare}=require('miniflare');
const {convertV4MiniflareOptions}=await import('./miniflare-runtime.mjs');
const {build}=require('esbuild');
const root=fileURLToPath(new URL('../../',import.meta.url));
const profileMode=process.env.PROFILE_LOAD;
assert.ok(profileMode===undefined||profileMode==='1'||profileMode==='100','PROFILE_LOAD must be unset, 1, or 100');
const profile=profileMode==='1'||profileMode==='100';
const cpuMode=process.env.PROFILE_CPU==='1';assert.ok(!cpuMode||profile,'PROFILE_CPU requires PROFILE_LOAD');
const entry=profile?'backend/test/presence-profile-entry.mjs':'backend/src/index.js';
const bundle=await build({entryPoints:[join(root,entry)],bundle:true,write:false,format:'esm',platform:'browser',target:'es2022',plugins:profile?[pulseTracePlugin]:[]});
const secret='local-presence-load-only';
const options={cf:false,...(cpuMode?{inspectorPort:0}:{}),workers:[{name:'presence-load',modules:true,script:bundle.outputFiles[0].text,
  compatibilityDate:'2026-01-01',d1Databases:{DB:'local-presence-load'},durableObjects:{PHONG:{className:'Phong',useSQLite:true}},
  bindings:{REALM_COMPAT:'1',SESSION_KEY:secret},serviceBindings:{ASSETS:()=>new Response('',{status:404})}}]};
const mf=new Miniflare(convertV4MiniflareOptions?convertV4MiniflareOptions(options):options);
const origin='https://local-presence-load.test';
const players=[];
const report={id:randomUUID(),scope:'local presence pulses and QC state reads for 60 seconds per phase',profile,userLevels:profile?(profileMode==='100'?[100]:[30]):[30,60,100],
  bundleSha256:createHash('sha256').update(bundle.outputFiles[0].contents).digest('hex'),status:'running',phases:[]};
const output=join(root,'docs/AUDIT-ONLINE-20261113-2237/presence-load-'+report.id+'.json');
const save=()=>writeFileSync(output,JSON.stringify(report,null,2)+'\n');
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function bounded(operation){
  let timer;
  try{
    return await Promise.race([operation,new Promise((resolve,reject)=>{
      timer=setTimeout(()=>reject(Error('HTTP request exceeded 10 seconds')),10000);
    })]);
  }finally{clearTimeout(timer);}
}
const stats=values=>{
  const sorted=[...values].sort((a,b)=>a-b);
  const at=p=>sorted[Math.min(sorted.length-1,Math.floor(sorted.length*p))];
  return {count:values.length,p50:at(.5),p95:at(.95),p99:at(.99),max:sorted.at(-1)};
};
function snapshot(player){
  return new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>{player.ws.removeEventListener('message',receive);reject(Error('QC response timeout'));},10000);
    function receive(event){
      const message=JSON.parse(event.data);
      if(message.t!=='qc')return;
      clearTimeout(timer);player.ws.removeEventListener('message',receive);resolve(message.p);
    }
    player.ws.addEventListener('message',receive);
    player.ws.send(JSON.stringify({t:'qcVao'}));
  });
}
let failure,captureProfile,cpu,cpuPhase;
async function finishCpu(){if(!cpu)return;const active=cpu;cpu=null;const result=await active.stop();if(result){const path=output.replace(/\.json$/,'.cpuprofile');writeFileSync(path,JSON.stringify(result));cpuPhase.cpu={file:basename(path),summary:summarizeCpu(result)};}}
try{
  const db=await mf.getD1Database('DB'),schema=new DatabaseSync(':memory:');
  async function readProfile(){
    const namespace=await mf.getDurableObjectNamespace('PHONG');
    const room=namespace.get(namespace.idFromName('zone-319'));
    const worker=await bounded(mf.dispatchFetch(origin+'/__profile/worker'));
    const workerTrace=JSON.parse(worker.headers.get('X-Audit-Trace')||'null');
    const workerProfile=await bounded(worker.json());
    const roomResult=await bounded(room.fetch(origin+'/__profile/room'));
    const roomTrace=JSON.parse(roomResult.headers.get('X-Audit-Trace')||'null');
    const roomPulse=JSON.parse(roomResult.headers.get('X-Audit-Room-Pulse')||'null');
    return {worker:workerProfile,room:await bounded(roomResult.json()),trace:{pulse:workerTrace,qc:roomTrace,room:roomPulse}};
  }
  captureProfile=readProfile;
  try{
    for(const path of ['backend/schema.sql','portal/migrations/0001_portal.sql'])schema.exec(readFileSync(join(root,path),'utf8'));
    const objects=schema.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 0 WHEN 'index' THEN 1 ELSE 2 END").all();
    for(const object of objects)await db.prepare(object.sql).run();
  }finally{schema.close();}
  for(const users of report.userLevels){
    while(players.length<users){
      const id=players.length+1;
      await db.prepare("INSERT INTO users(id,ten,muoi,bam) VALUES(?,?,?,?)").bind(id,'load'+id,'fixture','fixture').run();
      await db.prepare('INSERT INTO characters(user_id,slot,data) VALUES(?,0,?)').bind(id,JSON.stringify({name:'LoadHero'+id,lvl:75,exp:0,gold:0,bag:[],equip:{},skills:{},attr:{},viTri:{z:319,x:100,y:100}})).run();
      const cookie='phien='+await ky({SESSION_KEY:secret},{u:id,t:Date.now()+3600000});
      const opened=await bounded(mf.dispatchFetch(origin+'/api/ws?zone=319',{headers:{Upgrade:'websocket',Origin:origin,Cookie:cookie}}));
      assert.equal(opened.status,101);
      const player={cookie,ws:opened.webSocket,closed:false};
      players.push(player);player.ws.accept();player.ws.addEventListener('close',()=>player.closed=true);
      player.ws.send(JSON.stringify({t:'vao',o:0,zone:319}));await snapshot(player);
    }
    const phase={users,startedAt:new Date().toISOString(),rounds:0,pulseMs:[],wsMs:[]};
    if(profile)await readProfile();
    report.phases.push(phase);save();
    if(cpuMode){cpuPhase=phase;cpu=await startNativeCpu(mf,'presence-load');}
    const started=performance.now();
    while(performance.now()-started<60000){
      await Promise.all(players.map(async player=>{
        assert.equal(player.closed,false,'valid connection closed');
        let before=performance.now();
        const response=await bounded(mf.dispatchFetch(origin+'/api/nhip',{method:'POST',headers:{'Content-Type':'application/json',Cookie:player.cookie},body:JSON.stringify({o:0,s:{z:319,x:100,y:100}})}));
        assert.equal(response.status,200);await bounded(response.arrayBuffer());phase.pulseMs.push(performance.now()-before);
        before=performance.now();const state=await snapshot(player);assert.equal(state.bai,319);phase.wsMs.push(performance.now()-before);
      }));
      phase.rounds++;
      if(phase.rounds===1){phase.onlineCount=Number((await db.prepare('SELECT COUNT(*) n FROM online').first()).n);assert.equal(phase.onlineCount,users,'completed pulses must have acknowledged their online rows');}
      await wait(Math.max(0,started+phase.rounds*1000-performance.now()));
    }
    phase.elapsedMs=performance.now()-started;
    phase.pulseStats=stats(phase.pulseMs);phase.wsStats=stats(phase.wsMs);
    if(profile)phase.sql=await readProfile();
    await finishCpu();
    assert.ok(phase.rounds>=60,`only ${phase.rounds} rounds completed for the requested 1 Hz profile`);
    phase.leaseCount=Number((await db.prepare('SELECT COUNT(*) n FROM ws_so WHERE het>?').bind(Date.now()).first()).n);
    assert.equal(phase.leaseCount,users);
    save();console.log('PHASE',JSON.stringify({users,rounds:phase.rounds,elapsedMs:phase.elapsedMs,pulse:phase.pulseStats,ws:phase.wsStats}));
  }
  for(const player of players)player.ws.close();
  const deadline=performance.now()+15000;
  while(Number((await db.prepare('SELECT COUNT(*) n FROM ws_so').first()).n)){
    assert.ok(performance.now()<deadline,'leases remained after closing all sockets');await wait(100);
  }
  report.finalLeaseCount=0;
}catch(error){
  failure=error;
  if(profile&&!report.phases.at(-1)?.sql&&captureProfile){
    try{report.failureSql=await captureProfile();}
    catch(profileError){report.profileCaptureError=String(profileError);}
  }
}
finally{
  try{await finishCpu();}catch(error){report.cpuError=String(error);failure=failure||error;}
  for(const player of players)try{player.ws.close();}catch{}
  try{await mf.dispose();}catch(error){failure=failure?new AggregateError([failure,error]):error;}
  report.status=failure?'failed':'passed';
  if(failure)report.error=String(failure.stack||failure);
  save();console.log('REPORT',output,report.status);
}
if(failure)throw failure;
