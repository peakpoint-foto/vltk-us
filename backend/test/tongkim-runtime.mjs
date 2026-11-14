// Local workerd/D1/DO only. No remote bindings or deployed worker calls.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve, join } from 'node:path';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { tinhChiso } from '../src/chiso.js';
import { GH } from '../src/gioihan.js';
const camp=JSON.parse(readFileSync(new URL('../src/tong-kim.json',import.meta.url),'utf8')).phe[0].hau.diem[0];
if(!process.env.AUDIT_TOOL_MODULES) throw new Error('Set AUDIT_TOOL_MODULES to local tooling node_modules');
const require=createRequire(join(resolve(process.env.AUDIT_TOOL_MODULES),'_audit.cjs'));
const {Miniflare,convertV4MiniflareOptions}=require('miniflare'),{build}=require('esbuild');
const root=fileURLToPath(new URL('../../',import.meta.url));
const bundle=await build({entryPoints:[join(root,'backend/src/index.js')],bundle:true,write:false,format:'esm',platform:'browser',target:'es2022'});
const options={cf:false,workers:[{name:'tk-audit',modules:true,script:bundle.outputFiles[0].text,compatibilityDate:'2026-01-01',
  d1Databases:{DB:'tk-local-only'},durableObjects:{PHONG:{className:'Phong',useSQLite:true}},
  bindings:{SESSION_KEY:'local-tk-runtime-only'},serviceBindings:{ASSETS:()=>new Response('',{status:404})}}]};
