// Real local D1 SQL/FK checks plus full Worker HTTP/WS quota/claim integration.
// Run with --import ./backend/test/register.mjs for application JSON imports.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve,join,dirname,basename} from 'node:path';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {compactRoomRewardPage} from '../src/room-reward-retention.js';
import {readSnQuota} from '../src/phong/sn-quota.js';
import {ymdVN} from '../src/gio.js';
if(!process.env.AUDIT_TOOL_MODULES)throw Error('Set AUDIT_TOOL_MODULES');
const require=createRequire(join(resolve(process.env.AUDIT_TOOL_MODULES),'_audit.cjs'));
const {Miniflare}=require('miniflare'),{build}=require('esbuild');
const {convertV4MiniflareOptions}=await import('./miniflare-runtime.mjs');
const root=fileURLToPath(new URL('../../',import.meta.url)),temp=mkdtempSync(join(tmpdir(),'vltk-retention-runtime-'));
const bundle=await build({entryPoints:[join(root,'backend/src/index.js')],bundle:true,write:false,format:'esm',platform:'browser',target:'es2022'});
console.log('BUNDLE',JSON.stringify({bytes:bundle.outputFiles[0].contents.length,sha256:createHash('sha256').update(bundle.outputFiles[0].contents).digest('hex')}));
console.log('RETENTION_MODULE',JSON.stringify({sha256:createHash('sha256').update(readFileSync(join(root,'backend/src/room-reward-retention.js'))).digest('hex')}));
const options={cf:false,resourcePersistencePath:temp,workers:[{name:'retention-runtime',modules:true,script:bundle.outputFiles[0].text,compatibilityDate:'2026-01-01',d1Databases:{DB:'retention-local'},durableObjects:{PHONG:{className:'Phong',useSQLite:true}},bindings:{REALM_COMPAT:'1',SESSION_KEY:'retention-local-only'},serviceBindings:{ASSETS:()=>new Response('',{status:404})}}]};
const mf=new Miniflare(convertV4MiniflareOptions?convertV4MiniflareOptions(options):options);let ws,cookie='';const origin='https://retention.test';
const call=(path,body)=>mf.dispatchFetch(origin+path,{method:'POST',headers:{'Content-Type':'application/json',Cookie:cookie},body:JSON.stringify(body)});
const pulse=async()=>{const response=await call('/api/nhip',{o:0,s:null});assert.equal(response.status,200);return response.json();};
try{
 const db=await mf.getD1Database('DB'),schema=new DatabaseSync(':memory:');
 try{for(const path of ['backend/schema.sql','portal/migrations/0001_portal.sql'])schema.exec(readFileSync(join(root,path),'utf8'));for(const row of schema.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 0 WHEN 'index' THEN 1 ELSE 2 END").all())await db.prepare(row.sql).run();}finally{schema.close();}
 const registered=await call('/api/dang-ky',{ten:'retention',mk:'retentionLocal123'});assert.equal(registered.status,200);cookie=registered.headers.get('set-cookie').split(';')[0];
 const user=await db.prepare('SELECT id FROM users WHERE ten=?').bind('retention').first();
 await db.prepare('INSERT INTO characters(user_id,slot,data) VALUES(?,0,?)').bind(user.id,JSON.stringify({name:'RetentionHero',lvl:75,exp:1000,gold:0,bag:[],equip:{},skills:{},attr:{str:50000000},viTri:{z:37,x:100,y:100}})).run();
 const character=await db.prepare('SELECT id FROM characters WHERE user_id=? AND slot=0').bind(user.id).first();
 await db.prepare("INSERT INTO users(id,ten,muoi,bam) VALUES(2,'retention-other','fixture','fixture')").run();await db.prepare("INSERT INTO characters(id,user_id,slot,data) VALUES(2,2,0,'{}')").run();
 const producer='combat:'+'b'.repeat(64),now=Date.now(),old=now-8*86400000;
 const count=async table=>(await db.prepare('SELECT COUNT(*) n FROM '+table).first()).n;
 const exp=async()=>JSON.parse((await db.prepare('SELECT data FROM characters WHERE id=?').bind(character.id).first()).data).exp;
 function commands(id,seq,{kind='qcKq',day,claimed=1,amount=10,uid=user.id,cid=character.id,payload,position=true}={}){
  const list=[db.prepare('INSERT INTO room_rewards(id,user_id,slot,character_id,zone,exp,payload,claimed) VALUES(?,?,0,?,37,?,?,?)').bind(id,uid,cid,amount,payload??JSON.stringify({kind,ngay:day,dem:1,toiDa:3,tin:[]}),claimed)];
  if(position)list.push(db.prepare('INSERT INTO room_reward_positions(receipt_id,producer,sequence,published_at) VALUES(?,?,?,?)').bind(id,producer,seq,old));return list;
 }
 await db.prepare('INSERT INTO room_reward_checkpoints(producer,sequence,updated_at) VALUES(?,100,?)').bind(producer,now).run();
 const full=[];for(let i=1;i<=100;i++)full.push(...commands('full'+String(i).padStart(3,'0'),i));await db.batch(full);
 const first=await compactRoomRewardPage(db);assert.equal(first.scanned,100);assert.equal(first.deleted,100);assert.ok(first.nextCursor);assert.equal(await count('room_rewards'),0);assert.equal(await count('room_reward_positions'),0);assert.equal(await count('room_reward_checkpoints'),1);assert.equal(await exp(),1000);
 assert.equal((await compactRoomRewardPage(db,{cursor:first.nextCursor})).scanned,0);
 console.log('PASS real D1 deletes a full 100-row page with atomic position cascade and preserved checkpoint');
 const mixed=[];for(let i=1;i<=3;i++)mixed.push(...commands('current'+i,100+i,{kind:'snThuong',day:ymdVN(now)}));
 mixed.push(...commands('old-sn',104,{kind:'snThuong',day:ymdVN(now-86400000)}),...commands('pending-sn',105,{kind:'snThuong',day:ymdVN(now-86400000),claimed:0,amount:20}),...commands('malformed',106,{uid:2,cid:2,payload:'{'}),...commands('unacked',107),...commands('legacy',108,{position:false}));
 await db.batch(mixed);await db.prepare('UPDATE room_reward_checkpoints SET sequence=106 WHERE producer=?').bind(producer).run();
 await db.prepare("INSERT INTO room_reward_quarantine(id,reason,payload) VALUES('quarantine','fixture','{}')").run();
 const owner={uid:user.id,o:0,characterId:character.id,tk:'retention'};assert.equal((await readSnQuota({env:{DB:db}},owner)).dem,3);
 const cleaned=await compactRoomRewardPage(db);assert.equal(cleaned.deleted,1);assert.equal(await count('room_rewards'),7);assert.equal(await count('room_reward_positions'),6);assert.equal(await count('room_reward_quarantine'),1);assert.equal((await db.prepare("SELECT claimed FROM room_rewards WHERE id='pending-sn'").first()).claimed,0);assert.equal(await exp(),1000);
 const before=await pulse();assert.equal(before.snh.dem,3);assert.equal(before.snh.quotaDangDoiSoat,0);assert.equal(await exp(),1020);assert.equal((await db.prepare("SELECT claimed FROM room_rewards WHERE id='pending-sn'").first()).claimed,1);
 assert.equal((await compactRoomRewardPage(db)).deleted,1);assert.equal((await readSnQuota({env:{DB:db}},owner)).dem,3);assert.equal(await exp(),1020);await pulse();assert.equal(await exp(),1020);
 console.log('PASS real D1 retains current SN quota, pending EXP, malformed history, legacy and quarantine');
 const opened=await mf.dispatchFetch(origin+'/api/ws?zone=37',{headers:{Upgrade:'websocket',Origin:origin,Cookie:cookie}});assert.equal(opened.status,101);ws=opened.webSocket;ws.accept();ws.send(JSON.stringify({t:'vao',o:0,zone:37}));
 const mob=before.snh.ds[0];ws.send(JSON.stringify({t:'nst',u:mob[0],d:5000000}));
 await new Promise((done,fail)=>{const timer=setTimeout(()=>{ws.removeEventListener('message',receive);fail(Error('WS barrier timeout'));},5000);function receive(event){if(JSON.parse(event.data).t==='qc'){clearTimeout(timer);ws.removeEventListener('message',receive);done();}}ws.addEventListener('message',receive);ws.send(JSON.stringify({t:'qcVao'}));});
 const after=await pulse();assert.equal(after.snh.dem,3);assert.equal(after.snh.ds.find(m=>m[0]===mob[0])[5],mob[5]);assert.equal(await exp(),1020);assert.equal(await count('room_rewards'),6);assert.equal((await db.prepare('SELECT sequence FROM room_reward_checkpoints WHERE producer=?').bind(producer).first()).sequence,106);
 console.log('PASS Worker WS still blocks a fourth SN kill after retention and claims old pending EXP once');
}finally{
 try{ws?.close();}catch{}await mf.dispose();const path=resolve(temp);if(dirname(path)!==resolve(tmpdir())||!basename(path).startsWith('vltk-retention-runtime-'))throw Error('unsafe retention cleanup');rmSync(path,{recursive:true,force:true});
}
