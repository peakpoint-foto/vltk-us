import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {join,resolve} from 'node:path';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
if(!process.env.AUDIT_TOOL_MODULES)throw Error('Set AUDIT_TOOL_MODULES');
const require=createRequire(join(resolve(process.env.AUDIT_TOOL_MODULES),'_ph.cjs'));
const {Miniflare}=require('miniflare'),{build}=require('esbuild'),root=fileURLToPath(new URL('../../',import.meta.url));
const {convertV4MiniflareOptions}=await import('./miniflare-runtime.mjs');
const bundle=await build({entryPoints:[join(root,'backend/test/phonghoa-load-entry.mjs')],bundle:true,write:false,format:'esm',platform:'browser',target:'es2022'});
const mf=new Miniflare(convertV4MiniflareOptions({cf:false,port:0,workers:[{name:'ph-native',modules:true,script:bundle.outputFiles[0].text,compatibilityDate:'2026-01-01',d1Databases:{DB:'ph-native-local'},durableObjects:{PHONG:{className:'TestPhong',useSQLite:true}},bindings:{REALM_COMPAT:'1',SESSION_KEY:'local-only-ph-load-test'}}]}));
const sockets=[];
const call=(room,path,body,headers={})=>mf.dispatchFetch('https://ph.test'+path+(path.includes('?')?'&':'?')+'room='+room,{method:body===undefined?'GET':'POST',headers,body:body===undefined?undefined:JSON.stringify(body)});
const state=async room=>(await call(room,'/__state')).json();
try{
  const db=await mf.getD1Database('DB'),schema=new DatabaseSync(':memory:');
  try{
    for(const path of ['backend/schema.sql','portal/migrations/0001_portal.sql'])schema.exec(readFileSync(join(root,path),'utf8'));
    for(const row of schema.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 0 WHEN 'index' THEN 1 ELSE 2 END").all())await db.prepare(row.sql).run();
  }finally{schema.close();}
  const saved={u:17,pha:'danh',ds:[{u:4,hp:123}],nguoi:[['test',{giet:2}]]};
  await db.prepare("INSERT INTO phong_tt(khoa,data) VALUES('ph',?)").bind(JSON.stringify(saved)).run();
  for(let i=0;i<3;i++)assert.equal((await call('ordinary','/nhip',{zone:319})).status,200);
  await call('ordinary','/chat',{});await call('ordinary','/online');
  assert.deepEqual(await state('ordinary'),{reads:0});
  await call('http','/nhip',{zone:580});assert.deepEqual(await state('http'),{reads:1,u:17,hp:123,giet:2});
  await db.prepare("UPDATE phong_tt SET data=? WHERE khoa='ph'").bind(JSON.stringify({...saved,u:18})).run();
  await call('http','/nhip',{zone:580});assert.equal((await state('http')).u,17);
  await call('restart','/nhip',{zone:580});assert.equal((await state('restart')).u,18);
  console.log('PASS native ordinary routes skip PH; cold PH HTTP restores maps and preserves live state');
  assert.equal((await call('denied','/ws?zone=580',undefined,{Upgrade:'websocket'})).status,401);
  assert.deepEqual(await state('denied'),{reads:0});
  await db.prepare("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'test','fixture','fixture')").run();
  await db.prepare("INSERT INTO ws_so(user_id,sock,het) VALUES(1,'fixture',?)").bind(Date.now()+120000).run();
  const cookie=await(await mf.dispatchFetch('https://ph.test/__cookie')).text();
  for(const [room,zone] of [['ws-ordinary',319],['ws-ph',580]]){
    const response=await call(room,'/ws?zone='+zone,undefined,{Upgrade:'websocket',Cookie:cookie,'X-Uid':'1','X-Ws-Id':'fixture'});
    assert.equal(response.status,101);response.webSocket.accept();sockets.push(response.webSocket);
  }
  assert.deepEqual(await state('ws-ordinary'),{reads:0});
  assert.deepEqual(await state('ws-ph'),{reads:1,u:18,hp:123,giet:2});
  console.log('PASS native authenticated PH WS cold restore; ordinary WS and rejected handshake skip PH');
  console.log('PH component SHA256 '+createHash('sha256').update(bundle.outputFiles[0].contents).digest('hex'));
}finally{for(const ws of sockets)try{ws.close(1000,'done');}catch{}await mf.dispose();}