const mf=new Miniflare(convertV4MiniflareOptions?convertV4MiniflareOptions(options):options);
let ws, victimWs;
try {
  const db=await mf.getD1Database('DB'),schema=new DatabaseSync(':memory:');
  try {
    for(const path of ['backend/schema.sql','portal/migrations/0001_portal.sql'])schema.exec(readFileSync(join(root,path),'utf8'));
    for(const row of schema.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 0 WHEN 'index' THEN 1 ELSE 2 END").all())await db.prepare(row.sql).run();
  } finally {schema.close();}
  let cookie='';
  const call=(path,body)=>mf.dispatchFetch('https://tk-runtime.test'+path,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json',Cookie:cookie},body:body===undefined?undefined:JSON.stringify(body)});
  const registered=await call('/api/dang-ky',{ten:'tkruntime',mk:'runtimeTKpassword123'});
  assert.equal(registered.status,200);cookie=registered.headers.get('set-cookie').split(';')[0];
  const user=await db.prepare('SELECT id FROM users WHERE ten=?').bind('tkruntime').first();
  await db.prepare('UPDATE users SET admin=1 WHERE id=?').bind(user.id).run();
  await db.prepare('INSERT INTO characters(user_id,slot,data) VALUES(?,0,?)').bind(user.id,JSON.stringify({name:'TKRuntimeHero',lvl:100,exp:0,gold:0,bag:[],equip:{},skills:{},attr:{},viTri:{z:37,x:1,y:1}})).run();
  const menu=await call('/api/tong-kim',{o:0,viec:'mo'});assert.equal(menu.status,200);assert.equal((await menu.json()).mo.phe,-1);
  console.log('PASS workerd fresh-schema TK menu without schema healing');
  assert.equal((await call('/api/tong-kim',{o:0,viec:'phe',x:0})).status,200);
  const opened=await call('/api/tong-kim',{o:0,viec:'moTran'});assert.equal(opened.status,200);
  const match=(await opened.json()).tran;assert.ok(match?.id>0);
  console.log('PASS workerd TK match insert returns real D1 identity');
  const entered=await call('/api/tong-kim',{o:0,viec:'vao'});assert.equal(entered.status,200);assert.equal((await entered.json()).vao.zone,380);
  const row=await db.prepare('SELECT data FROM characters WHERE user_id=? AND slot=0').bind(user.id).first();
  const landed=JSON.parse(row.data);assert.deepEqual(landed.viTri,{z:380,x:camp[0],y:camp[1]});
  assert.deepEqual({z:landed.srv.vt.z,x:landed.srv.vt.x,y:landed.srv.vt.y},landed.viTri);
  const jump=await call('/api/nhip',{o:0,s:{z:380,x:100000,y:100000}});assert.equal(jump.status,200,await jump.clone().text());
  const afterJump=JSON.parse((await db.prepare('SELECT data FROM characters WHERE user_id=? AND slot=0').bind(user.id).first()).data);
  assert.deepEqual(afterJump.viTri,landed.viTri);
  console.log('PASS workerd server transfer fixes the landing point before the first pulse');
  const pulse=await call('/api/nhip',{o:0,s:{z:380,x:camp[0],y:camp[1]}});assert.equal(pulse.status,200,await pulse.clone().text());
  console.log('PASS workerd authorized TK entry persists and accepts pulse');
  const upgrade=await mf.dispatchFetch('https://tk-runtime.test/api/ws?zone=380',{headers:{Upgrade:'websocket',Cookie:cookie,Origin:'https://tk-runtime.test'}});
  assert.equal(upgrade.status,101);ws=upgrade.webSocket;ws.accept();
  const welcome=new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(new Error('TK WS join timed out')),5000);
    ws.addEventListener('message',function receive(event){const m=JSON.parse(event.data);if(m.t==='tkMo'){clearTimeout(timer);ws.removeEventListener('message',receive);resolve(m);}});
  });
  ws.send(JSON.stringify({t:'vao',o:0,zone:380}));assert.equal((await welcome).bai,380);
  console.log('PASS workerd TK WebSocket joins the server-authorized room');
  // A second authenticated player observes the actual victim wire. A later
  // accepted hit is the FIFO barrier proving earlier rejected hits were read.
  const attackerCookie=cookie;
  const second=await call('/api/dang-ky',{ten:'tkvictim',mk:'runtimeTKpassword123'});
  assert.equal(second.status,200);cookie=second.headers.get('set-cookie').split(';')[0];
  const victimUser=await db.prepare('SELECT id FROM users WHERE ten=?').bind('tkvictim').first();
  await db.prepare('INSERT INTO characters(user_id,slot,data) VALUES(?,0,?)').bind(victimUser.id,JSON.stringify({name:'TKVictim',lvl:100,exp:0,gold:0,bag:[],equip:{},skills:{},attr:{},viTri:{z:37,x:1,y:1}})).run();
  assert.equal((await call('/api/tong-kim',{o:0,viec:'phe',x:1})).status,200);
  assert.equal((await call('/api/tong-kim',{o:0,viec:'vao'})).status,200);
  const victimUpgrade=await mf.dispatchFetch('https://tk-runtime.test/api/ws?zone=380',{headers:{Upgrade:'websocket',Cookie:cookie,Origin:'https://tk-runtime.test'}});
  assert.equal(victimUpgrade.status,101);victimWs=victimUpgrade.webSocket;victimWs.accept();
  const victimHits=[];let victimState;
  const joined=new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(new Error('Victim join timed out')),5000);
    victimWs.addEventListener('message',function receive(event){const m=JSON.parse(event.data);if(m.t==='tkt')victimHits.push(m);if(m.t==='tk')victimState=m.p;if(m.t==='tkMo'){clearTimeout(timer);resolve(m);}});
  });
  victimWs.send(JSON.stringify({t:'vao',o:0,zone:380}));await joined;
  cookie=attackerCookie;
  const attackOpened=await call('/api/drink-stream',{o:0});assert.equal(attackOpened.status,200);const attackStream=(await attackOpened.json()).drinks.stream;
  const actorRow=await db.prepare('SELECT id,data FROM characters WHERE user_id=? AND slot=0').bind(user.id).first();
  let actorHero=JSON.parse(actorRow.data);const frame={cid:actorRow.id,epoch:actorHero.srv.travelEpoch??0};
  const initialVictim=await db.prepare('SELECT id,data FROM characters WHERE user_id=? AND slot=0').bind(victimUser.id).first(),target={cid:initialVictim.id,epoch:JSON.parse(initialVictim.data).srv.travelEpoch??0};
  let attackSeq=0;const hit=patch=>({t:'tkn',ai:'TKVictim',frame,target,ref:'',v:1,attack:{stream:attackStream,seq:++attackSeq},...patch});
  const barrier=new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(new Error('Accepted TK hit timed out')),5000);
    victimWs.addEventListener('message',function receive(event){const m=JSON.parse(event.data);if(m.t==='tkt'){clearTimeout(timer);victimWs.removeEventListener('message',receive);resolve(m);}});
  });
  ws.send(JSON.stringify(hit({ref:'2222',st:{cg:999}})));
  ws.send(JSON.stringify(hit({v:999999999,st:{doc:[999999,27,1]}})));
  const initialHit=hit();ws.send(JSON.stringify(initialHit));
  const accepted=await barrier;
  const expected=Math.max(1,Math.round((tinhChiso(landed).dmg[0]+tinhChiso(landed).dmg[1])/2*GH.pvp.heSoThuong));
  assert.deepEqual(victimHits,[accepted]);assert.equal(accepted.v,expected);assert.equal(accepted.st,null);
  assert.equal(accepted.canonical,1);assert.equal(accepted.health.hp,(JSON.parse(initialVictim.data).srv.mau?.hp??tinhChiso(JSON.parse(initialVictim.data)).hpMax)-expected);
  assert.equal(accepted.ai,'TKRuntimeHero');
  console.log('PASS workerd victim wire: two rejected claims emit nothing, accepted hit carries server damage '+expected);
  cookie=attackerCookie;
  const waitFor=(socket,predicate,send)=>new Promise((resolve,reject)=>{
    const receive=event=>{const message=JSON.parse(event.data);if(predicate(message)){clearTimeout(timer);socket.removeEventListener('message',receive);resolve(message);}};
    const timer=setTimeout(()=>{socket.removeEventListener('message',receive);reject(new Error('TK actor barrier timed out'));},5000);
    socket.addEventListener('message',receive);send();
  });
  const victimAfter=await db.prepare('SELECT data,ver FROM characters WHERE user_id=? AND slot=0').bind(victimUser.id).first();
  const replay=await waitFor(victimWs,m=>m.t==='tkt'&&m.v===0,()=>ws.send(JSON.stringify(initialHit)));
  assert.equal(replay.health.hp,accepted.health.hp);assert.deepEqual(await db.prepare('SELECT data,ver FROM characters WHERE user_id=? AND slot=0').bind(victimUser.id).first(),victimAfter);
  console.log('PASS workerd exact registered hit replay has no second HP or cursor effect');
  actorHero=JSON.parse((await db.prepare('SELECT data FROM characters WHERE user_id=? AND slot=0').bind(user.id).first()).data);
  actorHero.srv.mau={hp:0,mp:0,t:Date.now()};actorHero.srv.chet={id:crypto.randomUUID(),luc:Date.now()-9000};
  const beforeDeathVersion=(await db.prepare('SELECT ver FROM characters WHERE user_id=? AND slot=0').bind(user.id).first()).ver;
  await db.prepare('UPDATE characters SET data=?,ver=ver+1 WHERE user_id=? AND slot=0').bind(JSON.stringify(actorHero),user.id).run();
  assert.equal((await db.prepare('SELECT ver FROM characters WHERE user_id=? AND slot=0').bind(user.id).first()).ver,beforeDeathVersion+1);
  const victimRow=await db.prepare('SELECT data FROM characters WHERE user_id=? AND slot=0').bind(victimUser.id).first(),victimPosition=JSON.parse(victimRow.data).viTri;
  // Closing on an invalid slot rejoin is a terminal FIFO barrier: these
  // corpse packets must finish before D1 is changed by the later revive.
  const closed=new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(new Error('TK corpse queue close timed out')),5000);
    ws.addEventListener('close',event=>{clearTimeout(timer);resolve(event);},{once:true});
  });
    ws.send(JSON.stringify(hit({st:{cg:999}})));
    ws.send(JSON.stringify({t:'tkd',frame,d:[[9000,999999]],st:[[9000,99,99]]}));
    ws.send(JSON.stringify({t:'tkh',frame,q:[['TKVictim',1,1],[9000,1,1]]}));
    ws.send(JSON.stringify({t:'vao',o:1,zone:380}));
  const closeEvent=await closed;assert.equal(closeEvent.code,1008);assert.equal(closeEvent.reason,'sai bai hoac nhan vat');assert.equal(victimHits.filter(m=>m.v>0).length,1);
  console.log('PASS workerd D1 corpse cannot attack or control bot/player positions despite alive room state');
  const openedStream=await call('/api/drink-stream',{o:0});assert.equal(openedStream.status,200);const stream=(await openedStream.json()).drinks.stream;
  const revive=await call('/api/travel',{o:0,kind:'revive',death:actorHero.srv.chet.id,intent:{...frame,stream,seq:1,from:380}});
  assert.equal(revive.status,200,await revive.clone().text());const revived=await revive.json(),newFrame={cid:frame.cid,epoch:revived.character.epoch};
  const reconnect=await mf.dispatchFetch('https://tk-runtime.test/api/ws?zone=380',{headers:{Upgrade:'websocket',Cookie:cookie,Origin:'https://tk-runtime.test'}});
  assert.equal(reconnect.status,101);ws=reconnect.webSocket;ws.accept();
  await waitFor(ws,m=>m.t==='tkMo',()=>ws.send(JSON.stringify({t:'vao',o:0,zone:380})));
  const newHit=await waitFor(victimWs,m=>m.t==='tkt'&&m.v>0,()=>{
    ws.send(JSON.stringify(hit()));
    ws.send(JSON.stringify(hit({frame:newFrame,ref:undefined,src:'2222'})));
    ws.send(JSON.stringify(hit({frame:newFrame})));
  });
  assert.equal(victimHits.filter(m=>m.v>0).length,2);assert.equal(newHit.v,expected);assert.equal(newHit.st,null);assert.equal(newHit.health.hp,accepted.health.hp-expected);
  assert.equal(victimState.chu,'');assert.equal(victimState.serverBots,1);
  assert.deepEqual(victimState.vt.find(row=>row[0]==='TKVictim'),['TKVictim',victimPosition.x,victimPosition.y]);
  assert.equal(victimState.hp.find(row=>row[0]===9000)[1],500000);
  console.log('PASS workerd old World frame and legacy src cannot cross server revive; current frame resumes combat');
  const score='INSERT INTO tk_nguoi(ten,tran_id,phe,ha,chet) VALUES(?,?,0,1,0) ON CONFLICT(ten,tran_id) DO UPDATE SET ha=ha+1';
  await db.prepare(score).bind('TKRuntimeHero',match.id).run();await db.prepare(score).bind('TKRuntimeHero',match.id).run();
  assert.equal((await db.prepare('SELECT ha FROM tk_nguoi WHERE ten=? AND tran_id=?').bind('TKRuntimeHero',match.id).first()).ha,2);
  const ended=await call('/api/tong-kim',{o:0,viec:'ketTran',diemTong:100,diemKim:50});assert.equal(ended.status,200,await ended.clone().text());assert.equal((await ended.json()).dsThuong.length,1);
  const receipts=await db.prepare('SELECT COUNT(*) AS n FROM tk_thuong WHERE tran_id=?').bind(match.id).first();assert.equal(receipts.n,1);
  assert.equal((await call('/api/tong-kim',{o:0,viec:'ketTran'})).status,409);
  console.log('PASS workerd declared TK ranking and reward tables support a complete match');
  if(process.env.TK_AUDIT_REPORT)writeFileSync(process.env.TK_AUDIT_REPORT,JSON.stringify({
    phase:'TK hit admission',scope:'Local workerd + D1 + two authenticated WebSockets; no deployed edge or full game UI',
    workerSha256:createHash('sha256').update(bundle.outputFiles[0].text).digest('hex'),
    sourceSha256:createHash('sha256').update(readFileSync(join(root,'backend/src/phong/tongkim.js'))).digest('hex'),
    rejectedBeforeBarrier:['unlearned skill with forged stun','exaggerated damage with forged poison'],
    victimHits:[accepted],expectedDamage:expected,groups:10,result:'PASS',
    actorAdmission:{deadActorNoHit:true,serverBots:victimState.serverBots,forgedPositionDenied:true,oldFrame:frame,newFrame,laterVictimHits:[newHit]},
  },null,2)+'\n');
} finally {
  try{ws?.close();}catch{}
  try{victimWs?.close();}catch{}
  await mf.dispose();
}
