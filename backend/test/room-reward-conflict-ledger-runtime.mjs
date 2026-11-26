// T09 Mức 1 trên Durable Object `Phong` THẬT (workerd/miniflare, SQLite DO storage + D1 native): bơm grant lệch vào outbox bền của DO,
// publisher mới ghim/conflict + ghi sổ, hoán sang publisher cũ (fixture `git show 36e518d^1`) chạy trong CHÍNH DO đó, kiểm sổ còn đủ nội dung.
// Cần AUDIT_TOOL_MODULES (miniflare 4.20260730.0 + esbuild 0.24.0). Không có Map/SQLite giả thay DO.
// Các assertion về outbox đọc từ một instance DO MỚI sau khi dispose + tạo lại Miniflare trên cùng thư mục lưu trữ (resourcePersistencePath):
// instance mới nạp lại outbox từ DO storage (loadQc), không đọc heap của instance đã chạy publisher. Giới hạn: đây là khởi động lại
// Miniflare (workerd mới), không phải mô phỏng đúng thời điểm cắt điện giữa hai lệnh ghi storage.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {join,resolve,dirname,basename} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
assert.ok(process.env.AUDIT_TOOL_MODULES,'AUDIT_TOOL_MODULES is required');
const require=createRequire(join(resolve(process.env.AUDIT_TOOL_MODULES),'_room-reward-ledger.cjs'));
const {Miniflare}=require('miniflare'),{build}=require('esbuild');
const {convertV4MiniflareOptions}=await import('./miniflare-runtime.mjs');
const root=fileURLToPath(new URL('../../',import.meta.url)),origin='https://room-reward-ledger.test';
const oldSource=readFileSync(join(root,'backend/test/fixtures/room-rewards-pre-t09.js.txt'),'utf8');
// Publisher cũ vào bundle như module ảo; import tương đối của nó phân giải về backend/src (cùng các module với publisher mới).
const oldPublisher={name:'old-room-rewards',setup(b){
  b.onResolve({filter:/^old-room-rewards$/},()=>({path:'old-room-rewards',namespace:'old-room-rewards'}));
  b.onLoad({filter:/.*/,namespace:'old-room-rewards'},()=>({contents:oldSource,resolveDir:join(root,'backend/src'),loader:'js'}));
}};
const bundle=await build({entryPoints:[join(root,'backend/test/room-reward-ledger-entry.mjs')],bundle:true,write:false,format:'esm',platform:'browser',plugins:[oldPublisher]});
const temp=mkdtempSync(join(tmpdir(),'vltk-room-ledger-'));
const options={cf:false,port:0,resourcePersistencePath:temp,workers:[{name:'room-reward-ledger',modules:true,script:bundle.outputFiles[0].text,compatibilityDate:'2026-01-01',
  d1Databases:{DB:'room-reward-ledger-local'},durableObjects:{PHONG:{className:'Phong',useSQLite:true}},bindings:{REALM_COMPAT:'1',SESSION_KEY:'local-room-reward-ledger',TEST_MODE:'1'},serviceBindings:{ASSETS:()=>new Response('',{status:404})}}]};
