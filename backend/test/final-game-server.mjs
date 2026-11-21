// Loopback-only full Main/World/Net fixture; no staging or production services.
import {createRequire} from 'node:module';
import {join,resolve,extname,sep} from 'node:path';
import {readFileSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {taoHeroMoi} from '../src/hero-moi.js';
import {movementLanding} from '../src/movement-terrain.js';
import {grantNpcLuck} from '../src/npc-luck.js';
import {tinhChiso} from '../src/chiso.js';
const root=fileURLToPath(new URL('../../',import.meta.url)),require=createRequire(join(resolve(process.env.AUDIT_TOOL_MODULES),'_travel_game.cjs'));
const {Miniflare}=require('miniflare'),{build}=require('esbuild');
const {convertV4MiniflareOptions}=await import('./miniflare-runtime.mjs');
const bundle=await build({entryPoints:[join(root,'backend/src/index.js')],bundle:true,write:false,format:'esm',platform:'browser',target:'es2022'});
const ferryFixture=process.env.AUDIT_FERRY_FIXTURE==='1',ferry=JSON.parse(readFileSync(join(root,'backend/src/phong-lang-do.json'),'utf8'));
const reviveFixture=process.env.AUDIT_REVIVE_FIXTURE,ph=JSON.parse(readFileSync(join(root,'backend/src/phong-hoa.json'),'utf8'));
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.ogg':'audio/ogg','.mp3':'audio/mpeg','.wasm':'application/wasm','.woff2':'font/woff2'};
let mf,db,ready;const seeded=new Promise(done=>{ready=done;});
const stop=async()=>{await mf.dispose();process.exit(0);};
mf=new Miniflare(convertV4MiniflareOptions({host:'127.0.0.1',port:0,cf:false,workers:[{name:'travel-full-game',modules:true,script:bundle.outputFiles[0].text,compatibilityDate:'2026-01-01',d1Databases:{DB:'travel-full-game-local'},durableObjects:{PHONG:{className:'Phong',useSQLite:true}},bindings:{REALM_COMPAT:'1',SESSION_KEY:'isolated-full-game-travel-fixture'},serviceBindings:{ASSETS:async request=>{
  await seeded;const path=decodeURIComponent(new URL(request.url).pathname);
  if(path==='/src/audit-travel-state.js'){
    const row=await db.prepare('SELECT id,data,ver FROM characters WHERE user_id=1 AND slot=0').first();
    const history=reviveFixture&&['va','vd'].includes(reviveFixture)?{va:(await db.prepare('SELECT COUNT(*) n FROM vuot_ai WHERE user_id=1 AND slot=0').first()).n,vd:(await db.prepare('SELECT COUNT(*) n FROM viem_de WHERE user_id=1 AND slot=0').first()).n}:undefined;
    return Response.json({...row,hero:JSON.parse(row.data),...(history?{history}:{})});
  }
  if(path==='/src/audit-ferry-mature.js'&&ferryFixture&&request.method==='POST'){
    await db.prepare("UPDATE characters SET data=json_set(data,'$.pld.bd',?) WHERE user_id=1 AND slot=0 AND json_type(data,'$.pld')='object'").bind(Date.now()-26*60000).run();return Response.json({matured:true});
  }
  if(path==='/src/audit-revive-death.js'&&reviveFixture&&request.method==='POST'){
    const row=await db.prepare('SELECT data FROM characters WHERE user_id=1 AND slot=0').first(),hero=JSON.parse(row.data);
    hero.srv.mau={hp:0,mp:0,t:Date.now()};hero.srv.chet={id:crypto.randomUUID(),luc:Date.now()};grantNpcLuck(hero);
    await db.prepare('UPDATE characters SET data=?,ver=ver+1 WHERE user_id=1 AND slot=0').bind(JSON.stringify(hero)).run();return Response.json({death:hero.srv.chet.id});
  }
  if(path==='/src/audit-sonhap-state.js'&&request.method==='POST'){
    const patch=await request.json();const row=await db.prepare('SELECT data FROM characters WHERE user_id=1 AND slot=0').first();
    const h=JSON.parse(row.data);h.taskPc={1000:patch.stage,1065:patch.meat||0};
    if(Number.isInteger(patch.level))h.lvl=patch.level;
    await db.prepare('UPDATE characters SET data=?,ver=ver+1 WHERE user_id=1 AND slot=0').bind(JSON.stringify(h)).run();
    return Response.json({updated:true});
  }
  if(path==='/src/audit-travel-stop.js'){setTimeout(stop,100);return new Response('stopping');}
  const relative=path==='/'||path==='/game'?'index.html':path.slice(1),file=resolve(root,relative);
  if(!(file===resolve(root,'index.html')||['src','assets'].some(directory=>file.startsWith(resolve(root,directory)+sep))))return new Response('',{status:404});
  try{return new Response(await readFile(file),{headers:{'Content-Type':types[extname(file)]||'application/octet-stream'}});}catch(error){if(error.code!=='ENOENT')throw error;if(file.startsWith(resolve(root,'assets')+sep)){const asset=resolve('E:/ALL JX/NEWEST/WEB VERSION',relative);try{return new Response(await readFile(asset),{headers:{'Content-Type':types[extname(asset)]||'application/octet-stream'}});}catch(fallback){if(fallback.code!=='ENOENT')throw fallback;}}return new Response('',{status:404});}
}}}]}));
try{
  db=await mf.getD1Database('DB');const schema=new DatabaseSync(':memory:');
  try{for(const path of ['backend/schema.sql','portal/migrations/0001_portal.sql'])schema.exec(readFileSync(join(root,path),'utf8'));for(const row of schema.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 0 WHEN 'index' THEN 1 ELSE 2 END").all())await db.prepare(row.sql).run();}finally{schema.close();}
  const registered=await mf.dispatchFetch('https://fixture/api/dang-ky',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ten:'travelbrowser',mk:'local-travel-browser'})});if(!registered.ok)throw Error('fixture registration failed');
  const catalog=JSON.parse(readFileSync(join(root,'backend/src/travel-catalog.json'),'utf8')),provider=catalog.zones[53].providers[0],point=ferryFixture?movementLanding(ferry.nam,...ferry.ben.nam[0]):movementLanding(53,provider.x,provider.y),hero=taoHeroMoi(0,{name:'TravelBrowser',sex:'m',series:0}).hero;
  Object.assign(hero,{lvl:1,gold:0,bag:[],taskPc:{1000:0,1065:0},viTri:point});hero.srv.vt={...point,t:Date.now(),credit:0};
  if(reviveFixture){
    if(reviveFixture==='ferry'){hero.viTri=movementLanding(337,...ferry.thuyen[0]);hero.pld={id:crypto.randomUUID(),ben:0,bd:Date.now()};}
    if(reviveFixture==='ph'){
      hero.viTri=movementLanding(ph.bai,...ph.vao);const day=new Date().toISOString().slice(0,10);hero.ph={ngay:day,vao:Date.now()};
      await db.prepare('INSERT INTO phong_hoa(user_id,slot,ngay,cap,phi,ket) VALUES(1,0,?,?,?,0)').bind(day,ph.cap,ph.phi).run();
    }
    hero.srv.vt={...hero.viTri,t:Date.now(),credit:0};
    if(['va','vd'].includes(reviveFixture)){const stats=tinhChiso(hero);hero.srv.mau={hp:stats.hpMax,mp:stats.mpMax,t:Date.now()};}
    else{hero.srv.mau={hp:0,mp:0,t:Date.now()};hero.srv.chet={id:crypto.randomUUID(),luc:Date.now()};grantNpcLuck(hero);}
    hero.exp=100000;
  }
  await db.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').bind(JSON.stringify(hero)).run();
  ready();console.log('READY '+(await mf.ready).href);process.on('SIGINT',stop);process.on('SIGTERM',stop);
}catch(error){ready();await mf.dispose();throw error;}
