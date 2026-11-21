// Forced process-tree termination at two paused scheduler commit boundaries.
// Recovery uses the unmodified production bundle and the real 120s lease clock.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve,join,dirname,basename} from 'node:path';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {spawn} from 'node:child_process';
if(!process.env.AUDIT_TOOL_MODULES)throw Error('Set AUDIT_TOOL_MODULES');
const windows = process.platform === 'win32';
const root=fileURLToPath(new URL('../../',import.meta.url)),self=fileURLToPath(import.meta.url);
const require=createRequire(join(resolve(process.env.AUDIT_TOOL_MODULES),'_audit.cjs'));
const {Miniflare}=require('miniflare');
const {convertV4MiniflareOptions}=await import('./miniflare-runtime.mjs');
const wait=ms=>new Promise(done=>setTimeout(done,ms));
async function bounded(promise,ms,label){let timer;try{return await Promise.race([promise,new Promise((_,fail)=>{timer=setTimeout(()=>fail(Error(label+' timeout')),ms);})]);}finally{clearTimeout(timer);}}
const digest=data=>createHash('sha256').update(data).digest('hex');
const cron='*/10 * * * *',producer='combat:'+'e'.repeat(64);

async function childWork({point,phase,temp,production,instrumented,checkpoint}){
 const options={cf:false,resourcePersistencePath:join(temp,point),workers:[{name:'retention-crash',modules:true,script:readFileSync(phase==='crash'?instrumented:production,'utf8'),compatibilityDate:'2026-01-01',d1Databases:{DB:'retention-crash-local'},durableObjects:{PHONG:{className:'Phong',useSQLite:true}},bindings:{REALM_COMPAT:'1',ROOM_REWARD_RETENTION_ENABLED:'1',...(phase==='crash'?{RETENTION_CRASH_POINT:point}:{})},serviceBindings:{ASSETS:()=>new Response('',{status:404})}}]};
 const mf=new Miniflare(convertV4MiniflareOptions?convertV4MiniflareOptions(options):options),db=await mf.getD1Database('DB'),worker=await mf.getWorker();
 const fire=()=>worker.scheduled({cron,scheduledTime:Date.now()});
 const count=async table=>(await db.prepare('SELECT COUNT(*) n FROM '+table).first()).n;
 const state=()=>db.prepare('SELECT * FROM room_reward_retention_job').first();
 const invariants=async()=>{assert.equal(JSON.parse((await db.prepare('SELECT data FROM characters WHERE id=1').first()).data).exp,1500);assert.equal((await db.prepare('SELECT sequence FROM room_reward_checkpoints WHERE producer=?').bind(producer).first()).sequence,150);};
 if(phase==='crash'){
  const schema=new DatabaseSync(':memory:');try{schema.exec(readFileSync(join(root,'backend/schema.sql'),'utf8'));for(const row of schema.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 0 WHEN 'index' THEN 1 ELSE 2 END").all())await db.prepare(row.sql).run();}finally{schema.close();}
  await db.prepare("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'crash-scheduler','fixture','fixture')").run();await db.prepare("INSERT INTO characters(id,user_id,slot,data) VALUES(1,1,0,'{\"lvl\":75,\"exp\":1500}')").run();
  await db.prepare('CREATE TABLE retention_crash_probe(stage TEXT PRIMARY KEY,at INTEGER)').run();const commands=[],old=Date.now()-8*86400000;
  for(let i=1;i<=150;i++){const id='c'+String(i).padStart(5,'0');commands.push(db.prepare('INSERT INTO room_rewards(id,user_id,slot,character_id,zone,exp,payload,claimed) VALUES(?,1,0,1,319,10,?,1)').bind(id,'{"kind":"qcKq"}'),db.prepare('INSERT INTO room_reward_positions(receipt_id,producer,sequence,published_at) VALUES(?,?,?,?)').bind(id,producer,i,old));}await db.batch(commands);
  await db.prepare('INSERT INTO room_reward_checkpoints(producer,sequence,updated_at) VALUES(?,150,?)').bind(producer,Date.now()).run();
  let settled=false,outcome;void fire().then(value=>{settled=true;outcome=value;},error=>{settled=true;outcome={error:error.message};});
  const deadline=Date.now()+15000;let probe;
  while(!probe){assert.equal(settled,false,JSON.stringify(outcome));probe=await db.prepare('SELECT stage,at FROM retention_crash_probe').first();if(probe)break;if(Date.now()>deadline)throw Error('No scheduler pause marker');await wait(50);}
  assert.equal(probe.stage,point);assert.equal(settled,false);assert.equal(await count('room_rewards'),50);assert.equal(await count('room_reward_positions'),50);await invariants();
  const job=await state();assert.ok(job.lease_token);assert.ok(job.lease_until>Date.now());assert.equal(job.runs,1);
  assert.equal(job.cursor_id,point==='delete'?null:'c00100');assert.equal(job.total_deleted,point==='delete'?0:100);
  assert.equal(settled,false);
  // Intentionally no dispose: the parent must force-terminate this live tree.
  return {point,leaseUntil:job.lease_until,version:job.version,cursor:job.cursor_id,totalDeleted:job.total_deleted,pauseAt:probe.at};
 }
 if(phase==='recover'){
  const started=Date.now(),monotonicStart=performance.now();assert.ok(started<checkpoint.leaseUntil,'must observe the live lease before its actual expiry');
  assert.equal((await fire()).outcome,'ok');assert.equal(await count('room_rewards'),50);let job=await state();assert.equal(job.version,checkpoint.version);assert.equal(job.runs,1);assert.equal(job.cursor_id,checkpoint.cursor);assert.equal(job.total_deleted,checkpoint.totalDeleted);assert.ok(job.lease_token);await invariants();
  process.send({type:'progress',point,phase,stage:'busy-before-real-expiry',remainingMs:checkpoint.leaseUntil-Date.now()});
  let lastLog=Date.now();while(Date.now()<=checkpoint.leaseUntil+50){if(Date.now()-lastLog>=30000){process.send({type:'progress',point,phase,stage:'waiting-real-lease',remainingMs:Math.max(0,checkpoint.leaseUntil-Date.now())});lastLog=Date.now();}await wait(Math.min(1000,Math.max(1,checkpoint.leaseUntil+51-Date.now())));}
  assert.equal((await fire()).outcome,'ok');assert.equal(await count('room_rewards'),0);assert.equal(await count('room_reward_positions'),0);job=await state();assert.equal(job.runs,2);assert.ok(job.version>checkpoint.version);assert.equal(job.lease_token,null);assert.equal(job.cursor_id,null);assert.equal(job.total_deleted,point==='delete'?50:150);await invariants();
  const result={...checkpoint,busyObserved:true,remainingAtStartMs:checkpoint.leaseUntil-started,waitedMs:Date.now()-started,monotonicWaitMs:performance.now()-monotonicStart,leaseDeadlinePassed:Date.now()>checkpoint.leaseUntil,recoveredTotalDeleted:job.total_deleted};await mf.dispose();return result;
 }
 if(phase==='verify'){
  assert.equal((await fire()).outcome,'ok');assert.equal(await count('room_rewards'),0);assert.equal(await count('room_reward_positions'),0);const job=await state();assert.equal(job.runs,3);assert.equal(job.total_deleted,checkpoint.recoveredTotalDeleted);assert.equal(job.lease_token,null);await invariants();await mf.dispose();return checkpoint;
 }
 throw Error('Unknown scheduler crash phase');
}

if(process.argv.includes('--child')){
 // A suite timeout can kill the parent while this POSIX process group is
 // detached. Loss of IPC then terminates the fixture and its workerd.
 let closing = false;
 if (!windows) process.once('disconnect', () => {
  if (!closing) process.kill(-process.pid, 'SIGKILL');
 });
 process.once('message', async input => {
  try {
   const checkpoint = await childWork(input);
   process.send({type:'checkpoint',checkpoint});
   if (input.phase !== 'crash') {
    closing = true;
    process.disconnect();
   }
  } catch (error) {
   console.error(error);
   process.exitCode = 1;
   if (process.connected) process.send({type:'failure',message:error.message});
  }
 });
}else{
 const temp=mkdtempSync(join(tmpdir(),'vltk-retention-crash-')),production=join(temp,'production.mjs'),instrumented=join(temp,'instrumented.mjs'),active=new Map();
 const report={runId:crypto.randomUUID(),startedAt:new Date().toISOString(),status:'running',scope:'Paused after acknowledged statements, not during SQLite commit or power loss. Production bundle recovery uses real lease clock. Require process exit 0 and the current run ID.',fingerprints:{},cases:[]};let failure;
 const writeReport=()=>{if(process.env.AUDIT_RETENTION_CRASH_REPORT)writeFileSync(resolve(process.env.AUDIT_RETENTION_CRASH_REPORT),JSON.stringify(report,null,2)+'\n');};
 async function killTree(child,required=false){
  if(child.exitCode!==null||child.signalCode!==null){if(required)throw Error('Crash child exited before forced termination');return;}
  assert.ok(Number.isSafeInteger(child.pid)&&child.pid>0&&child.pid!==process.pid);const closed=new Promise(done=>child.once('close',done));
  if (!windows) {
   process.kill(-child.pid, 'SIGKILL');
   await bounded(closed, 10000, 'terminated process group closure');
   assert.equal(child.signalCode, 'SIGKILL');
   return;
  }
  const killer=spawn('taskkill.exe',['/PID',String(child.pid),'/T','/F'],{windowsHide:true,stdio:'pipe'});let status;
  try{status=await bounded(new Promise((done,fail)=>{killer.once('error',fail);killer.once('close',done);}),10000,'taskkill');}catch(error){killer.kill();throw error;}
  assert.equal(status,0);await bounded(closed,10000,'terminated tree closure');
 }
 async function phase(point,name,checkpoint){
  const key=point+'/'+name,child=spawn(process.execPath,[self,'--child'],{cwd:root,env:process.env,detached:!windows,windowsHide:true,stdio:['ignore','pipe','pipe','ipc']});active.set(key,child);
  child.stdout.on('data',chunk=>process.stdout.write(chunk));child.stderr.on('data',chunk=>process.stderr.write(chunk));const closed=new Promise(done=>child.once('close',code=>done(code)));
  try{
   const data=await new Promise((done,fail)=>{
    let finished=false;const timer=setTimeout(()=>finish(fail,Error(key+' phase timeout')),name==='recover'?180000:45000);
    function finish(fn,value){if(finished)return;finished=true;clearTimeout(timer);child.off('message',receive);fn(value);}
    function receive(message){if(message.type==='progress'){console.log('PROGRESS',JSON.stringify(message));return;}if(message.type==='checkpoint')finish(done,message.checkpoint);else finish(fail,Error(message.message));}
    child.on('message',receive);child.once('error',error=>finish(fail,error));child.once('close',code=>finish(fail,Error(key+' closed before checkpoint: '+code)));child.send({point,phase:name,temp,production,instrumented,checkpoint});
   });
   if(name==='crash'){
    assert.ok(Date.now()<data.pauseAt+50000,'pause needs headroom for forced termination');await killTree(child,true);assert.ok(Date.now()<data.pauseAt+60000,'tree must close before the pause timer resumes');
    console.log('PASS',point,'force-terminated a paused live scheduler tree without dispose');
   }else assert.equal(await bounded(closed,10000,'graceful child closure'),0);
   active.delete(key);return data;
  }catch(error){try{await killTree(child);active.delete(key);}catch(killError){throw new AggregateError([error,killError],'phase-and-termination-failed');}throw error;}
 }
 try{
  for(const name of ['backend/test/room-reward-retention-crash-runtime.mjs','backend/test/retention-crash-entry.mjs','backend/schema.sql'])report.fingerprints[name]=digest(readFileSync(join(root,name)));
  writeReport();const {build}=require('esbuild');
  for(const [name,file,entry]of [['production',production,'backend/src/index.js'],['instrumented',instrumented,'backend/test/retention-crash-entry.mjs']]){const built=await build({entryPoints:[join(root,entry)],bundle:true,write:false,format:'esm',platform:'browser',target:'es2022'});writeFileSync(file,built.outputFiles[0].contents);report[name]={bytes:built.outputFiles[0].contents.length,sha256:digest(built.outputFiles[0].contents)};console.log('BUNDLE',name,JSON.stringify(report[name]));}
  const results=await Promise.allSettled(['delete','cursor'].map(async point=>{let checkpoint=await phase(point,'crash');checkpoint=await phase(point,'recover',checkpoint);await phase(point,'verify',checkpoint);console.log('PASS',point,'recovers after real lease expiry and preserves EXP/checkpoint across another cold restart');return checkpoint;}));
  for(const result of results)if(result.status==='fulfilled')report.cases.push(result.value);else failure=failure?new AggregateError([failure,result.reason],'scheduler-crash-cases-failed'):result.reason;
 }catch(error){failure=error;}
 finally{
  const cleanup=await Promise.allSettled([...active.values()].map(child=>killTree(child)));const errors=cleanup.filter(result=>result.status==='rejected').map(result=>result.reason);
  if(errors.length)failure=new AggregateError([...(failure?[failure]:[]),...errors],'scheduler-crash-cleanup-failed');
  else try{const path=resolve(temp);if(dirname(path)!==resolve(tmpdir())||!basename(path).startsWith('vltk-retention-crash-'))throw Error('unsafe crash cleanup');rmSync(path,{recursive:true,force:true});}catch(error){failure=failure?new AggregateError([failure,error],'scheduler-crash-cleanup-failed'):error;}
  report.status=failure?'failed':'passed';report.finishedAt=new Date().toISOString();try{writeReport();}catch(error){failure=failure?new AggregateError([failure,error],'scheduler-crash-report-failed'):error;}
 }
 if(failure)throw failure;
}