const create=()=>new Miniflare(convertV4MiniflareOptions?convertV4MiniflareOptions(options):options);
let mf=create();
let cookie='';
const call=(path,body)=>mf.dispatchFetch(origin+path,{method:'POST',headers:{Cookie:cookie,'Content-Type':'application/json'},body:JSON.stringify(body)});
try{
  let db=await mf.getD1Database('DB');const schema=new DatabaseSync(':memory:');
  try{
    for(const path of ['backend/schema.sql','portal/migrations/0001_portal.sql'])schema.exec(readFileSync(join(root,path),'utf8'));
    for(const {sql} of schema.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 0 WHEN 'index' THEN 1 ELSE 2 END").all())await db.prepare(sql).run();
  }finally{schema.close();}
  const registered=await call('/api/dang-ky',{ten:'ledgerdo',mk:'local-ledger-password'});assert.equal(registered.status,200);cookie=registered.headers.get('set-cookie').split(';')[0];
  const {id:uid}=await db.prepare('SELECT id FROM users WHERE ten=?').bind('ledgerdo').first();
  await db.prepare('INSERT INTO characters(user_id,slot,data) VALUES(?,?,?)').bind(uid,0,JSON.stringify({name:'LedgerDo',lvl:75,exp:0,gold:0,bag:[],equip:{},attr:{},skills:{},viTri:{z:2,x:100,y:100}})).run();
  const cid=(await db.prepare('SELECT id FROM characters WHERE user_id=? AND slot=0').bind(uid).first()).id;
  let room;
  const attach=async()=>{db=await mf.getD1Database('DB');const ns=await mf.getDurableObjectNamespace('PHONG');room=ns.get(ns.idFromName('zone-2'));};
  // Khởi động lại toàn bộ workerd trên cùng thư mục lưu trữ: instance DO mới, heap rỗng, chỉ còn DO storage + D1.
  const restart=async()=>{await mf.dispose();mf=create();await attach();};
  await attach();
  const hook=async(path,body)=>{const r=await room.fetch(origin+path,{method:body?'POST':'GET',body:body&&JSON.stringify(body)});assert.equal(r.status,200,await r.clone().text());return r.json();};
  // Ba grant trong outbox DO: g1 receipt lệch payload chưa claim (ghim), g2 receipt lệch đã claimed=1 (chỉ conflict), g3 tốt.
  const queue=async(dem,kn)=>(await hook('/__queue',{mapName:'snCho',account:'ledgerdo',uid,characterId:cid,kind:'snThuong',zone:37,kn,metadata:{dem,toiDa:3}})).id;
  const g1=await queue(1,11),g2=await queue(2,12),g3=await queue(3,13);
  assert.deepEqual((await hook('/__outbox')).outbox.sort(),[g1,g2,g3].sort(),'the real DO outbox holds all three grants');
  const receipt=(id,exp,payload,claimed)=>db.prepare('INSERT INTO room_rewards(id,user_id,slot,character_id,zone,exp,payload,claimed) VALUES(?,?,?,?,?,?,?,?)').bind(id,uid,0,cid,37,exp,payload,claimed).run();
  await receipt(g1,11,JSON.stringify({dem:99,toiDa:3,kind:'snThuong',tin:[]}),0);
  await receipt(g2,12,JSON.stringify({dem:98,toiDa:3,kind:'snThuong',tin:[]}),1);
  // 1) Publisher MỚI trong DO thật.
  const afterNew=await hook('/__publish',{});
  assert.deepEqual(afterNew.outbox.sort(),[g1,g2].sort(),'conflicting grants stay in the DO outbox; the sound one is acknowledged');
  assert.equal((await db.prepare('SELECT exp FROM room_rewards WHERE id=?').bind(g3).first()).exp,13);
  assert.equal((await db.prepare('SELECT claimed FROM room_rewards WHERE id=?').bind(g1).first()).claimed,2,'unclaimed mismatch is pinned');
  assert.equal((await db.prepare('SELECT claimed FROM room_rewards WHERE id=?').bind(g2).first()).claimed,1,'a claimed receipt is never revoked');
  assert.equal((await db.prepare('SELECT reason FROM room_reward_quarantine WHERE id=?').bind(g1).first()).reason,'receipt-mismatch');
  const ledger=(await db.prepare('SELECT id,grant_hash,reason,grant,resolved FROM room_reward_conflicts ORDER BY id').all()).results;
  assert.deepEqual(ledger.map(r=>[r.id,r.reason,r.resolved]).sort(),[[g1,'room-reward-receipt-mismatch',0],[g2,'room-reward-receipt-mismatch',0]].sort());
  for(const r of ledger)assert.match(r.grant_hash,/^[0-9a-f]{64}$/);
  const stored=Object.fromEntries(ledger.map(r=>[r.id,JSON.parse(r.grant)]));
  assert.equal(stored[g1].kn,11);assert.equal(stored[g1].metadata.dem,1);assert.equal(stored[g2].kn,12);assert.equal(stored[g2].metadata.dem,2);
  assert.equal(stored[g1].account,'ledgerdo');assert.equal(stored[g1].uid,uid);assert.ok(!('_sealed' in stored[g1]));
  // Instance mới: outbox nạp từ DO storage cho thấy g3 đã ACK bền và g1/g2 vẫn còn.
  await restart();
  assert.deepEqual((await hook('/__outbox')).outbox.sort(),[g1,g2].sort(),'after a restart the durable outbox holds exactly the conflicting grants');
  console.log('PASS real DO: new publisher pins/records conflicts with the full grant and keeps them in the durable outbox');
  // 2) Rollback: CHÍNH DO đó chạy publisher CŨ (fixture) trên trạng thái D1 do publisher mới để lại.
  const afterOld=await hook('/__old_flush',{});
  assert.deepEqual(afterOld.outbox,[],'documented hazard: the old publisher ACKs the pinned and the claimed-mismatch grants, so the DO outbox no longer holds them');
  await restart();
  assert.deepEqual((await hook('/__outbox')).outbox,[],'the ACK is durable in the DO storage: a FRESH instance (restarted workerd) loads an empty outbox from storage');
  const after=(await db.prepare('SELECT id,grant,resolved FROM room_reward_conflicts ORDER BY id').all()).results;
  assert.deepEqual(after.map(r=>[r.id,JSON.parse(r.grant).metadata.dem,r.resolved]).sort(),[[g1,1,0],[g2,2,0]].sort(),'the ledger still holds both full grants');
  const pin=await db.prepare("SELECT payload FROM room_reward_quarantine WHERE id=? AND reason='receipt-mismatch'").bind(g1).first();
  assert.equal(JSON.parse(pin.payload).metadata.dem,1,'the pinned grant is also in quarantine');
  assert.equal((await db.prepare('SELECT claimed FROM room_rewards WHERE id=?').bind(g1).first()).claimed,2,'the pin still blocks every claim');
  console.log('PASS real DO: after swapping to the pre-T09 publisher the grants are ACKed (hazard) but their content survives in room_reward_conflicts and quarantine');
}finally{await mf.dispose();const p=resolve(temp);if(dirname(p)!==resolve(tmpdir())||!basename(p).startsWith('vltk-room-ledger-'))throw Error('unsafe test cleanup');rmSync(p,{recursive:true,force:true});}
