import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {join,resolve,relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readFileSync,mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
assert.ok(process.env.AUDIT_TOOL_MODULES,'AUDIT_TOOL_MODULES is required');
const require=createRequire(join(resolve(process.env.AUDIT_TOOL_MODULES),'_actor-queue.cjs'));
const {Miniflare}=require('miniflare'),{build}=require('esbuild');
const {convertV4MiniflareOptions}=await import('./miniflare-runtime.mjs');
const root=fileURLToPath(new URL('../../',import.meta.url)),origin='https://actor-queue.test',baseline=process.env.ACTOR_BASELINE_REF;
const plugins=[];
if(baseline){
  assert.match(baseline,/^[a-f0-9]{7,40}$/);assert.ok(process.env.AUDIT_SOURCE_REPO);
  const paths=new Set(['backend/src/phong/index.js','backend/src/phong/qc-storage.js','backend/src/phong/sn-admission.js','backend/src/api/nhip.js']);
  plugins.push({name:'baseline-source',setup(builder){builder.onLoad({filter:/[\\/]backend[\\/]src[\\/].*\.js$/},args=>{
    const path=relative(root,args.path).replaceAll('\\','/');
    if(paths.has(path))return {contents:execFileSync('git',['show',baseline+':'+path],{cwd:process.env.AUDIT_SOURCE_REPO,encoding:'utf8'}),loader:'js'};
  });}});
}
const bundle=await build({entryPoints:[join(root,'backend/test/actor-queue-entry.mjs')],bundle:true,write:false,format:'esm',platform:'browser',plugins});
let entered,validated,release;
const holdEntered=new Promise(resolve=>entered=resolve),oldValidated=new Promise(resolve=>validated=resolve),holdReleased=new Promise(resolve=>release=resolve);
const options={cf:false,port:0,resourcePersistencePath:mkdtempSync(join(tmpdir(),'actor-queue-')),workers:[{name:'actor-queue',modules:true,script:bundle.outputFiles[0].text,compatibilityDate:'2026-01-01',
  d1Databases:{DB:'actor-queue-local'},durableObjects:{PHONG:{className:'Phong',useSQLite:true}},bindings:{REALM_COMPAT:'1',SESSION_KEY:'local-actor-queue-fixture'},serviceBindings:{ASSETS:()=>new Response('',{status:404}),GATE:async request=>{
    if(new URL(request.url).pathname==='/hold'){entered();await holdReleased;}else validated();return new Response('released');
  }}}]};
const create=()=>new Miniflare(convertV4MiniflareOptions?convertV4MiniflareOptions(options):options);
let mf=create(),cookie='',sockets=[];
const call=(path,body)=>mf.dispatchFetch(origin+path,{method:body===undefined?'GET':'POST',headers:{Cookie:cookie,'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
const bounded=async promise=>{let timer;try{return await Promise.race([promise,new Promise((resolve,reject)=>timer=setTimeout(()=>reject(Error('actor gate timeout')),10000))]);}finally{clearTimeout(timer);}};
function exchange(ws,message){return bounded(new Promise(resolve=>{function receive(event){const data=JSON.parse(event.data);if(data.t==='qc'){ws.removeEventListener('message',receive);resolve(data.p);}}ws.addEventListener('message',receive);ws.send(JSON.stringify(message));}));}
const open=async()=>{const result=await mf.dispatchFetch(origin+'/api/ws?zone=319',{headers:{Upgrade:'websocket',Origin:origin,Cookie:cookie}});assert.equal(result.status,101);const ws=result.webSocket;ws.accept();sockets.push(ws);ws.send(JSON.stringify({t:'vao',o:0,zone:319}));return ws;};
const state=async()=>{const ns=await mf.getDurableObjectNamespace('PHONG');return ns.get(ns.idFromName('zone-319'));};
try{
  let db=await mf.getD1Database('DB');const schema=new DatabaseSync(':memory:');
  try{for(const path of ['backend/schema.sql','portal/migrations/0001_portal.sql'])schema.exec(readFileSync(join(root,path),'utf8'));
    for(const {sql} of schema.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 0 WHEN 'index' THEN 1 ELSE 2 END").all())await db.prepare(sql).run();
  }finally{schema.close();}
  const registration=await call('/api/dang-ky',{ten:'actorqueue',mk:'local-actor-queue-password'});assert.equal(registration.status,200);cookie=registration.headers.get('set-cookie').split(';')[0];
  const hero={name:'ActorHero',lvl:75,bag:[],equip:{},skills:{},attr:{str:500},viTri:{z:319,x:100,y:100}};
  await db.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').bind(JSON.stringify(hero)).run();
  let ws=await open();await exchange(ws,{t:'qcVao'});
  const spawned=await exchange(ws,{t:'qcSinh',ds:[[588,75,0,1,100,100,0,0]]}),id=spawned.q[0][0],hp=spawned.hp[0][1];
  const room=await state(),holding=room.fetch(origin+'/__hold');await bounded(holdEntered);
  const attack=exchange(ws,{t:'qcd',d:[[id,1]]});
  if(baseline)await bounded(oldValidated);
  hero.attr={};await db.prepare('UPDATE characters SET data=? WHERE user_id=1 AND slot=0').bind(JSON.stringify(hero)).run();
  release();await holding;const after=await attack;
  assert.equal(hp-after.hp[0][1],2,'an attack queued behind another action must read the new D1 actor, not the old 102-damage snapshot');
  console.log('PASS native queued actor read observes the D1 update made while the room was held');
  const before=await (await room.fetch(origin+'/__actor_state')).json(),view=before.actors.find(([key])=>key==='1:0')[1];assert.equal(view.version,1);
  for(const socket of sockets)try{socket.close();}catch{}sockets=[];await mf.dispose();mf=create();db=await mf.getD1Database('DB');
  const restored=await (await (await state()).fetch(origin+'/__actor_state')).json();assert.deepEqual(restored.actors,before.actors);assert.deepEqual(restored.hp,before.hp);
  console.log('PASS native actor fence and damage survive disposal and a new workerd instance');
  await db.prepare('UPDATE characters SET data=?,ver=0 WHERE user_id=1 AND slot=0').bind(JSON.stringify({...hero,attr:{str:500}})).run();
  ws=await open();const closed=bounded(new Promise(resolve=>ws.addEventListener('close',event=>resolve(event.code),{once:true})));ws.send(JSON.stringify({t:'qcd',d:[[id,1]]}));
  assert.equal(await closed,1008);
  const rejected=await (await (await state()).fetch(origin+'/__actor_state')).json();assert.deepEqual(rejected.hp,before.hp);assert.equal(rejected.actors.find(([key])=>key==='1:0')[1].version,1);
  console.log('PASS native restored actor fence rejects a lower D1 version without damage');
  console.log('BUNDLE',JSON.stringify({baseline:baseline||null,sha256:createHash('sha256').update(bundle.outputFiles[0].contents).digest('hex')}));
}finally{release();for(const ws of sockets)try{ws.close();}catch{}await mf.dispose();}
