// Loopback-only browser fixture. Production Worker/Net/taoDoi; simplified world.
import {createRequire} from 'node:module';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
const modules=process.env.AUDIT_TOOL_MODULES||'C:/Users/Admin/AppData/Local/npm-cache/_npx/d77349f55c2be1c0/node_modules';
const require=createRequire(join(resolve(modules),'_vd_browser.cjs'));
const {Miniflare,convertV4MiniflareOptions}=require('miniflare'),{build}=require('esbuild');
const root=fileURLToPath(new URL('../../',import.meta.url));
const bundle=await build({entryPoints:[join(root,'backend/src/index.js')],bundle:true,write:false,format:'esm',platform:'browser',target:'es2022'});
let finishSeed;const seeded=new Promise(done=>{finishSeed=done;});
const files=new Map([
  ['/vd-protocol-fixture.html',[new URL('./vd-browser.html',import.meta.url),'text/html']],
  ['/vd-fixture.js',[new URL('./vd-browser-client.js',import.meta.url),'text/javascript']],
  ['/src/game/net.js',[join(root,'src/game/net.js'),'text/javascript']],
  ['/src/game/vadoi.js',[join(root,'src/game/vadoi.js'),'text/javascript']],
]);
for(const name of ['travel-queue.js','travel-client.js','canonical-health.js'])files.set('/src/game/'+name,[join(root,'src/game',name),'text/javascript']);
const mf=new Miniflare(convertV4MiniflareOptions({host:'127.0.0.1',port:8794,cf:false,workers:[{name:'vd-browser',modules:true,script:bundle.outputFiles[0].text,compatibilityDate:'2026-01-01',d1Databases:{DB:'vd-browser-only'},durableObjects:{PHONG:{className:'Phong',useSQLite:true}},bindings:{SESSION_KEY:'isolated-browser-vd-fixture'},serviceBindings:{ASSETS:async request=>{
  await seeded;const path=new URL(request.url).pathname;if(path==='/src/game/map.js')return new Response('export const ldist=(x,y,a,b)=>Math.hypot(x-a,(y-b)*2);',{headers:{'Content-Type':'text/javascript'}});
  if(path==='/src/vd-fixture-stop.js'){setTimeout(stop,100);return new Response('stopping');}
  const file=files.get(path);return file?new Response(readFileSync(file[0]),{headers:{'Content-Type':file[1]}}):new Response('',{status:404});
}}}]}));
try{
  const db=await mf.getD1Database('DB'),schema=new DatabaseSync(':memory:');
  for(const path of ['backend/schema.sql','portal/migrations/0001_portal.sql'])schema.exec(readFileSync(join(root,path),'utf8'));
  for(const row of schema.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 0 WHEN 'index' THEN 1 ELSE 2 END").all())await db.prepare(row.sql).run();schema.close();
  for(const name of ['browserone','browsertwo']){
    const registered=await mf.dispatchFetch('http://127.0.0.1:8794/api/dang-ky',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ten:name,mk:'fixture-password-123'})});if(registered.status!==200)throw Error(await registered.text());
    const user=await db.prepare('SELECT id FROM users WHERE ten=?').bind(name).first();await db.prepare('INSERT INTO characters(user_id,slot,data) VALUES(?,0,?)').bind(user.id,JSON.stringify({name,lvl:100,exp:0,gold:1000,bag:[],equip:{},attr:{},skills:{},viTri:{z:37,x:5000,y:5000}})).run();
  }
  await db.exec("INSERT INTO doi(id,chu,ten) VALUES(9,1,'browser-team'); INSERT INTO doi_thanh_vien(doi_id,user_id,ten) VALUES(9,1,'browserone'),(9,2,'browsertwo');");
  finishSeed();await mf.ready;console.log('VD browser fixture ready on 127.0.0.1:8794');
}catch(error){await mf.dispose();throw error;}
const stop=async()=>{await mf.dispose();process.exit(0);};process.on('SIGINT',stop);process.on('SIGTERM',stop);
