// Synthetic eligible-arrival slots through the real local D1 binding.
// This invokes the production runner in Node, not a CCU or multi-day wall soak.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve,join,dirname,basename} from 'node:path';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {runRoomRewardRetention,ROOM_REWARD_RETENTION_JOB} from '../src/room-reward-retention-job.js';
import {ROOM_REWARD_RETENTION} from '../src/room-reward-retention.js';
if(!process.env.AUDIT_TOOL_MODULES)throw Error('Set AUDIT_TOOL_MODULES');
const require=createRequire(join(resolve(process.env.AUDIT_TOOL_MODULES),'_audit.cjs'));
const {Miniflare}=require('miniflare');
const {convertV4MiniflareOptions}=await import('./miniflare-runtime.mjs');
const root=fileURLToPath(new URL('../../',import.meta.url)),temp=mkdtempSync(join(tmpdir(),'vltk-retention-pressure-'));
const options={cf:false,resourcePersistencePath:temp,workers:[{name:'retention-pressure',modules:true,script:'export default {fetch(){return new Response("local fixture");}}',compatibilityDate:'2026-01-01',d1Databases:{DB:'retention-pressure-local'}}]};
const mf=new Miniflare(convertV4MiniflareOptions?convertV4MiniflareOptions(options):options);
const slotMs=10*60000,base=Date.now()-40*86400000,producer='combat:'+'d'.repeat(64);
assert.equal(ROOM_REWARD_RETENTION_JOB.cron,'*/10 * * * *');
function traceDB(raw){
 const originals=new WeakMap();let stats;
 const reset=()=>{stats={calls:0,errors:0,rowsRead:0,rowsWritten:0,sqlMs:0};};reset();
 const record=result=>{assert.ok(Number.isFinite(result?.meta?.rows_read)&&Number.isFinite(result?.meta?.rows_written));stats.rowsRead+=result.meta.rows_read;stats.rowsWritten+=result.meta.rows_written;stats.sqlMs+=result.meta.timings?.sql_duration_ms??result.meta.duration??0;};
 const invoke=async fn=>{stats.calls++;try{return await fn();}catch(error){stats.errors++;throw error;}};
 const wrap=stmt=>{const wrapped={
  bind:(...args)=>wrap(stmt.bind(...args)),
  all:()=>invoke(async()=>{const result=await stmt.all();record(result);return result;}),
  run:()=>invoke(async()=>{const result=await stmt.run();record(result);return result;}),
  // Every first() used by this runner is a single-row statement. all() exposes
  // its D1 metadata without changing the returned row/null semantics.
  first:()=>invoke(async()=>{const result=await stmt.all();record(result);return result.results[0]??null;})
 };originals.set(wrapped,stmt);return wrapped;};
 return {db:{prepare:sql=>wrap(raw.prepare(sql)),batch:statements=>invoke(async()=>{const result=await raw.batch(statements.map(stmt=>originals.get(stmt)||stmt));for(const item of result)record(item);return result;})},reset,snapshot:()=>({...stats})};
}
const percentile=(values,fraction)=>values.length?[...values].sort((a,b)=>a-b)[Math.max(0,Math.ceil(values.length*fraction)-1)]:null;
const report={kind:'synthetic-local-D1-retention-pressure',status:'running',runId:crypto.randomUUID(),startedAt:new Date().toISOString(),scope:{status:'Profile validation after initialization only; require process exit 0 for full setup/cleanup success. Never use an old report alone.',invocation:'Production runner invoked from Node through local Miniflare D1; not the scheduled entry.',slots:'Synthetic pre-aged eligible arrivals; no cron waiting or wall-clock advancement.',measurements:'Successful returned D1 metadata only; failed statement row/timing metadata is unknown. Fixture and verification queries excluded.',timing:'Node/local-D1 runner round trip, not Worker CPU, production billing, CCU or a multi-hour wall soak.'},policy:{...ROOM_REWARD_RETENTION_JOB,...ROOM_REWARD_RETENTION,virtualSlotMs:slotMs,maximumCandidatesPerVirtualDay:ROOM_REWARD_RETENTION_JOB.maxPages*ROOM_REWARD_RETENTION.maxPage*86400000/slotMs},fingerprints:{},profiles:[]};
for(const name of ['backend/src/room-reward-retention-job.js','backend/src/room-reward-retention.js','backend/src/room-rewards.js','backend/schema.sql','backend/test/room-reward-retention-pressure-runtime.mjs'])report.fingerprints[name]=createHash('sha256').update(readFileSync(join(root,name))).digest('hex');
const writeReport=()=>{if(process.env.AUDIT_RETENTION_REPORT)writeFileSync(resolve(process.env.AUDIT_RETENTION_REPORT),JSON.stringify(report,null,2)+'\n');};
let cleanup;
function disposeFixture() {
 return cleanup ??= mf.dispose().then(() => {
  const path = resolve(temp);
  if (dirname(path) !== resolve(tmpdir()) || !basename(path).startsWith('vltk-retention-pressure-')) {
   throw Error('unsafe pressure cleanup');
  }
  rmSync(path, {recursive:true,force:true});
 });
}
// Bound setup, D1 work and teardown even when run outside the suite.
let timedOut = false;
let phase = 'initializing D1';
const watchdog = setTimeout(() => {
 timedOut = true;
 const message = `retention pressure timed out during ${phase}`;
 console.error(`Error: ${message}`);
 report.status = 'failed';
 report.finishedAt = new Date().toISOString();
 report.failure = message;
 process.exitCode = 1;
 // Give workerd a chance to stop even when a D1 operation never returns.
 setTimeout(() => process.exit(1), 5_000).unref();
 disposeFixture()
  .catch(error => console.error('Error: retention pressure cleanup failed', error));
 try { writeReport(); } catch (error) { console.error(error); }
}, 60_000);
try{
 writeReport();
 const db=await mf.getD1Database('DB'),schema=new DatabaseSync(':memory:');
 try{schema.exec(readFileSync(join(root,'backend/schema.sql'),'utf8'));const definitions = schema.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 0 WHEN 'index' THEN 1 ELSE 2 END").all();await db.batch(definitions.map(row => db.prepare(row.sql)));}finally{schema.close();}
 await db.prepare("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'pressure','fixture','fixture')").run();await db.prepare("INSERT INTO characters(id,user_id,slot,data) VALUES(1,1,0,'{\"lvl\":75,\"exp\":0}')").run();
 const backlog=async()=>(await db.prepare('SELECT COUNT(*) n FROM room_rewards WHERE claimed=1').first()).n;
 for(const profile of [{name:'steady-with-retained-prefix',arrivals:200,ticks:24,retained:650,outage:0},{name:'over-budget-with-late-claim',arrivals:600,ticks:24,retained:650,outage:0},{name:'acquisition-outage-recovery',arrivals:200,ticks:24,retained:0,outage:6}]){
  phase = `resetting D1 for ${profile.name}`;
  await db.exec('DELETE FROM room_reward_positions; DELETE FROM room_rewards; DELETE FROM room_reward_checkpoints; DELETE FROM room_reward_retention_job;');
  const trace=traceDB(db),env={REALM_COMPAT:'1',DB:trace.db,ROOM_REWARD_RETENTION_ENABLED:'1'},started=performance.now();let seq=0,awarded=0,errors=0;
  const data={...profile,virtualDurationMs:profile.ticks*slotMs,series:[],drain:[]};
  const payload=JSON.stringify({kind:'qcKq',tin:Array.from({length:4},()=> 'x'.repeat(256))});
  async function seed(n,claimed,tick){
   const statements = [];
   // 20 positions use 80 parameters, below D1's 100-parameter limit.
   for (let offset = 0; offset < n; offset += 20) {
    const count = Math.min(20, n - offset);
    const rewards = [], positions = [];
    for (let i = 0; i < count; i++) {
     const next = ++seq, id = 'p' + String(next).padStart(8, '0');
     rewards.push(id, payload, claimed);
     positions.push(id, producer, next, base + tick * slotMs);
    }
    const rewardRows = Array(count).fill('(?,1,0,1,319,10,?,?)').join(',');
    const positionRows = Array(count).fill('(?,?,?,?)').join(',');
    statements.push(
     db.prepare('INSERT INTO room_rewards(id,user_id,slot,character_id,zone,exp,payload,claimed) VALUES ' + rewardRows).bind(...rewards),
     db.prepare('INSERT INTO room_reward_positions(receipt_id,producer,sequence,published_at) VALUES ' + positionRows).bind(...positions)
    );
   }
   if (statements.length) await db.batch(statements);
   await db.prepare('INSERT INTO room_reward_checkpoints(producer,sequence,updated_at) VALUES(?,?,?) ON CONFLICT(producer) DO UPDATE SET sequence=excluded.sequence').bind(producer,seq,Date.now()).run();
   awarded+=claimed?n*10:0;await db.prepare('UPDATE characters SET data=? WHERE id=1').bind(JSON.stringify({lvl:75,exp:awarded})).run();
  }
  async function run(tick){
   trace.reset();const at=performance.now();let result;
   try{result=await runRoomRewardRetention(env);}catch(error){assert.ok(tick<=profile.outage&&String(error.message).includes('pressure acquisition outage'),String(error));errors++;result={status:'expected-outage',pages:0,scanned:0,deleted:0,cycleCompleted:false};}
   const elapsed=performance.now()-at;
   assert.ok(result.scanned<=ROOM_REWARD_RETENTION_JOB.maxPages*ROOM_REWARD_RETENTION.maxPage);
   // Check before the next seed() can overwrite fixture state and conceal an
   // erroneous mutation in an earlier invocation.
   assert.equal(JSON.parse((await db.prepare('SELECT data FROM characters WHERE id=1').first()).data).exp,awarded);
   assert.equal((await db.prepare('SELECT sequence FROM room_reward_checkpoints WHERE producer=?').bind(producer).first()).sequence,seq);
   return {tick,...result,runnerRoundTripMs:elapsed,eligibleBacklog:await backlog(),...trace.snapshot()};
  }
  if(profile.retained)await seed(profile.retained,0,0);
  if(profile.outage)await db.prepare("CREATE TRIGGER pressure_outage BEFORE INSERT ON room_reward_retention_job BEGIN SELECT RAISE(ABORT,'pressure acquisition outage'); END").run();
  for(let tick=1;tick<=profile.ticks;tick++){
   phase = `${profile.name}, slot ${tick}/${profile.ticks}`;
   await seed(profile.arrivals,1,tick);
   if(profile.outage&&tick===profile.outage+1)await db.prepare('DROP TRIGGER pressure_outage').run();
   data.series.push(await run(tick));
   if(profile.name==='over-budget-with-late-claim'&&tick===1){await db.prepare("UPDATE room_rewards SET claimed=1 WHERE id='p00000001'").run();awarded+=10;await db.prepare('UPDATE characters SET data=? WHERE id=1').bind(JSON.stringify({lvl:75,exp:awarded})).run();}
  }
  phase = `draining and verifying ${profile.name}`;
  data.backlogBeforeDrain=await backlog();data.cyclesBeforeDrain=(await db.prepare('SELECT cycles FROM room_reward_retention_job').first())?.cycles||0;
  if(profile.name==='over-budget-with-late-claim'){
   assert.ok(data.backlogBeforeDrain>=profile.ticks*(profile.arrivals-500));assert.equal(data.cyclesBeforeDrain,0);assert.equal((await db.prepare("SELECT claimed FROM room_rewards WHERE id='p00000001'").first()).claimed,1);
  }
  if(profile.name==='steady-with-retained-prefix'){assert.equal(errors,0);assert.equal(data.backlogBeforeDrain,0);assert.ok(data.cyclesBeforeDrain>0);}
  if(profile.outage){assert.equal(errors,profile.outage);assert.equal(data.series[profile.outage-1].eligibleBacklog,profile.arrivals*profile.outage);assert.equal(data.backlogBeforeDrain,0);}
  for(let tick=0;await backlog();tick++){assert.ok(tick<50,'backlog did not drain after arrivals stopped');data.drain.push(await run(profile.ticks+tick+1));}
  const stored=await db.prepare('SELECT runs,cycles,failures,total_scanned,total_deleted,lease_token FROM room_reward_retention_job').first();assert.equal(stored.lease_token,null);
  assert.equal(await backlog(),0);assert.equal(JSON.parse((await db.prepare('SELECT data FROM characters WHERE id=1').first()).data).exp,awarded);assert.equal((await db.prepare('SELECT sequence FROM room_reward_checkpoints WHERE producer=?').bind(producer).first()).sequence,seq);
  if(profile.name==='over-budget-with-late-claim')assert.equal(await db.prepare("SELECT id FROM room_rewards WHERE id='p00000001'").first(),null);
  const samples=[...data.series,...data.drain],success=samples.filter(row=>row.status==='completed').map(row=>row.runnerRoundTripMs);
  data.summary={errors,recordedFailures:stored.failures,verifiedStateEachInvocation:true,backlogBeforeDrain:data.backlogBeforeDrain,drainInvocations:data.drain.length,cyclesBeforeDrain:data.cyclesBeforeDrain,runs:stored.runs,cycles:stored.cycles,totalScanned:stored.total_scanned,totalDeleted:stored.total_deleted,maxEligibleBacklog:Math.max(...samples.map(row=>row.eligibleBacklog)),maxCalls:Math.max(...samples.map(row=>row.calls)),rowsRead:samples.reduce((n,row)=>n+row.rowsRead,0),rowsWritten:samples.reduce((n,row)=>n+row.rowsWritten,0),sqlMs:samples.reduce((n,row)=>n+row.sqlMs,0),runnerRoundTripMs:{samples:success.length,p50:percentile(success,.5),p95:percentile(success,.95),max:Math.max(...success)},wallMsWithSeeding:performance.now()-started};
  if (timedOut) throw Error('retention pressure deadline exceeded');
  report.profiles.push(data);writeReport();console.log('PASS',profile.name,JSON.stringify(data.summary));
 }
 report.status='profiles-passed';report.finishedAt=new Date().toISOString();writeReport();
}catch(error){
 if (timedOut) throw error;
 report.status='failed';report.finishedAt=new Date().toISOString();report.failure='pressure-runtime-failed';
 try{writeReport();}catch(reportError){throw new AggregateError([error,reportError],'pressure-runtime-and-report-failed');}
 throw error;
}finally{
 phase = 'disposing Miniflare';
 await disposeFixture();
 watchdog.unref();
}
