// Full production Worker, cookie session, real local WebSocket, DO and D1.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve,join,dirname,basename} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {DatabaseSync} from 'node:sqlite';
import {activityFixtureIntent} from './activity-fixture-intents.mjs';
const modules=process.env.AUDIT_TOOL_MODULES||'C:/Users/Admin/AppData/Local/npm-cache/_npx/d77349f55c2be1c0/node_modules';
const require=createRequire(join(resolve(modules),'_vd_ws_audit.cjs'));
const {Miniflare,convertV4MiniflareOptions}=require('miniflare'),{build}=require('esbuild');
const root=fileURLToPath(new URL('../../',import.meta.url));
const bundle=await build({entryPoints:[join(root,'backend/src/index.js')],bundle:true,write:false,format:'esm',platform:'browser',target:'es2022'});
const temp=await mkdtemp(join(tmpdir(),'vltk-vd-ws-audit-'));
const options={resourcePersistencePath:temp,workers:[{name:'vd-ws-audit',modules:true,script:bundle.outputFiles[0].text,compatibilityDate:'2026-01-01',d1Databases:{DB:'vd-ws-only'},durableObjects:{PHONG:{className:'Phong',useSQLite:true}},bindings:{SESSION_KEY:'isolated-vd-runtime-secret'},serviceBindings:{ASSETS:()=>new Response('',{status:404})}}]};
const makeRuntime=()=>new Miniflare(convertV4MiniflareOptions(options));let mf=makeRuntime();
const sockets=[];
function waitFor(ws,predicate){return new Promise((done,fail)=>{
  const message=e=>{const value=JSON.parse(e.data);if(predicate(value)){clearTimeout(timer);ws.removeEventListener('message',message);done(value);}};
  const timer=setTimeout(()=>{ws.removeEventListener('message',message);fail(Error('Viem De WS reply timeout'));},5000);ws.addEventListener('message',message);
});}
try{
  let db=await mf.getD1Database('DB');const schema=new DatabaseSync(':memory:');
  for(const path of ['backend/schema.sql','portal/migrations/0001_portal.sql'])schema.exec(readFileSync(join(root,path),'utf8'));
  for(const row of schema.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 0 WHEN 'index' THEN 1 ELSE 2 END").all())await db.prepare(row.sql).run();schema.close();
  let cookie='';const call=async(path,body)=>{if(path==='/api/viem-de')body=await activityFixtureIntent(db,1,body,'vd');const r=await mf.dispatchFetch('https://vd-runtime.test'+path,{method:'POST',headers:{'Content-Type':'application/json',Cookie:cookie},body:JSON.stringify(body)});assert.equal(r.status,200,await r.clone().text());return r;};
  const registered=await call('/api/dang-ky',{ten:'vdwsuser',mk:'local-password-123'});cookie=registered.headers.get('set-cookie').split(';')[0];
  await db.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').bind(JSON.stringify({name:'OnlineActor',lvl:100,exp:0,gold:1000,bag:[],equip:{},skills:{},attr:{},viTri:{z:37,x:5000,y:5000}})).run();
  await call('/api/drink-stream',{o:0});
  await call('/api/viem-de',{o:0,viec:'vao'});
  let stream=null;
  async function connectRoom(){
    const result=await mf.dispatchFetch('https://vd-runtime.test/api/ws?zone=853',{headers:{Upgrade:'websocket',Cookie:cookie,Origin:'https://vd-runtime.test'}});assert.equal(result.status,101);const ws=result.webSocket;ws.accept();sockets.push(ws);
    const reply=waitFor(ws,m=>m.t==='vd'&&m.p);ws.send(JSON.stringify({t:'vao',o:0,zone:853}));ws.send(JSON.stringify({t:'vdVao',v:2,stream}));const p=(await reply).p;stream=p.stream;return{ws,p};
  }
  let {ws,p}=await connectRoom();assert.equal(p.dot,1);const target=p.q[0][0],before=new Map(p.hp).get(target);
  const preparing=waitFor(ws,m=>m.t==='vd'&&m.p?.gio>p.gio);ws.send(JSON.stringify({t:'vdd',v:2,epoch:p.epoch,stream,s:1,d:[[target,0]]}));assert.equal(new Map((await preparing).p.hp).get(target),before);
  await new Promise(done=>setTimeout(done,Math.max(0,Math.max(p.bd,p.sinh)-Date.now()+30)));
  const oldPacket={t:'vdd',v:2,epoch:p.epoch,stream,s:2,d:[[target,0]]};const hit=waitFor(ws,m=>m.t==='vd'&&m.p?.ack===2);ws.send(JSON.stringify(oldPacket));p=(await hit).p;const after=new Map(p.hp).get(target);assert.ok(after<before);
  console.log('PASS production cookie-authenticated Viem De WS admission and persisted damage acknowledgement');
  ws.close();await mf.dispose();mf=makeRuntime();db=await mf.getD1Database('DB');
  ({ws,p}=await connectRoom());assert.equal(new Map(p.hp).get(target),after);
  const replay=waitFor(ws,m=>m.t==='vd'&&m.p?.ack===2);ws.send(JSON.stringify(oldPacket));assert.equal(new Map((await replay).p.hp).get(target),after);
  console.log('PASS production WS replay after workerd restart preserves HP and returns the stored per-stream ACK');
  ws.send(JSON.stringify({t:'vdh',v:2,epoch:p.epoch,stream,q:[[target,300,400,0]]}));
  // Position updates broadcast only to other members; verify the sender stays
  // healthy using the next damage acknowledgement instead of waiting for echo.
  const nextHit=waitFor(ws,m=>m.t==='vd'&&m.p?.ack===3);ws.send(JSON.stringify({t:'vdd',v:2,epoch:p.epoch,stream,s:3,d:[[target,0]]}));const nextState=(await nextHit).p;assert.ok(new Map(nextState.hp).get(target)<after,'post-restart hit must reduce HP, not merely advance acknowledgement');
  console.log('PASS new local workerd process restores persisted room progress/session and accepts scoped WS events');
  const exited=await (await call('/api/viem-de',{o:0,viec:'ra'})).json();assert.equal(exited.nv.gold,1000);assert.equal(exited.nv.vd.dang,null);
  const closed=new Promise((done,fail)=>{const timer=setTimeout(()=>fail(Error('departed Viem De socket stayed open')),5000);ws.addEventListener('close',e=>{clearTimeout(timer);done(e.code);},{once:true});});ws.send(JSON.stringify({t:'vdd',v:2,epoch:p.epoch,stream,s:4,d:[[target,0]]}));assert.equal(await closed,1008);
  assert.equal((await db.prepare('SELECT count(*) n FROM viem_de WHERE user_id=1').first()).n,1);
  console.log('PASS production HTTP exit settles once and revokes old-room combat connection');
}finally{
  for(const ws of sockets)try{ws.close();}catch{}await mf.dispose();
  const absolute=resolve(temp);if(dirname(absolute)!==resolve(tmpdir())||!basename(absolute).startsWith('vltk-vd-ws-audit-'))throw Error('unsafe test cleanup target');
  await rm(absolute,{recursive:true,force:true});
}
