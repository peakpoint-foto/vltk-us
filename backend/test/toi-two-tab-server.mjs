// Loopback-only fixture cho test hai tab của /api/toi. Không chạm staging/prod.
// Ba nhân vật: ô 0 chết ở bãi 19, ô 1 chết trong Tống Kim, ô 2 chết ở bãi 19 (toạ độ khác).
// Endpoint kiểm chứng chỉ đọc: GET /src/audit-toi-state.js
import {createRequire} from 'node:module';
import {join,resolve,extname,sep} from 'node:path';
import {readFileSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {taoHeroMoi} from '../src/hero-moi.js';
import {movementLanding} from '../src/movement-terrain.js';
import TK from '../src/tong-kim.json' with {type: 'json'};

const root=fileURLToPath(new URL('../../',import.meta.url));
const require=createRequire(join(resolve(process.env.AUDIT_TOOL_MODULES),'_toi_two_tab.cjs'));
const {Miniflare}=require('miniflare'),{build}=require('esbuild');
const bundle=await build({entryPoints:[join(root,'backend/test/toi-two-tab-entry.mjs')],bundle:true,write:false,format:'esm',platform:'browser',target:'es2022'});
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.ogg':'audio/ogg','.mp3':'audio/mpeg','.wasm':'application/wasm','.woff2':'font/woff2'};

let mf,db,ready;const seeded=new Promise(done=>{ready=done;});
const stop=async()=>{await mf.dispose();process.exit(0);};

const staticFile=async path=>{
  const relative=path==='/'||path==='/game'?'index.html':path.slice(1),file=resolve(root,relative);
  if(!(file===resolve(root,'index.html')||['src','assets'].some(d=>file.startsWith(resolve(root,d)+sep))||/^[a-z0-9-]+\.html$/.test(relative)))return new Response('',{status:404});
  try{return new Response(await readFile(file),{headers:{'Content-Type':types[extname(file)]||'application/octet-stream','Cache-Control':'no-store'}});}
  catch(error){if(error.code!=='ENOENT')throw error;return new Response('',{status:404});}
};

mf=new Miniflare({
  modules:true,
  script:bundle.outputFiles[0].text,
  compatibilityDate:'2026-01-01',
  d1Databases:{DB:'toi-two-tab-local'},
  durableObjects:{PHONG:{className:'Phong',useSQLite:true}},
  bindings:{REALM_COMPAT:'1',SESSION_KEY:'isolated-toi-two-tab-fixture'},
  serviceBindings:{ASSETS:async request=>{
    await seeded;
    const url=new URL(request.url),path=decodeURIComponent(url.pathname);
    if(path==='/src/audit-toi-state.js'){
      const rows=await db.prepare('SELECT id,slot,ver,data FROM characters WHERE user_id=1 ORDER BY slot').all();
      return Response.json({rows:(rows.results||[]).map(row=>({id:row.id,slot:row.slot,ver:row.ver,hero:JSON.parse(row.data)})),
        users:(await db.prepare('SELECT COUNT(*) n FROM users').first()).n});
    }
    if(path==='/src/audit-toi-stop.js'){setTimeout(stop,100);return new Response('stopping');}
    return staticFile(path);
  }}
});
// miniflare v3 cần ready để biết cổng; host/port lấy từ mf.ready
try{
  db=await mf.getD1Database('DB');
  const schema=new DatabaseSync(':memory:');
  try{
    for(const path of ['backend/schema.sql','portal/migrations/0001_portal.sql'])schema.exec(readFileSync(join(root,path),'utf8'));
    for(const row of schema.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 0 WHEN 'index' THEN 1 ELSE 2 END").all())await db.prepare(row.sql).run();
  }finally{schema.close();}

  const registered=await mf.dispatchFetch('https://fixture/api/dang-ky',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ten:'toibrowser',mk:'local-toi-browser'})});
  if(!registered.ok)throw Error('fixture registration failed: '+await registered.text());
  const user=await db.prepare("SELECT id FROM users WHERE ten='toibrowser'").first();

  const dead=(slot,zone,x,y,name)=>{
    const point=movementLanding(zone,x,y),hero=taoHeroMoi(0,{name,sex:'m',series:0}).hero;
    Object.assign(hero,{lvl:170,gold:1000,exp:100000,viTri:point});
    hero.srv.vt={...point,t:Date.now(),credit:0};
    hero.srv.mau={hp:0,mp:0,t:Date.now()};
    hero.srv.chet={id:crypto.randomUUID(),luc:Date.now()};
    return {slot,hero};
  };
  const seeds=[dead(0,19,108,1830,'ChetBaiMot'),dead(1,TK.bai,7548,3966,'ChetTongKim'),dead(2,19,180,1836,'ChetBaiHai')];
  for(const {slot,hero} of seeds)
    await db.prepare('INSERT INTO characters(user_id,slot,data) VALUES(?,?,?)').bind(user.id,slot,JSON.stringify(hero)).run();

  ready();
  const origin=(await mf.ready).origin||(await mf.ready).href;
  console.log('READY '+String(origin).replace(/\/$/,''));
  process.on('SIGINT',stop);process.on('SIGTERM',stop);
}catch(error){ready();await mf.dispose();console.error(error);process.exit(1);}
