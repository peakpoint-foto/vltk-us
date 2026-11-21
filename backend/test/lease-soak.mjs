// Wall-clock local soak across the real five-minute WS lease. No fake clocks,
// remote bindings, or shorter-duration success mode.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve,join} from 'node:path';
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
if(!process.env.AUDIT_TOOL_MODULES)throw new Error('Set AUDIT_TOOL_MODULES to local tooling node_modules');
const require=createRequire(join(resolve(process.env.AUDIT_TOOL_MODULES),'_audit.cjs'));
const {Miniflare}=require('miniflare'),{build}=require('esbuild');
const {convertV4MiniflareOptions}=await import('./miniflare-runtime.mjs');
const requestedDuration=Number(process.env.LEASE_SOAK_MS || 330000);
if(!Number.isSafeInteger(requestedDuration)||requestedDuration<330000)throw new Error('LEASE_SOAK_MS must be an integer of at least 330000');
const root=fileURLToPath(new URL('../../',import.meta.url));
const reportFile=requestedDuration===330000?'lease-soak.json':`lease-soak-${requestedDuration}.json`;
const output=join(root,'docs/AUDIT-ONLINE-20261113-2237',reportFile);
const bundle=await build({entryPoints:[join(root,'backend/src/index.js')],bundle:true,write:false,format:'esm',platform:'browser',target:'es2022'});
const options={cf:false,workers:[{name:'lease-soak',modules:true,script:bundle.outputFiles[0].text,compatibilityDate:'2026-01-01',d1Databases:{DB:'lease-soak-local-only'},durableObjects:{PHONG:{className:'Phong',useSQLite:true}},bindings:{REALM_COMPAT:'1',SESSION_KEY:'lease-soak-local-only'},serviceBindings:{ASSETS:()=>new Response('',{status:404})}}]};
const mf=new Miniflare(convertV4MiniflareOptions?convertV4MiniflareOptions(options):options),sockets=[],closed=new Map();
const report={scope:'one account, three rooms, one active and two idle sockets; local workerd/D1/DO only',requestedDuration,status:'running',bundleSha256:createHash('sha256').update(bundle.outputFiles[0].contents).digest('hex'),samples:[],pulseMs:[],wsMs:[]};
const save=()=>writeFileSync(output,JSON.stringify(report,null,2)+'\n');
// Miniflare 3 trên Windows ném ECONNRESET từ client ws nội bộ khi dispose() đóng socket còn mở;
// lỗi tới SAU khi mọi assertion đã qua nên chỉ bỏ qua đúng lỗi đó khi report.status === 'passed'.
// Mọi lỗi khác (và mọi lỗi trước khi PASS) vẫn ném như cũ.
process.on('uncaughtException',error=>{
  if(report.status==='passed'&&(error?.code==='ECONNRESET'||error?.errno===-4077))return;
  throw error;
});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const until=async(fn)=>{const end=Date.now()+5000;while(!(await fn())){if(Date.now()>end)throw new Error('lease cleanup timeout');await wait(50);}};
function accept(response){assert.equal(response.status,101);const ws=response.webSocket;ws.accept();sockets.push(ws);ws.addEventListener('close',event=>closed.set(ws,event.code));return ws;}
function qcSend(ws,message){return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{ws.removeEventListener('message',receive);reject(new Error('QC response timeout'));},5000);function receive(event){const m=JSON.parse(event.data);if(m.t==='qc'){clearTimeout(timer);ws.removeEventListener('message',receive);resolve(m.p);}}ws.addEventListener('message',receive);ws.send(JSON.stringify(message));});}
try{
  const db=await mf.getD1Database('DB'),schema=new DatabaseSync(':memory:');
  try{for(const path of ['backend/schema.sql','portal/migrations/0001_portal.sql'])schema.exec(readFileSync(join(root,path),'utf8'));for(const row of schema.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 0 WHEN 'index' THEN 1 ELSE 2 END").all())await db.prepare(row.sql).run();}finally{schema.close();}
  let cookie='';
  const call=(path,body)=>mf.dispatchFetch('https://lease-soak.test'+path,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json',Cookie:cookie},body:body===undefined?undefined:JSON.stringify(body)});
  const registered=await call('/api/dang-ky',{ten:'leasesoak',mk:'leaseSoakLocal123'});assert.equal(registered.status,200);cookie=registered.headers.get('set-cookie').split(';')[0];
  const user=await db.prepare('SELECT id FROM users WHERE ten=?').bind('leasesoak').first(),zones=[319,37,53];
  for(let slot=0;slot<zones.length;slot++)await db.prepare('INSERT INTO characters(user_id,slot,data) VALUES(?,?,?)').bind(user.id,slot,JSON.stringify({name:'LeaseHero'+slot,lvl:75,exp:0,gold:0,bag:[],equip:{},skills:{},attr:{},viTri:{z:zones[slot],x:100,y:100}})).run();
  const open=zone=>mf.dispatchFetch('https://lease-soak.test/api/ws?zone='+zone,{headers:{Upgrade:'websocket',Origin:'https://lease-soak.test',Cookie:cookie}});
  for(let slot=0;slot<zones.length;slot++){const ws=accept(await open(zones[slot]));ws.send(JSON.stringify({t:'vao',o:slot,zone:zones[slot]}));await qcSend(ws,{t:'qcVao'});}
  assert.equal((await open(319)).status,429);
  const initial=(await db.prepare('SELECT sock,het FROM ws_so WHERE user_id=?').bind(user.id).all()).results;assert.equal(initial.length,3);
  const initialMax=Math.max(...initial.map(r=>r.het)),started=Date.now(),duration=Math.max(requestedDuration,initialMax-started+30000);
  report.started=started;report.initialLeaseMax=initialMax;report.durationMs=duration;save();
  const spawned=await qcSend(sockets[0],{t:'qcSinh',ds:[[588,1,0,1,100,100,0,0]]});assert.equal(spawned.q.length,1);const target=spawned.q[0][0];
  let tick=0,nextSample=0;
  while(Date.now()-started<duration){
    assert.equal(closed.size,0,'a valid active/idle socket closed during soak');
    let before=performance.now();const pulse=await call('/api/nhip',{o:0,s:{z:319,x:100,y:100},hp:100,mp:100});assert.equal(pulse.status,200);await pulse.arrayBuffer();report.pulseMs.push(performance.now()-before);
    before=performance.now();const state=await qcSend(sockets[0],{t:'qcd',d:[[target,1]]});assert.equal(state.q.length,1);report.wsMs.push(performance.now()-before);
    if(Date.now()-started>=nextSample){const leases=(await db.prepare('SELECT sock,het FROM ws_so WHERE user_id=?').bind(user.id).all()).results;assert.equal(leases.length,3);assert.ok(leases.every(r=>r.het>Date.now()));const sample={elapsedMs:Date.now()-started,leases:leases.length,minExpiry:Math.min(...leases.map(r=>r.het)),pulses:report.pulseMs.length};report.samples.push(sample);save();console.log('SOAK',JSON.stringify(sample));nextSample+=60000;}
    tick++;await wait(Math.max(0,started+tick*1000-Date.now()));
  }
  report.elapsedMs=Date.now()-started;assert.ok(Date.now()>initialMax,'soak did not cross original lease expiry');
  const renewed=(await db.prepare('SELECT het FROM ws_so WHERE user_id=?').bind(user.id).all()).results;assert.equal(renewed.length,3);assert.ok(renewed.every(r=>r.het>initialMax+180000));assert.equal((await open(319)).status,429);
  console.log('PASS active and idle leases renew beyond original five-minute expiry');
  sockets[1].close();await until(async()=>Number((await db.prepare('SELECT COUNT(*) n FROM ws_so WHERE user_id=?').bind(user.id).first()).n)===2);
  const replacement=accept(await open(37));replacement.send(JSON.stringify({t:'vao',o:1,zone:37}));await qcSend(replacement,{t:'qcVao'});
  console.log('PASS closing one room frees exactly one slot for reconnection');
  assert.equal((await call('/api/dang-xuat',{})).status,200);sockets[0].send(JSON.stringify({t:'qcVao'}));
  const revokedAt=Date.now();while(![sockets[0],sockets[2],replacement].every(ws=>closed.get(ws)===4001)){if(Date.now()-revokedAt>40000)throw new Error('idle revocation timeout after soak');await wait(100);}
  await until(async()=>Number((await db.prepare('SELECT COUNT(*) n FROM ws_so WHERE user_id=?').bind(user.id).first()).n)===0);
  assert.equal((await open(319)).status,401);report.revocationMs=Date.now()-revokedAt;
  const stats=values=>{const sorted=[...values].sort((a,b)=>a-b),at=p=>sorted[Math.min(sorted.length-1,Math.floor(sorted.length*p))];return {count:values.length,p50:at(.5),p95:at(.95),p99:at(.99),max:sorted.at(-1)};};
  report.pulseStats=stats(report.pulseMs);report.wsStats=stats(report.wsMs);report.status='passed';report.finalLeaseCount=0;save();
  console.log('PASS post-soak revocation closes active/idle sockets and releases all leases');console.log('SUMMARY',JSON.stringify({elapsedMs:report.elapsedMs,revocationMs:report.revocationMs,pulseStats:report.pulseStats,wsStats:report.wsStats}));
}catch(error){report.status='failed';report.error=error.message;save();throw error;}
finally{
  // Đóng proxy socket trước rồi chờ một nhịp: dispose() ngay sẽ làm client ws bên trong
  // miniflare nhận ECONNRESET sau khi test đã PASS (unhandled 'error' → exit 1).
  for(const ws of sockets)try{ws.close(1000,'ket thuc');}catch{}
  await wait(500);
  try{await mf.dispose();}catch{}
}
