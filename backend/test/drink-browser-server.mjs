// Loopback fixture: production Worker/D1/Net/DrinkQueue, no production services.
import {createRequire} from 'node:module';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
const modules=process.env.AUDIT_TOOL_MODULES||'C:/Users/Admin/AppData/Local/npm-cache/_npx/d77349f55c2be1c0/node_modules';
const require=createRequire(join(resolve(modules),'_drink_browser.cjs'));
const {Miniflare,convertV4MiniflareOptions}=require('miniflare'),{build}=require('esbuild');
const root=fileURLToPath(new URL('../../',import.meta.url));
const bundle=await build({entryPoints:[join(root,'backend/src/index.js')],bundle:true,write:false,format:'esm',platform:'browser',target:'es2022'});
let finishSeed,db;const seeded=new Promise(done=>{finishSeed=done;});
const files=new Map([
  ['/drink-fixture.html',[new URL('./drink-browser.html',import.meta.url),'text/html']],
  ['/src/drink-fixture.js',[new URL('./drink-browser-client.js',import.meta.url),'text/javascript']],
  ['/src/game/net.js',[join(root,'src/game/net.js'),'text/javascript']],
  ['/src/game/npc-request.js',[join(root,'src/game/npc-request.js'),'text/javascript']],
  ['/src/game/drink-queue.js',[join(root,'src/game/drink-queue.js'),'text/javascript']],
]);
let mf;
const stop=async()=>{await mf.dispose();process.exit(0);};
mf=new Miniflare(convertV4MiniflareOptions({host:'127.0.0.1',port:8796,cf:false,workers:[{name:'drink-browser',modules:true,script:bundle.outputFiles[0].text,compatibilityDate:'2026-01-01',d1Databases:{DB:'drink-browser-only'},durableObjects:{PHONG:{className:'Phong',useSQLite:true}},bindings:{SESSION_KEY:'isolated-drink-browser-fixture'},serviceBindings:{ASSETS:async request=>{
  await seeded;const path=new URL(request.url).pathname;
  if(path==='/src/drink-fixture-stop.js'){setTimeout(stop,100);return new Response('stopping');}
  if(path==='/src/drink-fixture-state.js'){const row=await db.prepare('SELECT data FROM characters WHERE user_id=1 AND slot=0').first();return Response.json(JSON.parse(row.data));}
  const file=files.get(path);return file?new Response(readFileSync(file[0]),{headers:{'Content-Type':file[1]}}):new Response('',{status:404});
}}}]}));
try{
  db=await mf.getD1Database('DB');const schema=new DatabaseSync(':memory:');
  try{
    for(const path of ['backend/schema.sql','portal/migrations/0001_portal.sql'])schema.exec(readFileSync(join(root,path),'utf8'));
    for(const row of schema.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 0 WHEN 'index' THEN 1 ELSE 2 END").all())await db.prepare(row.sql).run();
  }finally{schema.close();}
  const registered=await mf.dispatchFetch('http://127.0.0.1:8796/api/dang-ky',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ten:'drinkbrowser',mk:'fixture-password-123'})});if(registered.status!==200)throw Error(await registered.text());
  await db.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').bind(JSON.stringify({name:'DrinkBrowser',lvl:30,exp:0,gold:1000,bag:[{u:1,k:'potion:1',n:20}],equip:{},attr:{},skills:{},srv:{mau:{hp:1,mp:1,t:Date.now()}},viTri:{z:37,x:1,y:1}})).run();
  finishSeed();await mf.ready;console.log('Drink browser fixture ready on 127.0.0.1:8796');
}catch(error){await mf.dispose();throw error;}
process.on('SIGINT',stop);process.on('SIGTERM',stop);
