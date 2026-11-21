import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {validQcSpawn} from '../src/quai-chung-spawn.js';
assert.ok(process.env.AUDIT_TOOL_MODULES,'AUDIT_TOOL_MODULES is required');
const require=createRequire(join(resolve(process.env.AUDIT_TOOL_MODULES),'_qc-enabled.cjs'));
const {Miniflare}=require('miniflare'),{build}=require('esbuild');
const {convertV4MiniflareOptions}=await import('./miniflare-runtime.mjs');
const root=fileURLToPath(new URL('../../',import.meta.url)),origin='https://qc-enabled.test';
const bundle=await build({entryPoints:[join(root,'backend/test/qc-enabled-entry.mjs')],bundle:true,write:false,format:'esm',platform:'browser'});
const options={cf:false,port:0,workers:[{name:'qc-enabled',modules:true,script:bundle.outputFiles[0].text,compatibilityDate:'2026-01-01',
  d1Databases:{DB:'qc-enabled-local'},durableObjects:{PHONG:{className:'Phong',useSQLite:true}},bindings:{REALM_COMPAT:'1',SESSION_KEY:'local-qc-enabled-fixture'},serviceBindings:{ASSETS:()=>new Response('',{status:404})}}]};
const mf=new Miniflare(convertV4MiniflareOptions?convertV4MiniflareOptions(options):options),sockets=[];
let cookie='';
const call=(path,body)=>mf.dispatchFetch(origin+path,{method:body===undefined?'GET':'POST',headers:{Cookie:cookie,'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
function exchange(ws,message){return new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>{ws.removeEventListener('message',receive);reject(Error('QC reply timeout'));},5000);
  function receive(event){const data=JSON.parse(event.data);if(data.t==='qc'){clearTimeout(timer);ws.removeEventListener('message',receive);resolve(data.p);}}
  ws.addEventListener('message',receive);ws.send(JSON.stringify(message));
});}
try{
  const db=await mf.getD1Database('DB'),schema=new DatabaseSync(':memory:');
  try{
    for(const path of ['backend/schema.sql','portal/migrations/0001_portal.sql'])schema.exec(readFileSync(join(root,path),'utf8'));
    for(const {sql} of schema.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 0 WHEN 'index' THEN 1 ELSE 2 END").all())await db.prepare(sql).run();
  }finally{schema.close();}
  const registered=await call('/api/dang-ky',{ten:'qcenabled',mk:'local-qc-enabled-password'});assert.equal(registered.status,200);cookie=registered.headers.get('set-cookie').split(';')[0];
  const {id:uid}=await db.prepare('SELECT id FROM users WHERE ten=?').bind('qcenabled').first();
  const profiles=JSON.parse(readFileSync(join(root,'backend/src/quai-chung-config.json'),'utf8'));
  const profile=profiles.zones[2];let point;
  for(let y=0;y<profile.bounds.height&&!point;y+=profile.walkable.ch)
    for(let x=0;x<profile.bounds.width&&!point;x+=profile.walkable.cw)if(validQcSpawn(profile,x,y))point=[x,y];
  assert.ok(point);
  for(const [slot,zone] of [[0,2],[1,319]])await db.prepare('INSERT INTO characters(user_id,slot,data) VALUES(?,?,?)').bind(uid,slot,JSON.stringify({name:'QCEnabled'+slot,lvl:75,exp:0,gold:0,bag:[],equip:{},attr:{},skills:{},viTri:{z:zone,x:point[0],y:point[1]}})).run();
  const open=async(slot,zone)=>{
    const result=await mf.dispatchFetch(origin+'/api/ws?zone='+zone,{headers:{Upgrade:'websocket',Origin:origin,Cookie:cookie}});assert.equal(result.status,101);
    const ws=result.webSocket;ws.accept();sockets.push(ws);ws.send(JSON.stringify({t:'vao',o:slot,zone}));return ws;
  };
  const disabled=await open(0,2),empty=await exchange(disabled,{t:'qcVao'});
  assert.equal(empty.cap,0,'a profile alone cannot enable shared combat');assert.equal(empty.chu,'');assert.deepEqual(empty.q,[]);
  disabled.send(JSON.stringify({t:'qcSinh',ds:[[profile.normal[0],profile.level,0,1,...point,0,0]]}));
  disabled.send(JSON.stringify({t:'qcd',d:[[1,1]]}));disabled.send(JSON.stringify({t:'qcBo',u:[1]}));
  assert.deepEqual((await exchange(disabled,{t:'qcVao'})).q,[]);
  const namespace=await mf.getDurableObjectNamespace('PHONG'),room=namespace.get(namespace.idFromName('zone-2'));
  assert.deepEqual(await (await room.fetch(origin+'/__qc_state')).json(),{zones:[],mobs:0,actors:0});
  console.log('PASS native disabled-profile join/spawn/attack/cleanup leave no QC state or combat budget');
  const active=await open(1,319);assert.ok((await exchange(active,{t:'qcVao'})).cap>0);
  assert.equal((await exchange(active,{t:'qcSinh',ds:[[588,75,0,1,100,100,0,0]]})).q.length,1);
  console.log('PASS native configured shared zone still appoints a host and spawns');
  const cid=(await db.prepare('SELECT id FROM characters WHERE user_id=? AND slot=0').bind(uid).first()).id;
  const seeded=await room.fetch(origin+'/__earned_before_disable',{method:'POST',body:JSON.stringify({uid,characterId:cid,account:'qcenabled'})});
  assert.equal(seeded.status,200);const {id:receipt}=await seeded.json();
  for(let pulse=0;pulse<2;pulse++){
    const result=await call('/api/nhip',{o:0,s:{z:2,x:point[0],y:point[1]}});assert.equal(result.status,200,await result.clone().text());
  }
  const hero=JSON.parse((await db.prepare('SELECT data FROM characters WHERE user_id=? AND slot=0').bind(uid).first()).data);
  assert.equal(hero.exp,7);assert.equal((await db.prepare('SELECT claimed FROM room_rewards WHERE id=?').bind(receipt).first()).claimed,1);
  assert.equal((await db.prepare('SELECT COUNT(*) n FROM room_rewards WHERE user_id=?').bind(uid).first()).n,1);
  console.log('PASS native previously earned reward in a disabled zone publishes and claims exactly once');
  console.log('BUNDLE',createHash('sha256').update(bundle.outputFiles[0].contents).digest('hex'));
}finally{for(const ws of sockets)try{ws.close();}catch{}await mf.dispose();}
