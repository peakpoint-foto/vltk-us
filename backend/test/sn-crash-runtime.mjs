// Abrupt Windows process-tree death at acknowledged combat/reward checkpoints.
// Parent never calls dispose in the three crashed children; final child does.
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
if(process.platform!=='win32')throw Error('This harness validates Windows taskkill process-tree semantics');
const root=fileURLToPath(new URL('../../',import.meta.url)),self=fileURLToPath(import.meta.url);
const require=createRequire(join(resolve(process.env.AUDIT_TOOL_MODULES),'_audit.cjs'));
const {Miniflare,convertV4MiniflareOptions}=require('miniflare');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function bounded(promise,ms,label){
 let timer;
 try{return await Promise.race([promise,new Promise((_,fail)=>{timer=setTimeout(()=>fail(Error(label+' timeout')),ms);})]);}
 finally{clearTimeout(timer);}
}

async function worker({phase,temp,bundle,checkpoint={}}){
 const options={cf:false,resourcePersistencePath:temp,workers:[{name:'sn-crash',modules:true,script:readFileSync(bundle,'utf8'),compatibilityDate:'2026-01-01',d1Databases:{DB:'sn-crash-local'},durableObjects:{PHONG:{className:'Phong',useSQLite:true}},bindings:{SESSION_KEY:'sn-crash-local-only'},serviceBindings:{ASSETS:()=>new Response('',{status:404})}}]};
 const mf=new Miniflare(convertV4MiniflareOptions?convertV4MiniflareOptions(options):options);
 const db=await mf.getD1Database('DB'),origin='https://sn-crash.test';let cookie=checkpoint.cookie||'',ws;
 const call=(path,body)=>mf.dispatchFetch(origin+path,{method:'POST',headers:{'Content-Type':'application/json',Cookie:cookie},body:JSON.stringify(body)});
 const pulse=async()=>{const r=await call('/api/nhip',{o:0,s:null});assert.equal(r.status,200);return r.json();};
 const exp=async()=>JSON.parse((await db.prepare('SELECT data FROM characters WHERE user_id=? AND slot=0').bind(checkpoint.uid).first()).data).exp;
 // No finally/dispose here: checkpoints intentionally leave the runtime alive.
 if(phase==='seed'){
  const schema=new DatabaseSync(':memory:');
  try{for(const path of ['backend/schema.sql','portal/migrations/0001_portal.sql'])schema.exec(readFileSync(join(root,path),'utf8'));for(const row of schema.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 0 WHEN 'index' THEN 1 ELSE 2 END").all())await db.prepare(row.sql).run();}finally{schema.close();}
  const registered=await call('/api/dang-ky',{ten:'sncrash',mk:'snCrashLocal123'});assert.equal(registered.status,200);cookie=registered.headers.get('set-cookie').split(';')[0];
  const user=await db.prepare('SELECT id FROM users WHERE ten=?').bind('sncrash').first();
  await db.prepare('INSERT INTO characters(user_id,slot,data) VALUES(?,0,?)').bind(user.id,JSON.stringify({name:'SNCrashHero',lvl:75,exp:0,gold:0,bag:[],equip:{},skills:{},attr:{str:50000000},viTri:{z:37,x:100,y:100}})).run();
  const initial=await pulse(),mob=initial.snh.ds[0];
  const opened=await mf.dispatchFetch(origin+'/api/ws?zone=37',{headers:{Upgrade:'websocket',Origin:origin,Cookie:cookie}});assert.equal(opened.status,101);ws=opened.webSocket;ws.accept();ws.send(JSON.stringify({t:'vao',o:0,zone:37}));
  await db.prepare("CREATE TRIGGER fail_crash_publish BEFORE INSERT ON room_rewards BEGIN SELECT RAISE(ABORT,'crash harness outage'); END").run();
  const closed=new Promise((done,fail)=>{const timer=setTimeout(()=>fail(Error('Expected downstream failure close')),5000);ws.addEventListener('close',e=>{clearTimeout(timer);done(e.code);},{once:true});});
  ws.send(JSON.stringify({t:'nst',u:mob[0],d:5000000}));assert.equal(await closed,1011);
  assert.equal((await db.prepare('SELECT COUNT(*) n FROM room_rewards').first()).n,0);
  return {cookie,uid:user.id,mob:mob[0],wave:initial.snh.u,deadline:initial.snh.het,started:Date.now()};
 }
 if(phase==='publish'){
  await db.prepare('DROP TRIGGER fail_crash_publish').run();let receipt;
  const deadline=Date.now()+35000;
  // Only D1 inspection: no HTTP or WS traffic wakes the room after restart.
  while(!receipt){receipt=await db.prepare('SELECT id,exp,claimed FROM room_rewards WHERE user_id=?').bind(checkpoint.uid).first();if(receipt)break;if(Date.now()>deadline)throw Error('Crash recovery alarm failed');await wait(100);}
  assert.ok(receipt.exp>0);assert.equal(receipt.claimed,0);assert.equal(await exp(),0);
  assert.equal((await db.prepare('SELECT COUNT(*) n FROM room_rewards').first()).n,1);
  return {...checkpoint,receipt:receipt.id,reward:receipt.exp,publishedMs:Date.now()-checkpoint.started};
 }
 if(phase==='claim'||phase==='verify'){
  const out=await pulse();assert.equal(out.snh.u,checkpoint.wave);assert.equal(out.snh.het,checkpoint.deadline);assert.equal(out.snh.dem,1);
  const mob=out.snh.ds.find(m=>m[0]===checkpoint.mob);assert.equal(mob[5],0);assert.equal(mob[8],'SNCrashHero');
  if(phase==='claim'){assert.equal(out.snThuong[0].kn,checkpoint.reward);assert.equal(out.snThuong[0].dem,1);}
  else assert.equal(out.snThuong,undefined);
  assert.equal(await exp(),checkpoint.reward);assert.equal((await pulse()).snThuong,undefined);assert.equal(await exp(),checkpoint.reward);
  const receipts=await db.prepare('SELECT id,claimed FROM room_rewards').all();assert.deepEqual(receipts.results,[{id:checkpoint.receipt,claimed:1}]);
  if(phase==='verify')await mf.dispose();
  return checkpoint;
 }
 throw Error('Unknown crash phase');
}

if(process.argv.includes('--child')){
 process.once('message',async input=>{
  try{const checkpoint=await worker(input);process.send({type:'checkpoint',checkpoint});if(input.phase==='verify')process.disconnect();}
  catch(error){console.error(error);process.exitCode=1;process.send({type:'failure',message:error.message});}
 });
}else{
 const temp=mkdtempSync(join(tmpdir(),'vltk-sn-crash-')),bundle=join(temp,'worker.mjs');let active;
 // Terminate only the exact child started below and its workerd descendants.
 async function killTree(child){
  if(child.exitCode!==null||child.signalCode!==null)return;
  assert.ok(Number.isSafeInteger(child.pid)&&child.pid>0&&child.pid!==process.pid);
  const closed=new Promise(done=>child.once('close',done));
  const killer=spawn('taskkill.exe',['/PID',String(child.pid),'/T','/F'],{windowsHide:true,stdio:'pipe'});
  let status;
  try{status=await bounded(new Promise((done,fail)=>{killer.once('error',fail);killer.once('close',done);}),10000,'taskkill');}
  catch(error){killer.kill();throw error;}
  assert.equal(status,0,'taskkill must acknowledge terminating the test tree');await bounded(closed,10000,'terminated child closure');
 }
 async function phase(name,checkpoint){
  const child=active=spawn(process.execPath,[self,'--child'],{cwd:root,env:process.env,windowsHide:true,stdio:['ignore','pipe','pipe','ipc']});
  child.stdout.on('data',chunk=>process.stdout.write(chunk));child.stderr.on('data',chunk=>process.stderr.write(chunk));
  const closed=new Promise(done=>child.once('close',(code,signal)=>done({code,signal})));
  const result=await new Promise((done,fail)=>{
   const timer=setTimeout(()=>fail(Error('Crash phase timeout: '+name)),45000);
   const finish=(fn,value)=>{clearTimeout(timer);fn(value);};
   child.once('error',error=>finish(fail,error));
   child.once('message',message=>message.type==='checkpoint'?finish(done,message.checkpoint):finish(fail,Error(message.message)));
   child.once('close',code=>finish(fail,Error('Child closed before checkpoint: '+code)));
   child.send({phase:name,temp,bundle,checkpoint});
  });
  if(name==='verify'){assert.equal((await bounded(closed,10000,'graceful child closure')).code,0);}
  else{await killTree(child);console.log('PASS abruptly terminated acknowledged '+name+' checkpoint without dispose');}
  active=null;return result;
 }
 try{
  const {build}=require('esbuild');const built=await build({entryPoints:[join(root,'backend/src/index.js')],bundle:true,write:false,format:'esm',platform:'browser',target:'es2022'});
  writeFileSync(bundle,built.outputFiles[0].contents);console.log('BUNDLE',JSON.stringify({bytes:built.outputFiles[0].contents.length,sha256:createHash('sha256').update(built.outputFiles[0].contents).digest('hex')}));
  let checkpoint=await phase('seed');checkpoint=await phase('publish',checkpoint);
  console.log('PASS idle alarm after abrupt death publishes one receipt before claim',JSON.stringify({publishedMs:checkpoint.publishedMs,exp:checkpoint.reward}));
  checkpoint=await phase('claim',checkpoint);await phase('verify',checkpoint);
  console.log('PASS repeated abrupt deaths preserve kill, daily quota and exactly-once EXP');
 }finally{
  if(active)await killTree(active);
  const path=resolve(temp);if(dirname(path)!==resolve(tmpdir())||!basename(path).startsWith('vltk-sn-crash-'))throw Error('unsafe crash test cleanup');
  rmSync(path,{recursive:true,force:true});
 }
}
