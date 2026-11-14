// Local real Worker/auth/D1 and real UiWins/ChoTroi/trade window, no game world.
import {createRequire} from 'node:module';
import {join,resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
const modules=process.env.AUDIT_TOOL_MODULES||'C:/Users/Admin/AppData/Local/npm-cache/_npx/d77349f55c2be1c0/node_modules';
const require=createRequire(join(resolve(modules),'_market_browser.cjs'));
const {Miniflare,convertV4MiniflareOptions}=require('miniflare'),{build}=require('esbuild');
const root=fileURLToPath(new URL('../../',import.meta.url));
const bundle=await build({entryPoints:[join(root,'backend/src/index.js')],bundle:true,write:false,format:'esm',platform:'browser',target:'es2022'});
let db,mf,seeded;const ready=new Promise(resolve=>{seeded=resolve;});
const stop=async()=>{await mf.dispose();process.exit(0);};
const client=`
import {Net} from '/src/game/net.js';
import {UiWins} from '/src/game/uiwin.js';
import {ItemDB} from '/src/game/itemdb.js';
import {ChoTroi} from '/src/game/chotroi.js';
import {GameWindows} from '/src/game/windows.js';
await ItemDB.load();const W=await UiWins.load();let hero=null,scene={id:1};const messages=[],dispatches=[],tradeDispatches=[];
const api={hero:()=>hero,world:()=>scene,luat:()=>({mua:99,mang:60,choTroi:{thue:10}}),msg:text=>{messages.push(text);document.querySelector('#message').textContent=text;},P:{audio:{ui(){}},factions:[],skillDb:{}},cho:async body=>{dispatches.push(structuredClone(body));try{const j=await Net.cho(0,body);if(j.nv){if(hero)Object.assign(hero,j.nv);else hero=j.nv;}if(j.sap)hero.sap=j.sap;gw.cho.ve();return j;}catch(e){api.msg(e.message);return null;}}};
const gw=Object.create(GameWindows.prototype);Object.assign(gw,{W,api,_hideTip(){},_hideSkTip(){},_showTip(){},refresh(){}});gw._trade();gw._giaoDich();gw.cho=new ChoTroi(gw);
api.gd=async body=>{tradeDispatches.push(structuredClone(body));const owner=hero,place=scene,slot=hero?.slot,current=()=>hero===owner&&scene===place&&hero?.slot===slot;try{const j=await Net.giaoDich(0,body);if(!current())return null;if(j.nv)Object.assign(hero,j.nv);gw.giaoDichVe(j.gd?.p);return j;}catch(e){if(!current())return null;if('gd'in e)gw.giaoDichVe(e.gd?.p);api.msg(e.message);return null;}};
window.audit={Net,W,gw,messages,dispatches,tradeDispatches,hero:()=>hero,replaceHero:()=>{hero=structuredClone(hero);},replaceWorld:()=>{scene={id:2};},login:async name=>{await Net.login(name,'fixture-market-password');hero=Net.me.nv[0];await api.cho({viec:'toi'});},db:async uid=>await(await fetch('/src/market-state.json?uid='+uid)).json()};window.ready=true;
`;
mf=new Miniflare(convertV4MiniflareOptions({host:'127.0.0.1',port:8798,cf:false,workers:[{name:'market-browser',modules:true,script:bundle.outputFiles[0].text,compatibilityDate:'2026-01-01',d1Databases:{DB:'market-browser-only'},durableObjects:{PHONG:{className:'Phong',useSQLite:true}},bindings:{SESSION_KEY:'isolated-market-browser-fixture'},serviceBindings:{ASSETS:async request=>{
  await ready;const url=new URL(request.url),path=url.pathname;
  if(path==='/market-fixture.html')return new Response('<!doctype html><meta charset="utf-8"><title>Market audit</title><link rel="stylesheet" href="/src/game/game.css"><link rel="stylesheet" href="/src/game/hud-pc.css"><div id="message"></div><script type="module" src="/src/market-fixture.js"></script>',{headers:{'Content-Type':'text/html'}});
  if(path==='/src/market-fixture.js')return new Response(client,{headers:{'Content-Type':'text/javascript'}});
  if(path==='/src/market-state.json')return Response.json(JSON.parse((await db.prepare('SELECT data FROM characters WHERE user_id=? AND slot=0').bind(Number(url.searchParams.get('uid'))).first()).data));
  if(path==='/src/market-stop.js'){setTimeout(stop,100);return new Response('stopping');}
  const file=resolve(root,'.'+path),allowed=['src','assets'].some(dir=>file.startsWith(resolve(root,dir)+sep));
  if(!allowed)return new Response('',{status:404});
  try{const type=file.endsWith('.js')?'text/javascript':file.endsWith('.json')?'application/json':file.endsWith('.css')?'text/css':file.endsWith('.png')?'image/png':'application/octet-stream';return new Response(readFileSync(file),{headers:{'Content-Type':type}});}catch{return new Response('',{status:404});}
}}}]}));
try{
  db=await mf.getD1Database('DB');const schema=new DatabaseSync(':memory:');try{for(const path of ['backend/schema.sql','portal/migrations/0001_portal.sql'])schema.exec(readFileSync(join(root,path),'utf8'));for(const row of schema.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 0 WHEN 'index' THEN 1 ELSE 2 END").all())await db.prepare(row.sql).run();}finally{schema.close();}
  for(const [uid,name]of [[1,'marketbuyer'],[2,'marketseller']]){const response=await mf.dispatchFetch('http://127.0.0.1:8798/api/dang-ky',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ten:name,mk:'fixture-market-password'})});if(response.status!==200)throw Error(await response.text());await db.prepare('INSERT INTO characters(user_id,slot,data) VALUES(?,0,?)').bind(uid,JSON.stringify({name,lvl:100,gold:10000,bag:uid===2?[{u:1000000,k:'armor:1',n:1,d:[['lifemax_v',50]],m:90,s:2,expires:2000000000000,origin:'trade-and-market-fixture',x:0,y:0},{u:3000000,k:'potion:1',n:5,x:2,y:0}]:[],equip:{}})).run();}
  seeded();await mf.ready;console.log('Market browser fixture ready');
}catch(e){await mf.dispose();throw e;}
process.on('SIGINT',stop);process.on('SIGTERM',stop);
