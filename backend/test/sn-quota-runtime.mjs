// Real WS/D1/DO admission: three kills per character, not per socket/wave.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve,join,dirname,basename} from 'node:path';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
if(!process.env.AUDIT_TOOL_MODULES)throw Error('Set AUDIT_TOOL_MODULES');
const require=createRequire(join(resolve(process.env.AUDIT_TOOL_MODULES),'_audit.cjs'));
const {Miniflare}=require('miniflare'),{build}=require('esbuild');
const {convertV4MiniflareOptions}=await import('./miniflare-runtime.mjs');
const root=fileURLToPath(new URL('../../',import.meta.url)),temp=mkdtempSync(join(tmpdir(),'vltk-sn-quota-'));
const bundle=await build({entryPoints:[join(root,'backend/src/index.js')],bundle:true,write:false,format:'esm',platform:'browser',target:'es2022'});
console.log('BUNDLE',JSON.stringify({bytes:bundle.outputFiles[0].contents.length,sha256:createHash('sha256').update(bundle.outputFiles[0].contents).digest('hex')}));
const options={cf:false,resourcePersistencePath:temp,workers:[{name:'sn-quota',modules:true,script:bundle.outputFiles[0].text,compatibilityDate:'2026-01-01',d1Databases:{DB:'sn-quota-local'},durableObjects:{PHONG:{className:'Phong',useSQLite:true}},bindings:{REALM_COMPAT:'1',SESSION_KEY:'sn-quota-local-only'},serviceBindings:{ASSETS:()=>new Response('',{status:404})}}]};
const create=()=>new Miniflare(convertV4MiniflareOptions?convertV4MiniflareOptions(options):options);let mf=create(),cookie='',db;const sockets=[],origin='https://sn-quota.test';
const call=(path,body)=>mf.dispatchFetch(origin+path,{method:'POST',headers:{'Content-Type':'application/json',Cookie:cookie},body:JSON.stringify(body)});
const pulse=async slot=>{const r=await call('/api/nhip',{o:slot,s:null});assert.equal(r.status,200);return r.json();};
async function open(slot){const r=await mf.dispatchFetch(origin+'/api/ws?zone=37',{headers:{Upgrade:'websocket',Origin:origin,Cookie:cookie}});assert.equal(r.status,101);const ws=r.webSocket;ws.accept();sockets.push(ws);ws.send(JSON.stringify({t:'vao',o:slot,zone:37}));return ws;}
function barrier(ws){return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{ws.removeEventListener('message',receive);reject(Error('WS publication barrier timeout'));},5000);function receive(e){const m=JSON.parse(e.data);if(m.t==='qc'){clearTimeout(timer);ws.removeEventListener('message',receive);resolve();}}ws.addEventListener('message',receive);ws.send(JSON.stringify({t:'qcVao'}));});}
try{
 db=await mf.getD1Database('DB');const schema=new DatabaseSync(':memory:');try{for(const path of ['backend/schema.sql','portal/migrations/0001_portal.sql'])schema.exec(readFileSync(join(root,path),'utf8'));for(const row of schema.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 0 WHEN 'index' THEN 1 ELSE 2 END").all())await db.prepare(row.sql).run();}finally{schema.close();}
 const registered=await call('/api/dang-ky',{ten:'snquota',mk:'snQuotaLocal123'});assert.equal(registered.status,200);cookie=registered.headers.get('set-cookie').split(';')[0];const user=await db.prepare('SELECT id FROM users WHERE ten=?').bind('snquota').first();
 for(const slot of [0,1])await db.prepare('INSERT INTO characters(user_id,slot,data) VALUES(?,?,?)').bind(user.id,slot,JSON.stringify({name:'QuotaHero'+slot,lvl:75,exp:0,gold:0,bag:[],equip:{},skills:{},attr:{str:50000000},viTri:{z:37,x:100,y:100}})).run();
 const initial=await pulse(0),ws0=await open(0),mobs=initial.snh.ds;
 for(const [i,m] of mobs.slice(0,4).entries())ws0.send(JSON.stringify({t:'nst',u:m[0],d:5000000,...(i===3?{ngay:20990101,dem:0,toiDa:999,quota:{dem:0,toiDa:999}}:{})}));await barrier(ws0);
 const first=await pulse(0);assert.equal(first.snh.dem,3);assert.deepEqual(first.snThuong.map(g=>g.dem).sort((a,b)=>a-b),[1,2,3]);assert.equal(first.snh.ds.find(m=>m[0]===mobs[3][0])[5],mobs[3][5]);assert.equal((await db.prepare('SELECT COUNT(*) n FROM room_rewards WHERE slot=0').first()).n,3);
 console.log('PASS raw WS fourth kill cannot change HP or grant EXP beyond character quota');
 assert.equal((await pulse(1)).snh.dem,0);const ws1=await open(1);for(const m of mobs.slice(3))ws1.send(JSON.stringify({t:'nst',u:m[0],d:5000000}));await barrier(ws1);
 const second=await pulse(1);assert.equal(second.snh.dem,3);assert.deepEqual(second.snThuong.map(g=>g.dem).sort((a,b)=>a-b),[1,2,3]);assert.equal(second.snh.ket,1);assert.equal((await db.prepare('SELECT COUNT(*) n FROM room_rewards').first()).n,6);
 console.log('PASS second character retains its own three kills and personal reward ordinals');
 for(const ws of sockets)try{ws.close();}catch{}await mf.dispose();mf=create();db=await mf.getD1Database('DB');assert.equal((await pulse(0)).snh.dem,3);assert.equal((await pulse(1)).snh.dem,3);
 const reopened=await open(0);reopened.send(JSON.stringify({t:'nst',u:mobs[0][0],d:5000000}));await barrier(reopened);await pulse(0);assert.equal((await db.prepare('SELECT COUNT(*) n FROM room_rewards').first()).n,6);
 console.log('PASS process restart and reconnect preserve both claimed daily quotas');
 const character=await db.prepare('SELECT id,data FROM characters WHERE user_id=? AND slot=0').bind(user.id).first(),beforeLegacy=JSON.parse(character.data).exp;
 await db.prepare('INSERT INTO room_rewards(id,user_id,slot,character_id,zone,exp,payload) VALUES(?,?,0,?,37,10,?)').bind('legacy-quota-runtime',user.id,character.id,JSON.stringify({kind:'snThuong',dem:1,toiDa:3,tin:[]})).run();
 const held=await pulse(0);assert.equal(held.snh.quotaDangDoiSoat,1);assert.equal(held.snThuong[0].kn,10);const afterLegacy=JSON.parse((await db.prepare('SELECT data FROM characters WHERE user_id=? AND slot=0').bind(user.id).first()).data).exp;assert.equal(afterLegacy,beforeLegacy+10);assert.equal((await pulse(0)).snThuong,undefined);
 console.log('PASS legacy reconciliation blocks new admission while preserving one-time old reward claims');
}finally{for(const ws of sockets)try{ws.close();}catch{}await mf.dispose();const path=resolve(temp);if(dirname(path)!==resolve(tmpdir())||!basename(path).startsWith('vltk-sn-quota-'))throw Error('unsafe cleanup');rmSync(path,{recursive:true,force:true});}
