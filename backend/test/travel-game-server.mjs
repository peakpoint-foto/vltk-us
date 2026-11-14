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
import VA from '../src/vuot-ai.json';
import VD from '../src/viem-de.json';
import TK from '../src/tong-kim.json';
import {createHash} from 'node:crypto';
const root=fileURLToPath(new URL('../../',import.meta.url)),require=createRequire(join(resolve(process.env.AUDIT_TOOL_MODULES),'_travel_game.cjs'));
const {Miniflare,convertV4MiniflareOptions}=require('miniflare'),{build}=require('esbuild');
const bundle=await build({entryPoints:[join(root,'backend/src/index.js')],bundle:true,write:false,format:'esm',platform:'browser',target:'es2022'});
const ferryFixture=process.env.AUDIT_FERRY_FIXTURE==='1',ferry=JSON.parse(readFileSync(join(root,'backend/src/phong-lang-do.json'),'utf8'));
const reviveFixture=process.env.AUDIT_REVIVE_FIXTURE,ph=JSON.parse(readFileSync(join(root,'backend/src/phong-hoa.json'),'utf8'));
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.ogg':'audio/ogg','.mp3':'audio/mpeg','.wasm':'application/wasm','.woff2':'font/woff2'};
let mf,db,ready,attackerSocket,attackerCookie,attackStream,attackSeq=0,lastAttack;const seeded=new Promise(done=>{ready=done;});
const pvpFixture=reviveFixture==='tk-pvp';
async function connectAttacker(){
  const response=await mf.dispatchFetch('https://fixture/api/ws?zone=380',{headers:{Upgrade:'websocket',Cookie:attackerCookie,Origin:'https://fixture'}});if(response.status!==101)throw Error('attacker websocket');attackerSocket=response.webSocket;attackerSocket.accept();
  await new Promise((resolve,reject)=>{const receive=event=>{if(JSON.parse(event.data).t==='tkMo'){clearTimeout(timer);attackerSocket.removeEventListener('message',receive);resolve();}};const timer=setTimeout(()=>reject(Error('attacker join deadline')),5000);attackerSocket.addEventListener('message',receive);attackerSocket.send(JSON.stringify({t:'vao',o:0,zone:380}));});
}
async function drainAttacker(packet){
  // A deliberate invalid join is a terminal FIFO barrier after the hit. A
  // timer tkMo broadcast is not a correlated acknowledgement of that hit.
  await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('hit FIFO barrier deadline')),5000);attackerSocket.addEventListener('close',event=>{clearTimeout(timer);if(event.code===1008&&event.reason==='sai bai hoac nhan vat')resolve();else reject(Error('unexpected attacker close '+event.code+' '+event.reason));},{once:true});attackerSocket.send(JSON.stringify(packet));attackerSocket.send(JSON.stringify({t:'vao',o:99,zone:380}));});
  const until=Date.now()+5000;while((await db.prepare('SELECT COUNT(*) n FROM ws_so WHERE user_id=2').first()).n){if(Date.now()>until)throw Error('attacker lease release');await new Promise(resolve=>setTimeout(resolve,25));}
}
const stop=async()=>{attackerSocket?.close();await mf.dispose();process.exit(0);};
mf=new Miniflare(convertV4MiniflareOptions({host:'127.0.0.1',port:0,cf:false,workers:[{name:'travel-full-game',modules:true,script:bundle.outputFiles[0].text,compatibilityDate:'2026-01-01',d1Databases:{DB:'travel-full-game-local'},durableObjects:{PHONG:{className:'Phong',useSQLite:true}},bindings:{SESSION_KEY:'isolated-full-game-travel-fixture'},serviceBindings:{ASSETS:async request=>{
  await seeded;const path=decodeURIComponent(new URL(request.url).pathname);
  if(path==='/src/audit-travel-state.js'){
    const row=await db.prepare('SELECT id,data,ver FROM characters WHERE user_id=1 AND slot=0').first();
    const history=reviveFixture&&(['va','vd'].includes(reviveFixture)||reviveFixture.startsWith('orphan-'))?{va:(await db.prepare('SELECT COUNT(*) n FROM vuot_ai WHERE user_id=1 AND slot=0').first()).n,vd:(await db.prepare('SELECT COUNT(*) n FROM viem_de WHERE user_id=1 AND slot=0').first()).n}:undefined;
    let tk;
    if(reviveFixture==='tk'||pvpFixture){
      const member=await db.prepare('SELECT phe FROM tong_kim WHERE user_id=1 AND slot=0').first();
      tk={phe:member.phe,reviveAt:movementLanding(TK.bai,...TK.phe[member.phe].hau.diem[0])};
      if(pvpFixture){tk.match=await db.prepare('SELECT diem_tong,diem_kim FROM tk_tran WHERE id=1').first();tk.ranks=(await db.prepare('SELECT ten,ha,chet FROM tk_nguoi WHERE tran_id=1 ORDER BY ten').all()).results;}
    }
    return Response.json({...row,hero:JSON.parse(row.data),...(history?{history}:{}),...(tk?{tk}:{})});
  }
  if(pvpFixture&&request.method==='POST'&&['/src/audit-pvp-hit.js','/src/audit-pvp-replay.js'].includes(path)){
    if(path.endsWith('hit.js')){
      const mode=await request.text();if(!['normal','lethal'].includes(mode))return new Response('invalid fixture mode',{status:400});
      const source=await db.prepare('SELECT id,data FROM characters WHERE user_id=2 AND slot=0').first(),target=await db.prepare('SELECT id,data FROM characters WHERE user_id=1 AND slot=0').first(),a=JSON.parse(source.data),b=JSON.parse(target.data);
      if(mode==='lethal'){a.attr.str=100000;await db.prepare('UPDATE characters SET data=?,ver=ver+1 WHERE id=?').bind(JSON.stringify(a),source.id).run();}
      lastAttack={t:'tkn',ai:b.name,ref:'',v:1,frame:{cid:source.id,epoch:a.srv.travelEpoch??0},target:{cid:target.id,epoch:b.srv.travelEpoch??0},attack:{stream:attackStream,seq:++attackSeq}};
    }
    if(!lastAttack)return new Response('no prior hit',{status:409});
    await drainAttacker(lastAttack);await connectAttacker();
    const source=await db.prepare('SELECT data FROM characters WHERE user_id=2 AND slot=0').first();
    return Response.json({sent:lastAttack,cursor:JSON.parse(source.data).srv.tkAttack});
  }
  if(path==='/src/audit-ferry-mature.js'&&ferryFixture&&request.method==='POST'){
    await db.prepare("UPDATE characters SET data=json_set(data,'$.pld.bd',?) WHERE user_id=1 AND slot=0 AND json_type(data,'$.pld')='object'").bind(Date.now()-26*60000).run();return Response.json({matured:true});
  }
  if(path==='/src/audit-revive-death.js'&&reviveFixture&&request.method==='POST'){
    const row=await db.prepare('SELECT data FROM characters WHERE user_id=1 AND slot=0').first(),hero=JSON.parse(row.data);
    hero.srv.mau={hp:0,mp:0,t:Date.now()};hero.srv.chet={id:crypto.randomUUID(),luc:Date.now()};grantNpcLuck(hero);
    await db.prepare('UPDATE characters SET data=?,ver=ver+1 WHERE user_id=1 AND slot=0').bind(JSON.stringify(hero)).run();return Response.json({death:hero.srv.chet.id});
  }
  if(path==='/src/audit-travel-stop.js'){setTimeout(stop,100);return new Response('stopping');}
  const relative=path==='/'||path==='/game'?'index.html':path.slice(1),file=resolve(root,relative);
  if(!(file===resolve(root,'index.html')||['src','assets'].some(directory=>file.startsWith(resolve(root,directory)+sep))))return new Response('',{status:404});
  try{return new Response(await readFile(file),{headers:{'Content-Type':types[extname(file)]||'application/octet-stream'}});}catch(error){if(error.code!=='ENOENT')throw error;return new Response('',{status:404});}
}}}]}));
try{
  db=await mf.getD1Database('DB');const schema=new DatabaseSync(':memory:');
  try{for(const path of ['backend/schema.sql','portal/migrations/0001_portal.sql'])schema.exec(readFileSync(join(root,path),'utf8'));for(const row of schema.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 0 WHEN 'index' THEN 1 ELSE 2 END").all())await db.prepare(row.sql).run();}finally{schema.close();}
  const registered=await mf.dispatchFetch('https://fixture/api/dang-ky',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ten:'travelbrowser',mk:'local-travel-browser'})});if(!registered.ok)throw Error('fixture registration failed');
  const catalog=JSON.parse(readFileSync(join(root,'backend/src/travel-catalog.json'),'utf8')),provider=catalog.zones[53].providers[0],point=ferryFixture?movementLanding(ferry.nam,...ferry.ben.nam[0]):movementLanding(53,provider.x,provider.y),hero=taoHeroMoi(0,{name:'TravelBrowser',sex:'m',series:0}).hero;
  Object.assign(hero,{lvl:170,gold:100000,bag:[{u:1,k:'townportal:1',n:5}],viTri:point});hero.srv.vt={...point,t:Date.now(),credit:0};
  if(reviveFixture){
    if(reviveFixture==='tk'||pvpFixture){
      const phe=Number(process.env.AUDIT_TK_PHE||0);if(phe!==0&&phe!==1)throw Error('fixture TK faction');
      hero.viTri=movementLanding(TK.bai,...TK.phe[phe].hau.diem[1]);
      await db.prepare('INSERT INTO tong_kim(user_id,slot,phe,diem) VALUES(1,0,?,42)').bind(phe).run();
    }
    if(reviveFixture==='orphan-va'){hero.viTri=movementLanding(VA.cap[1].bai,...VA.vao);hero.va={luot:2,dang:null};}
    if(reviveFixture==='orphan-vd'){hero.viTri=movementLanding(VD.bai,...VD.vao);hero.vd={luot:2,dang:null};}
    if(reviveFixture==='ferry'){hero.viTri=movementLanding(337,...ferry.thuyen[0]);hero.pld={id:crypto.randomUUID(),ben:0,bd:Date.now()};}
    if(reviveFixture==='ph'){
      hero.viTri=movementLanding(ph.bai,...ph.vao);const day=new Date().toISOString().slice(0,10);hero.ph={ngay:day,vao:Date.now()};
      await db.prepare('INSERT INTO phong_hoa(user_id,slot,ngay,cap,phi,ket) VALUES(1,0,?,?,?,0)').bind(day,ph.cap,ph.phi).run();
    }
    hero.srv.vt={...hero.viTri,t:Date.now(),credit:0};
    if(['va','vd'].includes(reviveFixture)||pvpFixture){const stats=tinhChiso(hero);hero.srv.mau={hp:stats.hpMax,mp:stats.mpMax,t:Date.now()};if(pvpFixture)grantNpcLuck(hero);}
    else{hero.srv.mau={hp:0,mp:0,t:Date.now()};hero.srv.chet={id:crypto.randomUUID(),luc:Date.now()};grantNpcLuck(hero);}
    hero.exp=100000;
  }
  await db.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').bind(JSON.stringify(hero)).run();
  if(pvpFixture){
    const r=await mf.dispatchFetch('https://fixture/api/dang-ky',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ten:'pvpattacker',mk:'local-pvp-attacker'})});if(!r.ok)throw Error('attacker registration');
    const cookie=r.headers.get('Set-Cookie').split(';')[0],opposing=1-Number(process.env.AUDIT_TK_PHE||0),a=taoHeroMoi(0,{name:'PvPAttacker',sex:'m',series:0}).hero,point=movementLanding(380,...TK.phe[opposing].hau.diem[0]);attackerCookie=cookie;
    Object.assign(a,{lvl:170,viTri:point});a.srv.vt={...point,t:Date.now(),credit:0};
    await db.prepare('INSERT INTO characters(user_id,slot,data) VALUES(2,0,?)').bind(JSON.stringify(a)).run();
    await db.prepare('INSERT INTO tong_kim(user_id,slot,phe,diem) VALUES(2,0,?,0)').bind(opposing).run();
    await db.prepare("INSERT INTO tk_tran(id,bai,bd,han,trang_thai) VALUES(1,380,datetime('now'),1800,1)").run();
    const stream=await mf.dispatchFetch('https://fixture/api/drink-stream',{method:'POST',headers:{Cookie:cookie,'Content-Type':'application/json'},body:JSON.stringify({o:0})});if(!stream.ok)throw Error('attacker stream');attackStream=(await stream.json()).drinks.stream;
    await connectAttacker();
  }
  ready();console.log('BUNDLE '+createHash('sha256').update(bundle.outputFiles[0].contents).digest('hex'));console.log('READY '+(await mf.ready).href);process.on('SIGINT',stop);process.on('SIGTERM',stop);
}catch(error){ready();await mf.dispose();throw error;}
