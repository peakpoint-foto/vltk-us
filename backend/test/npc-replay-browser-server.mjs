// Local production Worker/auth/D1 with production browser Net and NPC outbox.
import {createRequire} from 'node:module';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
const modules=process.env.AUDIT_TOOL_MODULES||'C:/Users/Admin/AppData/Local/npm-cache/_npx/d77349f55c2be1c0/node_modules';
const require=createRequire(join(resolve(modules),'_npc_browser.cjs'));
const {Miniflare,convertV4MiniflareOptions}=require('miniflare'),{build}=require('esbuild');
const root=fileURLToPath(new URL('../../',import.meta.url));
const port=Number(process.env.AUDIT_NPC_BROWSER_PORT||8797);
if(!Number.isInteger(port)||port<1||port>65535)throw Error('Invalid NPC browser fixture port');
const bundle=await build({entryPoints:[join(root,'backend/src/index.js')],bundle:true,write:false,format:'esm',platform:'browser',target:'es2022'});
// Fixture-only clock keeps the positive five-question flow inside morning hours.
const cotDay=new Date(Date.now()+7*3600e3),cotClock=Date.UTC(cotDay.getUTCFullYear(),cotDay.getUTCMonth(),cotDay.getUTCDate(),1);
let seeded,db,mf;const ready=new Promise(resolve=>{seeded=resolve;});
const stop=async()=>{await mf.dispose();process.exit(0);};
mf=new Miniflare(convertV4MiniflareOptions({host:'127.0.0.1',port,cf:false,workers:[{name:'npc-replay-browser',modules:true,script:`Date.now=()=>${cotClock};\n`+bundle.outputFiles[0].text,compatibilityDate:'2026-01-01',d1Databases:{DB:'npc-browser-only'},durableObjects:{PHONG:{className:'Phong',useSQLite:true}},bindings:{SESSION_KEY:'isolated-npc-browser-fixture',SKN_THANG_TEST:'11'},serviceBindings:{ASSETS:async request=>{
  await ready;const path=new URL(request.url).pathname;
  if(path==='/npc-fixture.html')return new Response('<!doctype html><title>NPC replay fixture</title><script type="module" src="/src/npc-fixture-client.js"></script>',{headers:{'Content-Type':'text/html'}});
  if(path==='/src/npc-fixture-client.js')return new Response(`
    import {Net} from '/src/game/net.js';
    window.audit={Net,db:async()=>await(await fetch('/src/npc-fixture-state.js')).json(),tk:async()=>await(await fetch('/src/npc-fixture-tk.js')).json()};
    await Net.check();window.ready=true;
  `,{headers:{'Content-Type':'text/javascript'}});
  if(path==='/src/npc-fixture-state.js')return Response.json(JSON.parse((await db.prepare('SELECT data FROM characters WHERE user_id=1 AND slot=0').first()).data));
  if(path==='/src/npc-fixture-tk.js')return Response.json((await db.prepare('SELECT diem FROM tong_kim WHERE user_id=1 AND slot=0').first()).diem);
  if(path==='/src/npc-fixture-stop.js'){setTimeout(stop,100);return new Response('stopping');}
  if(['/src/game/net.js','/src/game/npc-request.js'].includes(path))return new Response(readFileSync(join(root,path.slice(1))),{headers:{'Content-Type':'text/javascript'}});
  return new Response('',{status:404});
}}}]}));
try{
  db=await mf.getD1Database('DB');const schema=new DatabaseSync(':memory:');
  try{
    for(const path of ['backend/schema.sql','portal/migrations/0001_portal.sql'])schema.exec(readFileSync(join(root,path),'utf8'));
    for(const row of schema.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 0 WHEN 'index' THEN 1 ELSE 2 END").all())await db.prepare(row.sql).run();
  }finally{schema.close();}
  const signup=await mf.dispatchFetch(`http://127.0.0.1:${port}/api/dang-ky`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ten:'npcbrowser',mk:'fixture-password-123'})});if(signup.status!==200)throw Error(await signup.text());
  const hero={name:'NPCBrowser',lvl:25,exp:0,gold:1000,xu:1000,tinSu:20000,bag:[{u:999998,k:'ms:9106',n:99,x:0,y:0},{u:999999,k:'ms:9108',n:99,x:1,y:0},{u:1000000,k:'hk:5443',n:1,x:2,y:0}],equip:{},skills:{},attr:{},viTri:{z:78,x:100,y:100},satThu:{nv:1,cap:20,luc:777,xong:1,lucXong:778}};
  hero.bag.push({u:2000000,k:'meleeweapon:1',n:1,d:[['lifemax_v',7],['manamax_v',9]],x:3,y:0},{u:2000001,k:'ms:9119',n:4,x:4,y:0},{u:2000002,k:'ms:9120',n:2,x:5,y:0});
  hero.bag.push({u:2000010,k:'ms:9118',n:20,x:0,y:1});
  await db.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').bind(JSON.stringify(hero)).run();
  await db.prepare('INSERT INTO tong_kim(user_id,slot,diem) VALUES(1,0,2000)').run();
  seeded();await mf.ready;console.log('NPC replay browser fixture ready');
}catch(error){await mf.dispose();throw error;}
process.on('SIGINT',stop);process.on('SIGTERM',stop);
