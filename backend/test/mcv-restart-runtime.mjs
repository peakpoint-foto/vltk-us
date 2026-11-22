// Scenic WS/HTTP kills survive restart; stale D1 snapshots cannot replace DO state.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve,join,dirname,basename} from 'node:path';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
if(!process.env.AUDIT_TOOL_MODULES)throw new Error('Set AUDIT_TOOL_MODULES');
const require=createRequire(join(resolve(process.env.AUDIT_TOOL_MODULES),'_audit.cjs'));
const {Miniflare}=require('miniflare'),{build}=require('esbuild');
const {convertV4MiniflareOptions}=await import('./miniflare-runtime.mjs');
const root=fileURLToPath(new URL('../../',import.meta.url)),temp=mkdtempSync(join(tmpdir(),'vltk-mcv-restart-'));
const bundle=await build({entryPoints:[join(root,'backend/src/index.js')],bundle:true,write:false,format:'esm',platform:'browser',target:'es2022'});
console.log('BUNDLE',JSON.stringify({bytes:bundle.outputFiles[0].contents.length,sha256:createHash('sha256').update(bundle.outputFiles[0].contents).digest('hex')}));
const options={cf:false,resourcePersistencePath:temp,workers:[{name:'mcv-restart',modules:true,script:bundle.outputFiles[0].text,compatibilityDate:'2026-01-01',d1Databases:{DB:'mcv-restart-local'},durableObjects:{PHONG:{className:'Phong',useSQLite:true}},bindings:{REALM_COMPAT:'1',SESSION_KEY:'mcv-restart-local-only'},serviceBindings:{ASSETS:()=>new Response('',{status:404})}}]};
const create=()=>new Miniflare(convertV4MiniflareOptions?convertV4MiniflareOptions(options):options);
let mf=create(),ws,cookie='';const origin='https://qc-restart.test';
const call=(path,body)=>mf.dispatchFetch(origin+path,{method:'POST',headers:{'Content-Type':'application/json',Cookie:cookie},body:JSON.stringify(body)});
const open=async()=>{const r=await mf.dispatchFetch(origin+'/api/ws?zone=53',{headers:{Upgrade:'websocket',Origin:origin,Cookie:cookie}});assert.equal(r.status,101);ws=r.webSocket;ws.accept();ws.send(JSON.stringify({t:'vao',o:0,zone:53}));};
try{
 let db=await mf.getD1Database('DB');const schema=new DatabaseSync(':memory:');
 try{for(const path of ['backend/schema.sql','portal/migrations/0001_portal.sql'])schema.exec(readFileSync(join(root,path),'utf8'));for(const row of schema.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 0 WHEN 'index' THEN 1 ELSE 2 END").all())await db.prepare(row.sql).run();}finally{schema.close();}
 const registration=await call('/api/dang-ky',{ten:'qcrestart',mk:'qcRestartLocal123'});assert.equal(registration.status,200);cookie=registration.headers.get('set-cookie').split(';')[0];
 const user=await db.prepare('SELECT id FROM users WHERE ten=?').bind('qcrestart').first();
 await db.prepare('INSERT INTO characters(user_id,slot,data) VALUES(?,0,?)').bind(user.id,JSON.stringify({name:'MCVRestartHero',lvl:75,exp:0,gold:0,bag:[],equip:{},skills:{},attr:{str:50000000},viTri:{z:53,x:100,y:100}})).run();
 await db.prepare('INSERT INTO mcv(zone,data) VALUES(53,?)').bind(JSON.stringify({u:7,v:2,seq:4,het:Date.now()+120000,ds:Array.from({length:4},(_,i)=>({u:i+1,bai:53,x:100+i,y:100,mau:i===0?12345:180000,mauMax:180000,nhan:[],hoi:0})),cho:[]})).run();
 const initial=await call('/api/nhip',{o:0,s:null});assert.equal(initial.status,200);const spawned=(await initial.json()).mcv;assert.equal(spawned.ds.length,4);assert.equal(spawned.ds[0][4],12345);const id=spawned.ds[0][0];console.log('PASS actual legacy D1 snapshot imports its partially damaged scenic state');
 const repeated=await call('/api/nhip',{o:0,s:null,mcv:Array.from({length:40},()=>[id,1])});assert.equal(repeated.status,200);assert.equal((await repeated.json()).mcv.ds.find(m=>m[0]===id)[4],12344);console.log('PASS forty repeated HTTP entries apply one nonfatal hit');
 // A legacy writer's stale row must never replace the already imported room.
 await db.prepare('UPDATE mcv SET data=? WHERE zone=53').bind('stale-invalid-legacy').run();await open();
 await db.prepare("CREATE TRIGGER fail_qc_receipt BEFORE INSERT ON room_rewards BEGIN SELECT RAISE(ABORT,'qc receipt injected failure'); END").run();
 const closed=new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Expected publication failure close')),5000);ws.addEventListener('close',e=>{clearTimeout(timer);resolve(e.code);},{once:true});});
 const started=Date.now();ws.send(JSON.stringify({t:'mcv',u:id,d:5000000}));assert.equal(await closed,1011);assert.equal((await db.prepare('SELECT COUNT(*) n FROM room_rewards').first()).n,0);
 await mf.dispose();mf=create();db=await mf.getD1Database('DB');
 // Direct D1 queries do not send HTTP/WS traffic to the room.
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 while(Date.now()-started<7500){assert.equal((await db.prepare('SELECT COUNT(*) n FROM room_rewards').first()).n,0);await wait(100);}
 const outageMs=Date.now()-started;await db.prepare('DROP TRIGGER fail_qc_receipt').run();
 let receipt;const deadline=Date.now()+35000;
 while(!receipt){receipt=await db.prepare('SELECT id,exp,claimed FROM room_rewards WHERE user_id=?').bind(user.id).first();if(receipt)break;if(Date.now()>deadline)throw Error('Idle alarm did not publish');await wait(100);}
 assert.ok(receipt.exp>0);assert.equal(receipt.claimed,0);
 const read=async()=>JSON.parse((await db.prepare('SELECT data FROM characters WHERE user_id=? AND slot=0').bind(user.id).first()).data).exp;
 assert.equal(await read(),0);console.log('PASS restarted idle scenic room publishes after D1 recovery without client traffic',JSON.stringify({outageMs,publishedAfterMs:Date.now()-started,exp:receipt.exp}));
 await wait(1000);assert.equal((await db.prepare('SELECT COUNT(*) n FROM room_rewards').first()).n,1);
 const secondId=spawned.ds[1][0];const first=await call('/api/nhip',{o:0,s:null,mcv:[[secondId,5000000],[secondId,5000000],[id,5000000]]});assert.equal(first.status,200);const restored=await first.json();assert.equal(restored.mcvKq.kn,receipt.exp*2);for(const u of [id,secondId]){const mob=restored.mcv.ds.find(m=>m[0]===u);assert.equal(mob[4],0);assert.equal(mob[7],1);}
 assert.equal(await read(),receipt.exp*2);assert.equal((await db.prepare('SELECT COUNT(*) n FROM room_rewards').first()).n,2);assert.equal((await call('/api/nhip',{o:0,s:null})).status,200);assert.equal(await read(),receipt.exp*2);
 assert.equal((await db.prepare('SELECT data FROM mcv WHERE zone=53').first()).data,'stale-invalid-legacy');
 console.log('PASS restored WS death and HTTP duplicate-hit batch credit two distinct kills once');
 console.log('PASS stale legacy snapshot stays preserved and cannot override committed scenic state');
}finally{
 try{ws?.close();}catch{}await mf.dispose();const path=resolve(temp);if(dirname(path)!==resolve(tmpdir())||!basename(path).startsWith('vltk-mcv-restart-'))throw Error('unsafe test cleanup');rmSync(path,{recursive:true,force:true});
}
