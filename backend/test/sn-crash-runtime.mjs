// Abrupt process-tree death at acknowledged combat/reward checkpoints.
// Crashed children never dispose; verification and optional probe children do.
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
const selected=process.argv.find(arg=>arg.startsWith('--kind='))?.slice(7)||'sn';
const probeConflict=process.argv.includes('--probe-conflict');
assert.ok(['sn','qc','mcv'].includes(selected),'--kind must be sn, qc or mcv');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function bounded(promise,ms,label){
 let timer;
 try{return await Promise.race([promise,new Promise((_,fail)=>{timer=setTimeout(()=>fail(Error(label+' timeout')),ms);})]);}
 finally{clearTimeout(timer);}
}

async function worker({phase,temp,bundle,kind,probeConflict,checkpoint={}}){
 assert.ok(['sn','qc','mcv'].includes(kind));
 const zone={sn:37,qc:319,mcv:53}[kind],hero=kind.toUpperCase()+'CrashHero',rewardKey={sn:'snThuong',qc:'qcKq',mcv:'mcvKq'}[kind];
 const options={cf:false,resourcePersistencePath:temp,workers:[{name:kind+'-crash',modules:true,script:readFileSync(bundle,'utf8'),compatibilityDate:'2026-01-01',d1Databases:{DB:kind+'-crash-local'},durableObjects:{PHONG:{className:'Phong',useSQLite:true}},bindings:{REALM_COMPAT:'1',SESSION_KEY:'combat-crash-local-only'},serviceBindings:{ASSETS:()=>new Response('',{status:404})}}]};
 const mf=new Miniflare(convertV4MiniflareOptions?convertV4MiniflareOptions(options):options);
 const db=await mf.getD1Database('DB'),origin='https://sn-crash.test';let cookie=checkpoint.cookie||'',ws;
 const call=(path,body)=>mf.dispatchFetch(origin+path,{method:'POST',headers:{'Content-Type':'application/json',Cookie:cookie},body:JSON.stringify(body)});
 const pulse=async()=>{const r=await call('/api/nhip',{o:0,s:null});assert.equal(r.status,200);return r.json();};
 const exp=async()=>JSON.parse((await db.prepare('SELECT data FROM characters WHERE user_id=? AND slot=0').bind(checkpoint.uid).first()).data).exp;
 const open=async()=>{
  const opened=await mf.dispatchFetch(origin+'/api/ws?zone='+zone,{headers:{Upgrade:'websocket',Origin:origin,Cookie:cookie}});assert.equal(opened.status,101);
  ws=opened.webSocket;ws.accept();ws.send(JSON.stringify({t:'vao',o:0,zone}));
 };
 const exchange=message=>new Promise((done,fail)=>{
  const timer=setTimeout(()=>{ws.removeEventListener('message',receive);fail(Error('QC state timeout'));},5000);
  function receive(event){const message=JSON.parse(event.data);if(message.t==='qc'){clearTimeout(timer);ws.removeEventListener('message',receive);done(message.p);}}
  ws.addEventListener('message',receive);ws.send(JSON.stringify(message));
 });
 // No finally/dispose here: checkpoints intentionally leave the runtime alive.
 if(phase==='seed'){
  const schema=new DatabaseSync(':memory:');
  try{for(const path of ['backend/schema.sql','portal/migrations/0001_portal.sql'])schema.exec(readFileSync(join(root,path),'utf8'));for(const row of schema.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 0 WHEN 'index' THEN 1 ELSE 2 END").all())await db.prepare(row.sql).run();}finally{schema.close();}
  const registered=await call('/api/dang-ky',{ten:'sncrash',mk:'snCrashLocal123'});assert.equal(registered.status,200);cookie=registered.headers.get('set-cookie').split(';')[0];
  const user=await db.prepare('SELECT id FROM users WHERE ten=?').bind('sncrash').first();
  await db.prepare('INSERT INTO characters(user_id,slot,data) VALUES(?,0,?)').bind(user.id,JSON.stringify({name:hero,lvl:75,exp:0,gold:0,bag:[],equip:{},skills:{},attr:{str:50000000},viTri:{z:zone,x:100,y:100}})).run();
  if(kind==='mcv')await db.prepare('INSERT INTO mcv(zone,data) VALUES(53,?)').bind(JSON.stringify({u:7,v:2,seq:4,het:Date.now()+120000,ds:Array.from({length:4},(_,i)=>({u:i+1,bai:53,x:100+i,y:100,mau:i===0?12345:180000,mauMax:180000,nhan:[],hoi:0})),cho:[]})).run();
  const initial=await pulse();await open();let mob,wave,deadline;
  if(kind==='qc'){
   await exchange({t:'qcVao'});const born=await exchange({t:'qcSinh',ds:[[588,1,0,1,100,100,0,0]]});assert.equal(born.q.length,1);
   mob=born.q[0][0];wave=born.sv;
  }else{
   const state=kind==='sn'?initial.snh:initial.mcv;mob=state.ds[0][0];
   if(kind==='sn'){assert.ok(Number.isSafeInteger(state.u)&&state.u>0);assert.ok(Number.isSafeInteger(state.het)&&state.het>Date.now());wave=state.u;deadline=state.het;}
   if(kind==='mcv'){assert.equal(state.ds[0][4],12345);await db.prepare('UPDATE mcv SET data=? WHERE zone=53').bind('stale-invalid-crash-fixture').run();}
  }
  await db.prepare("CREATE TRIGGER fail_crash_publish BEFORE INSERT ON room_rewards BEGIN SELECT RAISE(ABORT,'crash harness outage'); END").run();
  await db.prepare("CREATE TRIGGER fail_crash_checkpoint BEFORE INSERT ON room_reward_checkpoints BEGIN SELECT RAISE(ABORT,'crash checkpoint outage'); END").run();
  const closed=new Promise((done,fail)=>{const timer=setTimeout(()=>fail(Error('Expected downstream failure close')),5000);ws.addEventListener('close',e=>{clearTimeout(timer);done(e.code);},{once:true});});
  ws.send(JSON.stringify(kind==='qc'?{t:'qcd',d:[[mob,1]]}:{t:kind==='sn'?'nst':'mcv',u:mob,d:5000000}));assert.equal(await closed,1011);
  assert.equal((await db.prepare('SELECT COUNT(*) n FROM room_rewards').first()).n,0);
  assert.equal((await db.prepare('SELECT COUNT(*) n FROM room_reward_positions').first()).n,0);
  return {cookie,uid:user.id,mob,wave,deadline,started:Date.now()};
 }
 if(phase==='publish'){
  await db.prepare('DROP TRIGGER fail_crash_publish').run();let receipt;
  const deadline=Date.now()+35000;
  // Only D1 inspection: no HTTP or WS traffic wakes the room after restart.
  while(!receipt){receipt=await db.prepare('SELECT id,exp,claimed FROM room_rewards WHERE user_id=?').bind(checkpoint.uid).first();if(receipt)break;if(Date.now()>deadline)throw Error('Crash recovery alarm failed');await wait(100);}
  assert.ok(receipt.exp>0);assert.equal(receipt.claimed,0);assert.equal(await exp(),0);
  assert.equal((await db.prepare('SELECT COUNT(*) n FROM room_rewards').first()).n,1);
  const position=await db.prepare('SELECT producer,sequence,published_at FROM room_reward_positions WHERE receipt_id=?').bind(receipt.id).first();
  assert.ok(position&&/^combat:[0-9a-f]{64}$/.test(position.producer));assert.equal(position.sequence,1);assert.ok(Number.isSafeInteger(position.published_at)&&position.published_at>0);
  const publishedMs=Date.now()-checkpoint.started;await wait(700);
  assert.equal((await db.prepare('SELECT COUNT(*) n FROM room_reward_checkpoints').first()).n,0);
  await db.prepare('DROP TRIGGER fail_crash_checkpoint').run();let retired;
  const checkpointDeadline=Date.now()+35000;
  while(!retired){retired=await db.prepare('SELECT sequence,updated_at FROM room_reward_checkpoints WHERE producer=?').bind(position.producer).first();if(retired)break;if(Date.now()>checkpointDeadline)throw Error('Idle checkpoint recovery failed');await wait(100);}
  assert.equal(retired.sequence,1);assert.equal(await exp(),0);
  return {...checkpoint,receipt:receipt.id,reward:receipt.exp,position,retired,publishedMs,checkpointMs:Date.now()-checkpoint.started};
 }
 if(phase==='blocked'){
  assert.equal((await call('/api/nhip',{o:0,s:null})).status,500);
  assert.equal(await exp(),checkpoint.reward);assert.equal((await db.prepare('SELECT COUNT(*) n FROM room_rewards').first()).n,1);
  // Test-only DB repair: the source must remain durably blocked even after
  // the D1 value is restored. The parent repeats this phase in a cold process.
  await db.prepare('UPDATE room_reward_checkpoints SET sequence=? WHERE producer=?').bind(checkpoint.retired.sequence,checkpoint.position.producer).run();
  assert.equal((await call('/api/nhip',{o:0,s:null})).status,500);
  await mf.dispose();return checkpoint;
 }
 if(phase==='claim'||phase==='verify'){
  const out=await pulse();
  if(kind==='qc'){
   await open();const state=await exchange({t:'qcVao'});assert.equal(state.q.length,0);assert.equal(state.hp.length,0);assert.equal(state.sv,checkpoint.wave);
   if(phase==='verify'){const next=await exchange({t:'qcSinh',ds:[[588,1,0,1,100,100,0,0]]});assert.equal(next.q.length,1);assert.ok(next.q[0][0]>checkpoint.mob);}
  }else{
   const state=kind==='sn'?out.snh:out.mcv;
   const mob=state.ds.find(m=>m[0]===checkpoint.mob);
   if(kind==='sn'){assert.equal(state.u,checkpoint.wave);assert.equal(state.het,checkpoint.deadline);assert.equal(state.dem,1);assert.equal(mob[5],0);assert.equal(mob[8],hero);}
   else{assert.equal(mob[4],0);assert.equal(mob[7],1);assert.equal((await db.prepare('SELECT data FROM mcv WHERE zone=53').first()).data,'stale-invalid-crash-fixture');}
  }
  if(phase==='claim'){const reward=kind==='sn'?out[rewardKey][0]:out[rewardKey];assert.equal(reward.kn,checkpoint.reward);if(kind==='sn')assert.equal(reward.dem,1);}
  else assert.equal(out[rewardKey],undefined);
  assert.equal(await exp(),checkpoint.reward);assert.equal((await pulse())[rewardKey],undefined);assert.equal(await exp(),checkpoint.reward);
  const receipts=await db.prepare('SELECT id,claimed FROM room_rewards').all();assert.deepEqual(receipts.results,[{id:checkpoint.receipt,claimed:1}]);
  const positions=await db.prepare('SELECT producer,sequence,published_at FROM room_reward_positions').all();assert.deepEqual(positions.results,[checkpoint.position]);
  const retired=await db.prepare('SELECT sequence,updated_at FROM room_reward_checkpoints WHERE producer=?').bind(checkpoint.position.producer).first();assert.deepEqual(retired,checkpoint.retired);
  if(phase==='verify'){
   if(probeConflict)await db.prepare('UPDATE room_reward_checkpoints SET sequence=? WHERE producer=?').bind(checkpoint.retired.sequence+5,checkpoint.position.producer).run();
   try{ws?.close();}catch{}await mf.dispose();
  }
  return checkpoint;
 }
 throw Error('Unknown crash phase');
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
   const checkpoint = await worker(input);
   process.send({type:'checkpoint',checkpoint});
   if (['verify', 'blocked'].includes(input.phase)) {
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
 const temp=mkdtempSync(join(tmpdir(),'vltk-combat-crash-')),bundle=join(temp,'worker.mjs');let active;
 // Terminate only the exact child started below and its workerd descendants.
 async function killTree(child){
  if(child.exitCode!==null||child.signalCode!==null)return;
  assert.ok(Number.isSafeInteger(child.pid)&&child.pid>0&&child.pid!==process.pid);
  const closed=new Promise(done=>child.once('close',done));
  if (!windows) {
   process.kill(-child.pid, 'SIGKILL');
   await bounded(closed, 10000, 'terminated process group closure');
   assert.equal(child.signalCode, 'SIGKILL');
   return;
  }
  const killer=spawn('taskkill.exe',['/PID',String(child.pid),'/T','/F'],{windowsHide:true,stdio:'pipe'});
  let status;
  try{status=await bounded(new Promise((done,fail)=>{killer.once('error',fail);killer.once('close',done);}),10000,'taskkill');}
  catch(error){killer.kill();throw error;}
  assert.equal(status,0,'taskkill must acknowledge terminating the test tree');await bounded(closed,10000,'terminated child closure');
 }
 async function phase(name,checkpoint){
  const child=active=spawn(process.execPath,[self,'--child'],{cwd:root,env:process.env,detached:!windows,windowsHide:true,stdio:['ignore','pipe','pipe','ipc']});
  let output='';
  child.stdout.on('data',chunk=>{output+=chunk.toString();process.stdout.write(chunk);});child.stderr.on('data',chunk=>{output+=chunk.toString();process.stderr.write(chunk);});
  const closed=new Promise(done=>child.once('close',(code,signal)=>done({code,signal})));
  const result=await new Promise((done,fail)=>{
   const timer=setTimeout(()=>fail(Error('Crash phase timeout: '+name)),name==='publish'?80000:45000);
   const finish=(fn,value)=>{clearTimeout(timer);fn(value);};
   child.once('error',error=>finish(fail,error));
   child.once('message',message=>message.type==='checkpoint'?finish(done,message.checkpoint):finish(fail,Error(message.message)));
   child.once('close',code=>finish(fail,Error('Child closed before checkpoint: '+code)));
   child.send({phase:name,temp,bundle,kind:selected,probeConflict,checkpoint});
  });
  if(['verify','blocked'].includes(name)){assert.equal((await bounded(closed,10000,'graceful child closure')).code,0);}
  else{await killTree(child);console.log('PASS '+selected+' abruptly terminated acknowledged '+name+' checkpoint without dispose');}
  if(name==='publish')assert.ok(output.includes('qc-retry-publish-pending'),'must observe failed idle checkpoint attempt before recovery');
  active=null;return result;
 }
 try{
  const {build}=require('esbuild');const built=await build({entryPoints:[join(root,'backend/src/index.js')],bundle:true,write:false,format:'esm',platform:'browser',target:'es2022'});
  writeFileSync(bundle,built.outputFiles[0].contents);console.log('BUNDLE',JSON.stringify({bytes:built.outputFiles[0].contents.length,sha256:createHash('sha256').update(built.outputFiles[0].contents).digest('hex')}));
  let checkpoint=await phase('seed');checkpoint=await phase('publish',checkpoint);
  console.log('PASS '+selected+' idle alarm after abrupt death publishes one receipt and retries failed checkpoint before claim',JSON.stringify({publishedMs:checkpoint.publishedMs,checkpointMs:checkpoint.checkpointMs,exp:checkpoint.reward}));
  checkpoint=await phase('claim',checkpoint);await phase('verify',checkpoint);
  console.log('PASS '+selected+' repeated abrupt deaths preserve kill'+(selected==='sn'?', daily quota':'')+' and exactly-once EXP');
  if(probeConflict){await phase('blocked',checkpoint);await phase('blocked',checkpoint);console.log('PASS '+selected+' inconsistent source remains blocked across cold restart after test-only D1 repair');}
 }finally{
  if(active)await killTree(active);
  const path=resolve(temp);if(dirname(path)!==resolve(tmpdir())||!basename(path).startsWith('vltk-combat-crash-'))throw Error('unsafe crash test cleanup');
  rmSync(path,{recursive:true,force:true});
 }
}
