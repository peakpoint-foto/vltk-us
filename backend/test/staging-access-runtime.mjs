// Real local Worker/auth/HTTP/WS admission; no staging/production requests.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {stagingAccess} from '../src/staging-access.js';
import {bamMatKhau,b64u} from '../src/util.js';
import {phienWsHopLe} from '../src/ws-session.js';
const root=fileURLToPath(new URL('../../',import.meta.url));
const require=createRequire(join(resolve(process.env.AUDIT_TOOL_MODULES),'_stage_guard.cjs'));
const {Miniflare}=require('miniflare'),{build}=require('esbuild');
const {convertV4MiniflareOptions}=await import('./miniflare-runtime.mjs');
assert.equal(stagingAccess({},null),null);
assert.equal(stagingAccess({STAGING_SAFE_MODE:'1'}, {ten:'qa'}).status,503);
assert.equal(stagingAccess({STAGING_SAFE_MODE:'1',STAGING_COMBAT_QA_ACCOUNT:'qa'}, {ten:'qa-other',admin:true}).status,403);
assert.equal(stagingAccess({STAGING_SAFE_MODE:'1',STAGING_COMBAT_QA_ACCOUNT:' oldqa,stage_owner '}, {ten:'stage_owner'}),null);
const bundle=await build({entryPoints:[join(root,'backend/src/index.js')],bundle:true,write:false,format:'esm',platform:'browser',target:'es2022'});
const mf=new Miniflare(convertV4MiniflareOptions({host:'127.0.0.1',port:0,cf:false,workers:[{name:'stage-guard-local',modules:true,script:bundle.outputFiles[0].text,compatibilityDate:'2026-01-01',d1Databases:{DB:'stage-guard-local'},durableObjects:{PHONG:{className:'Phong',useSQLite:true}},bindings:{REALM_COMPAT:'1',SESSION_KEY:'local-stage-guard-fixture',STAGING_SAFE_MODE:'1',STAGING_COMBAT_QA_ACCOUNT:'original_qa',STAGING_ALLOWED_ACCOUNTS:'stage_owner'},serviceBindings:{ASSETS:()=>new Response('',{status:404})}}]}));
let socket;
try{
 const db=await mf.getD1Database('DB'),schema=new DatabaseSync(':memory:');
 try{for(const f of ['backend/schema.sql','portal/migrations/0001_portal.sql'])schema.exec(readFileSync(join(root,f),'utf8'));for(const row of schema.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 0 WHEN 'index' THEN 1 ELSE 2 END").all())await db.prepare(row.sql).run();}finally{schema.close();}
 const call=(path,body,cookie='',method='POST')=>mf.dispatchFetch('https://stage-guard.test'+path,{method,headers:{'Content-Type':'application/json',Cookie:cookie},...(method==='GET'?{}:{body:JSON.stringify(body)})});
 const cookies={};
 // F4 (candidate-2): public registration is closed under STAGING_SAFE_MODE — a stranger cannot create an account;
 // the outsider fixture is inserted directly (it models an account that pre-existed, e.g. registered before the gate).
 {const refused=await call('/api/dang-ky',{ten:'stage_outside',mk:'local-stage-guard-only'});assert.equal(refused.status,403);assert.equal((await refused.json()).ma,'staging-private');assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM users WHERE ten='stage_outside'").first()).n,0);console.log('PASS outsider cannot register under staging safe mode');}
 for(const ten of ['stage_owner','stage_outside']){if(ten==='stage_owner')assert.equal((await call('/api/dang-ky',{ten,mk:'local-stage-guard-only'})).status,200);else{const muoi=crypto.getRandomValues(new Uint8Array(16));await db.prepare('INSERT INTO users (ten, muoi, bam, admin) VALUES (?,?,?,0)').bind(ten,b64u(muoi),await bamMatKhau('local-stage-guard-only',muoi)).run();}const logged=await call('/api/dang-nhap',{ten,mk:'local-stage-guard-only'});assert.equal(logged.status,200);cookies[ten]=logged.headers.get('Set-Cookie').split(';')[0];}
 assert.equal((await call('/api/nv/0',{hero:{name:'StageQA',sex:'m',series:0}},cookies['stage_owner'])).status,200);
 assert.equal((await call('/api/toi',null,cookies['stage_owner'],'GET')).status,200);
 const before=(await db.prepare('SELECT id,data,ver FROM characters ORDER BY id').all()).results;
 for(const path of ['/api/toi','/api/nhip','/api/so-nhap','/api/vuot-ai','/api/tay-tuy','/api/phuc-duyen']){
  const response=await call(path,{o:0,viec:'vao',s:{z:19,x:100,y:100},k:[[19,11,1,0,0,100,100]]},cookies['stage_outside'],path==='/api/toi'?'GET':'POST');
  assert.equal(response.status,403,path);assert.equal((await response.json()).ma,'staging-private');
 }
 assert.deepEqual((await db.prepare('SELECT id,data,ver FROM characters ORDER BY id').all()).results,before);
 console.log('PASS authenticated outsider denied across gameplay HTTP including E09; no character/assets mutation');
 for(const alias of ['/api/ws','/ws']){const negativeWs=await mf.dispatchFetch('https://stage-guard.test'+alias+'?zone=319',{headers:{Upgrade:'websocket',Cookie:cookies['stage_outside'],'X-Uid':'1','X-Tk':'stage_owner'}});assert.equal(negativeWs.status,403,alias);}
 const anonymous=await mf.dispatchFetch('https://stage-guard.test/api/ws?zone=319',{headers:{Upgrade:'websocket','X-Uid':'1','X-Tk':'stage_owner'}});assert.equal(anonymous.status,401);
 console.log('PASS outsider and spoofed identity cannot admit WebSocket');
 const allowed=await mf.dispatchFetch('https://stage-guard.test/api/ws?zone=53',{headers:{Upgrade:'websocket',Cookie:cookies['stage_owner']}});assert.equal(allowed.status,101);socket=allowed.webSocket;socket.accept();
 const lease=await db.prepare('SELECT sock FROM ws_so WHERE user_id=1').first();assert.ok(lease);
 const sessionEnv={DB:db,SESSION_KEY:'local-stage-guard-fixture',STAGING_SAFE_MODE:'1',STAGING_ALLOWED_ACCOUNTS:'stage_owner'};
 const sessionRequest=new Request('https://stage-guard.test',{headers:{Cookie:cookies['stage_owner']}});
 assert.equal(await phienWsHopLe(sessionRequest,sessionEnv,1,lease.sock),true);
 sessionEnv.STAGING_ALLOWED_ACCOUNTS='';assert.equal(await phienWsHopLe(sessionRequest,sessionEnv,1,lease.sock),false);
 console.log('PASS ongoing socket session check honors changed/closed staging allowlist');
 socket.close();socket=null;
 const row=await db.prepare('SELECT data FROM characters WHERE user_id=1 AND slot=0').first(),h=JSON.parse(row.data);
 assert.equal((await call('/api/nhip',{o:0,s:{z:h.viTri.z,x:h.viTri.x,y:h.viTri.y}},cookies['stage_owner'])).status,200);
 assert.equal((await call('/api/so-nhap',{o:0,npc:'longngu',viec:'ds'},cookies['stage_owner'])).status,200);
 const bare=await mf.dispatchFetch('https://stage-guard.test/ws?zone=53',{headers:{Upgrade:'websocket',Cookie:cookies['stage_owner']}});assert.equal(bare.status,101);bare.webSocket.accept();bare.webSocket.close();
 console.log('PASS QA authentic login/new character/HTTP pulse/WS/Sơ nhập read work with isolation enabled');
}finally{socket?.close();await mf.dispose();}
