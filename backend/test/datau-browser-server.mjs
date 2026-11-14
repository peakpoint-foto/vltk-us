// Isolated authenticated Worker/D1 + production Net and extracted production callbacks.
import {createRequire} from 'node:module';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
const root=fileURLToPath(new URL('../../',import.meta.url)),port=8804;
const require=createRequire(join(resolve(process.env.AUDIT_TOOL_MODULES||'C:/Users/Admin/AppData/Local/npm-cache/_npx/d77349f55c2be1c0/node_modules'),'_datau_browser.cjs'));
const {Miniflare,convertV4MiniflareOptions}=require('miniflare'),{build}=require('esbuild');
const bundle=await build({entryPoints:[join(root,'backend/src/index.js')],bundle:true,write:false,format:'esm',platform:'browser',target:'es2022'});
const main=readFileSync(join(root,'src/game/main.js'),'utf8'),start=main.indexOf('function daTau('),end=main.indexOf('function doItem(',start);
if(start<0||end<start)throw Error('Missing production Da Tau callbacks');
const client=`
import {Net} from '/src/game/net.js';
let hero,world={id:1};
const P={hud:{msg:t=>{document.querySelector('#message').textContent=t;}}},richText=t=>t;
const applyServer=j=>{if(j.nv)Object.assign(hero,j.nv);};
const NPCD={choose:(_a,_b,text,opts)=>{const el=document.querySelector('#menu');el.replaceChildren();const p=document.createElement('p');p.textContent=text;el.append(p);for(const [label,callback]of opts){if(!callback)continue;const b=document.createElement('button');b.textContent=label;b.onclick=callback;el.append(b);}},talk:()=>{}};
const GW={refresh:()=>{},chonThuong:()=>{throw Error('Numeric reward is not a choice dialog');},giaoDo:g=>new Promise(resolve=>{document.querySelector('#menu').replaceChildren();const b=document.createElement('button');b.id='submit';b.textContent='Nộp vật phẩm UID 44';b.onclick=()=>resolve([44]);document.querySelector('#menu').append(b);})};
${main.slice(start,end)}
await Net.check();if(Net.me?.nv?.[0])hero=Object.assign(Net.me.nv[0],{slot:0});
window.audit={Net,open:()=>daTau({viec:'mo'}),db:async()=>await(await fetch('/src/datau-state.json')).json(),login:async()=>{await Net.login('dataubrowser','fixture-password-123');hero=Object.assign(Net.me.nv[0],{slot:0});},accept:async()=>{const m=await Net.daTau(0,{viec:'mo'});await Net.daTau(0,{viec:'nhan',id:1001,loai:1,link:1,cid:m.npcOp.cid,npcToken:m.npcOp.token});await daTau({viec:'mo'});}};window.ready=true;
`;
let db,mf,seeded;const ready=new Promise(r=>{seeded=r;});
const stop=async()=>{await mf.dispose();process.exit(0);};
mf=new Miniflare(convertV4MiniflareOptions({host:'127.0.0.1',port,cf:false,workers:[{name:'datau-browser',modules:true,script:bundle.outputFiles[0].text,compatibilityDate:'2026-11-01',d1Databases:{DB:'datau-browser-only'},durableObjects:{PHONG:{className:'Phong',useSQLite:true}},bindings:{SESSION_KEY:'isolated-datau-browser'},serviceBindings:{ASSETS:async request=>{
 await ready;const path=new URL(request.url).pathname;
 if(path==='/datau-fixture.html')return new Response('<!doctype html><meta charset="utf-8"><title>E72 local audit</title><style>body{font:22px Segoe UI,sans-serif;background:#f2f5f9;color:#142d49;margin:60px}main{background:white;padding:40px;border-radius:20px}button{font:inherit;padding:16px;margin:12px;background:#142d49;color:white;border:0;border-radius:10px}pre{white-space:pre-wrap;background:#e7f4ed;color:#127457;padding:24px}</style><main><h1>E72 · Dã Tẩu — kiểm tra trình duyệt</h1><p>Worker + D1 cục bộ · Net và callback thật · Không phải gameplay/staging</p><div id="menu"></div><p id="message"></p><pre id="evidence">Đang kiểm tra…</pre></main><script type="module" src="/src/datau-fixture.js"></script>',{headers:{'Content-Type':'text/html; charset=utf-8'}});
 if(path==='/src/datau-fixture.js')return new Response(client,{headers:{'Content-Type':'text/javascript; charset=utf-8'}});
 if(path==='/src/datau-state.json'){const row=await db.prepare('SELECT data FROM characters WHERE user_id=1 AND slot=0').first();const history=await db.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE name='da_tau_thuong'").first();return Response.json({hero:JSON.parse(row.data),history:history.n?(await db.prepare('SELECT COUNT(*) AS n FROM da_tau_thuong').first()).n:0});}
 if(path==='/src/datau-stop.json'){setTimeout(stop,100);return Response.json({stopping:true});}
 if(['/src/game/net.js','/src/game/npc-request.js'].includes(path))return new Response(readFileSync(join(root,path.slice(1))),{headers:{'Content-Type':'text/javascript'}});
 return new Response('',{status:404});
}}}]}));
try{
 db=await mf.getD1Database('DB');const schema=new DatabaseSync(':memory:');
 try{for(const f of ['backend/schema.sql','portal/migrations/0001_portal.sql'])schema.exec(readFileSync(join(root,f),'utf8'));for(const row of schema.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 0 WHEN 'index' THEN 1 ELSE 2 END").all())await db.prepare(row.sql).run();}finally{schema.close();}
 const signup=await mf.dispatchFetch('http://127.0.0.1:8804/api/dang-ky',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ten:'dataubrowser',mk:'fixture-password-123'})});if(signup.status!==200)throw Error(await signup.text());
 await db.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').bind(JSON.stringify({name:'DaTauBrowser',lvl:10,exp:0,gold:1000000,bag:[{u:44,k:'meleeweapon:3',s:0,n:1,x:0,y:0}],equip:{},attr:{},skills:{}})).run();
 seeded();await mf.ready;console.log('Da Tau browser fixture ready on8804');
}catch(error){await mf.dispose();throw error;}
process.on('SIGINT',stop);process.on('SIGTERM',stop);
