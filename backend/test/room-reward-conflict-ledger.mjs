// T09 Mức 1: sổ conflict bền vững `room_reward_conflicts` (bản sao đầy đủ grant đang conflict, chỉ ghi ở nhánh conflict).
// SQLite offline (schema.sql khai báo). Publisher cũ lấy từ `git show 36e518d^1:backend/src/room-rewards.js` (fixture).
import assert from 'node:assert/strict';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {makeStrictDB} from './strict-db.mjs';
import {flushRoomRewards,roomRewardSchema,RoomRewardConflict,grantHash,LEDGER_PER_FLUSH,claimRoomRewards} from '../src/room-rewards.js';
import {envNT} from '../src/nguyentu.js';
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));
DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'ledger','fixture','fixture'); INSERT INTO characters(user_id,slot,data) VALUES(1,0,'{\"name\":\"hero\",\"lvl\":30,\"exp\":0}')");
await roomRewardSchema(DB);
const CID=DB.raw.prepare('SELECT id FROM characters WHERE user_id=1 AND slot=0').get().id,ACCOUNT='ledger';
const OK_PAYLOAD='{"kind":"qcKq","tin":[]}';
const grantOf=(id,kn=7,over={})=>({id,account:ACCOUNT,kind:'qcKq',zone:319,kn,tin:[],slot:0,uid:1,characterId:CID,metadata:{},...over});
const outboxOf=(...grants)=>({env:{DB},qcCho:new Map([[ACCOUNT,{kn:grants.reduce((n,g)=>n+g.kn,0),tin:[],_grants:grants}]])});
const pendingIds=ph=>(ph.qcCho.get(ACCOUNT)?._grants||[]).map(g=>g.id);
const receipt=(id,{exp=7,payload=OK_PAYLOAD,claimed=0}={})=>DB.raw.prepare('INSERT INTO room_rewards(id,user_id,slot,character_id,zone,exp,payload,claimed) VALUES(?,?,?,?,?,?,?,?)').run(id,1,0,CID,319,exp,payload,claimed);
const quarantine=(id,reason,payload)=>DB.raw.prepare('INSERT INTO room_reward_quarantine(id,reason,payload) VALUES(?,?,?)').run(id,reason,payload);
const ledgerRows=()=>DB.raw.prepare('SELECT * FROM room_reward_conflicts ORDER BY id').all().map(r=>({...r}));
const flushed=async ph=>flushRoomRewards(ph).then(()=>null,e=>e);
// Phép đo là SỐ STATEMENT (c.n): mỗi statement của một batch được tính là một query. Đó là cận trên BẢO THỦ của quota "1000 query/invocation":
// tài liệu D1 (limits, mục Batch limits) tính mỗi `db.batch()` là MỘT query. Số statement vẫn là phép đo đúng để chứng minh trần 25 upsert sổ;
// đếm thêm c.batches (số lần gọi db.batch) và c.direct (prepare().run/first/all riêng) để thấy cận dưới (batches + direct).
const countQueries=(db=DB)=>{
  const c={n:0,batches:0,direct:0},prepare=db.prepare,batch=db.batch,wrap=s=>({...s,bind:(...a)=>wrap(s.bind(...a)),first:(...a)=>{c.n++;c.direct++;return s.first(...a);},all:(...a)=>{c.n++;c.direct++;return s.all(...a);},run:(...a)=>{c.n++;c.direct++;return s.run(...a);}});
  db.prepare=sql=>wrap(prepare.call(db,sql));db.batch=async list=>{c.n+=list.length;c.batches++;return batch.call(db,list);};
  c.stop=()=>{db.prepare=prepare;db.batch=batch;};c.lower=()=>c.batches+c.direct;return c;
};
let passed=0,failed=0;
async function test(name,fn){
  DB.raw.exec('DROP TRIGGER IF EXISTS ledger_fail; DELETE FROM room_rewards; DELETE FROM room_reward_quarantine; DELETE FROM room_reward_conflicts; DELETE FROM room_reward_positions');
  try{await fn();passed++;console.log('PASS',name);}catch(e){failed++;console.error('FAIL',name,e.stack||e.message);}
}
// Nạp publisher cũ (trước PR #104) làm fixture: chỉ đổi đường dẫn import tương đối thành đường dẫn tuyệt đối tới backend/src.
async function loadOldPublisher(){
  const dir=mkdtempSync(join(tmpdir(),'old-room-rewards-')),src=pathToFileURL(fileURLToPath(new URL('../src/',import.meta.url))).href;
  const text=readFileSync(new URL('./fixtures/room-rewards-pre-t09.js.txt',import.meta.url),'utf8').replaceAll(/from '\.\//g,`from '${src}`);
  const file=join(dir,'room-rewards-pre-t09.mjs');writeFileSync(file,text);
  try{return await import(pathToFileURL(file).href);}finally{rmSync(dir,{recursive:true,force:true});}
}

await test('conflict path: full grant is recorded, the conflicting grant stays un-ACKed, sound grants still publish',async()=>{
  const bad=grantOf('a-bad',7,{metadata:{dem:1}}),claimed=grantOf('c-claimed'),foreign=grantOf('d-foreign',7,{account:'nobody',uid:undefined,characterId:undefined}),good=grantOf('z-good',9);
  receipt('a-bad',{exp:7,payload:'{"kind":"qcKq","tin":[],"dem":2}'});                // payload lệch, chưa claim -> ghim + conflict
  receipt('c-claimed',{exp:7,payload:'{"kind":"qcKq","tin":["x"]}',claimed:1});        // đã claim -> chỉ báo conflict
  quarantine('d-foreign','owner-not-found','{"someone":"else"}');                      // quarantine của người khác -> conflict
  const ph=outboxOf(bad,claimed,foreign,good);
  const error=await flushed(ph);
  assert.ok(error instanceof RoomRewardConflict);
  assert.deepEqual(error.conflicts.map(c=>[c.id,c.message]).sort(),[['a-bad','room-reward-receipt-mismatch'],['c-claimed','room-reward-receipt-mismatch'],['d-foreign','room-reward-quarantine-conflict']]);
  assert.deepEqual(pendingIds(ph).sort(),['a-bad','c-claimed','d-foreign'],'conflict grants are never ACKed');
  assert.equal(DB.raw.prepare("SELECT exp FROM room_rewards WHERE id='z-good'").get().exp,9,'the sound grant published');
  const rows=ledgerRows();
  assert.deepEqual(rows.map(r=>[r.id,r.reason,r.resolved]),[['a-bad','room-reward-receipt-mismatch',0],['c-claimed','room-reward-receipt-mismatch',0],['d-foreign','room-reward-quarantine-conflict',0]]);
  for(const [row,g] of [[rows[0],bad],[rows[1],claimed],[rows[2],foreign]]){
    const stored=JSON.parse(row.grant);assert.ok(!('_sealed' in stored),'transient seal marker is not part of the grant');
    assert.deepEqual(stored,JSON.parse(JSON.stringify({...g,_sealed:undefined})),'full grant');assert.equal(row.first_seen,row.last_seen);
  }
  assert.equal(DB.raw.prepare("SELECT claimed FROM room_rewards WHERE id='a-bad'").get().claimed,2,'the unclaimed mismatch is still pinned');
  assert.equal(DB.raw.prepare("SELECT claimed FROM room_rewards WHERE id='c-claimed'").get().claimed,1,'a claimed receipt is never revoked');
  assert.equal(DB.raw.prepare("SELECT count(*) n FROM room_reward_conflicts WHERE id='z-good'").get().n,0);
});
await test('ledger row keeps first_seen, refreshes last_seen and reason, and reopens a resolved row',async()=>{
  const real=Date.now;let clock=1000;Date.now=()=>clock;
  try{
    receipt('a-bad',{payload:'{"kind":"qcKq","tin":[],"x":1}',claimed:1});
    const ph=outboxOf(grantOf('a-bad'));
    assert.ok(await flushed(ph));
    clock=2000;assert.ok(await flushed(ph));
    assert.deepEqual(ledgerRows().map(r=>[r.first_seen,r.last_seen,r.resolved]),[[1000,2000,0]]);
    DB.raw.exec("UPDATE room_reward_conflicts SET resolved=1,reason='stale'");
    clock=3000;assert.ok(await flushed(ph));
    const [row]=ledgerRows();
    assert.deepEqual([row.first_seen,row.last_seen,row.resolved,row.reason],[1000,3000,0,'room-reward-receipt-mismatch'],'a recurring conflict reopens a resolved row');
    assert.equal(JSON.parse(row.grant).id,'a-bad');assert.equal(row.grant_hash,await grantHash(grantOf('a-bad')),'row is keyed by the SHA-256 of the exact grant JSON');
    // Phiên bản grant khác của cùng id (outbox bị ghi đè) là hàng riêng; bản cũ không bị mất, mỗi hàng có first/last_seen riêng.
    clock=4000;const second=outboxOf(grantOf('a-bad',7,{metadata:{dem:9}}));assert.ok(await flushed(second));
    assert.deepEqual(ledgerRows().map(r=>[r.id,JSON.parse(r.grant).metadata.dem??null,r.first_seen,r.last_seen]).sort((x,y)=>x[2]-y[2]),[['a-bad',null,1000,3000],['a-bad',9,4000,4000]]);
    assert.notEqual(new Set(ledgerRows().map(r=>r.grant_hash)).size,1);
  }finally{Date.now=real;}
});
await test('failure to record never breaks the flush: no throw, conflicts stay un-ACKed, sound grants publish, the next flush records them',async()=>{
  receipt('a-bad',{payload:'{"kind":"qcKq","tin":[],"x":1}'});receipt('c-claimed',{payload:'{"kind":"qcKq","tin":[],"y":1}',claimed:1});
  const ph=outboxOf(grantOf('a-bad'),grantOf('c-claimed'),grantOf('z-good',9));
  DB.raw.exec("CREATE TRIGGER ledger_fail BEFORE INSERT ON room_reward_conflicts BEGIN SELECT RAISE(ABORT,'ledger unavailable'); END");
  const errors=[],real=console.error;console.error=(...a)=>errors.push(a.join(' '));
  let error;try{error=await flushed(ph);}finally{console.error=real;}
  assert.ok(error instanceof RoomRewardConflict,'only the conflict report is raised (as without the ledger), never the ledger failure');assert.doesNotMatch(String(error.message),/ledger unavailable/);
  assert.deepEqual(pendingIds(ph).sort(),['a-bad','c-claimed'],'un-ACKed because they conflict; the sound grant is ACKed');
  assert.equal(DB.raw.prepare("SELECT exp FROM room_rewards WHERE id='z-good'").get().exp,9);
  assert.equal(DB.raw.prepare("SELECT claimed FROM room_rewards WHERE id='a-bad'").get().claimed,2,'the pin still ran after the failed ledger write');
  assert.equal(ledgerRows().length,0);
  const logged=errors.filter(l=>l.startsWith('room-reward-ledger-error'));assert.equal(logged.length,1);assert.match(logged[0],/a-bad/);assert.doesNotMatch(logged[0],/"tin"|"kn"|"zone"/,'ids only, never the full grant');
  DB.raw.exec('DROP TRIGGER ledger_fail');
  assert.ok((await flushed(ph)) instanceof RoomRewardConflict);assert.deepEqual(ledgerRows().map(r=>r.id),['a-bad','c-claimed'],'the next flush records them');
});
await test('ledger DDL is NOT in the mandatory schema batch: a failing CREATE TABLE room_reward_conflicts is caught (room-reward-ledger-schema-error), publisher and claim keep working, and the ledger is written once the table can be created',async()=>{
  const D2=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));
  D2.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'ledger','fixture','fixture'); INSERT INTO characters(user_id,slot,data) VALUES(1,0,'{\"name\":\"hero\",\"lvl\":30,\"exp\":0}'); DROP TABLE room_reward_conflicts");
  const cid=D2.raw.prepare('SELECT id FROM characters WHERE user_id=1 AND slot=0').get().id,tableOf=()=>D2.raw.prepare("SELECT count(*) n FROM sqlite_master WHERE type='table' AND name='room_reward_conflicts'").get().n;
  const g=(id,kn=7)=>({id,account:ACCOUNT,kind:'qcKq',zone:319,kn,tin:[],slot:0,uid:1,characterId:cid,metadata:{}});
  D2.raw.prepare('INSERT INTO room_rewards(id,user_id,slot,character_id,zone,exp,payload,claimed) VALUES(?,?,?,?,?,?,?,?)').run('a-bad',1,0,cid,319,7,'{"kind":"qcKq","tin":[],"x":1}',0);
  let broken=true;const realPrepare=D2.prepare;
  D2.prepare=sql=>broken&&/^CREATE TABLE IF NOT EXISTS room_reward_conflicts/.test(sql)?{bind(){return this;},run:async()=>{throw new Error('ddl blocked');}}:realPrepare.call(D2,sql);
  const ph={env:{DB:D2},qcCho:new Map([[ACCOUNT,{kn:16,tin:[],_grants:[g('a-bad'),g('z-good',9)]}]])};
  const errors=[],real=console.error;console.error=(...a)=>errors.push(a.join(' '));
  let error;try{error=await flushRoomRewards(ph).then(()=>null,e=>e);await claimRoomRewards(envNT({DB:D2}),1,0);}finally{console.error=real;}
  assert.ok(error instanceof RoomRewardConflict,'only the conflict report is raised, never the DDL failure');assert.doesNotMatch(String(error.message),/ddl blocked/);
  assert.equal(D2.raw.prepare("SELECT exp FROM room_rewards WHERE id='z-good'").get().exp,9,'the sound grant published');
  assert.deepEqual(ph.qcCho.get(ACCOUNT)._grants.map(x=>x.id),['a-bad'],'the sound grant was ACKed, the conflict grant stays in the outbox');
  assert.equal(D2.raw.prepare("SELECT claimed FROM room_rewards WHERE id='a-bad'").get().claimed,2,'the pin ran');
  assert.equal(tableOf(),0,'no ledger table');assert.ok(errors.some(l=>l.startsWith('room-reward-ledger-schema-error')),'schema error logged');assert.ok(!errors.some(l=>l.startsWith('room-reward-ledger-error')));
  broken=false;D2.prepare=realPrepare;
  assert.ok((await flushRoomRewards(ph).then(()=>null,e=>e)) instanceof RoomRewardConflict);
  assert.equal(tableOf(),1,'the table is created once the DDL works');assert.deepEqual(D2.raw.prepare('SELECT id FROM room_reward_conflicts').all().map(r=>r.id),['a-bad'],'and the ledger is written');
});
await test('budget with the DDL: the FIRST conflict flush on a DB object costs exactly one extra statement (CREATE TABLE IF NOT EXISTS, even when migration 0029 already made the table); the next flush does not; ceiling = baseline + LEDGER_PER_FLUSH + at most 1 DDL',async()=>{
  const D3=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));   // schema.sql đã có bảng sổ = trường hợp migration 0029 đã áp
  D3.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'ledger','fixture','fixture'); INSERT INTO characters(user_id,slot,data) VALUES(1,0,'{\"name\":\"hero\",\"lvl\":30,\"exp\":0}')");
  await roomRewardSchema(D3);   // loại chi phí khởi tạo schema bắt buộc khỏi phép đo
  const cid=D3.raw.prepare('SELECT id FROM characters WHERE user_id=1 AND slot=0').get().id,N=LEDGER_PER_FLUSH+10;
  const g=i=>({id:'k'+String(i).padStart(3,'0'),account:ACCOUNT,kind:'qcKq',zone:319,kn:7,tin:[],slot:0,uid:1,characterId:cid,metadata:{}});
  const grants=Array.from({length:N},(_,i)=>g(i));
  for(const x of grants)D3.raw.prepare('INSERT INTO room_rewards(id,user_id,slot,character_id,zone,exp,payload,claimed) VALUES(?,?,?,?,?,?,?,1)').run(x.id,1,0,cid,319,7,'{"kind":"qcKq","tin":[],"x":1}');
  const ph={env:{DB:D3},qcCho:new Map([[ACCOUNT,{kn:7*N,tin:[],_grants:grants}]])};
  const measure=async()=>{const seen=[],prepare=D3.prepare,batch=D3.batch;let n=0;D3.prepare=sql=>{seen.push(sql);return prepare.call(D3,sql);};D3.batch=async list=>{n+=list.length;return batch.call(D3,list);};
    try{await flushRoomRewards(ph).then(()=>null,e=>e);}finally{D3.prepare=prepare;D3.batch=batch;}
    return {prepared:seen.length,ddl:seen.filter(s=>/^CREATE TABLE IF NOT EXISTS room_reward_conflicts/.test(s)).length,upserts:seen.filter(s=>/^INSERT INTO room_reward_conflicts/.test(s)).length};};
  const first=await measure(),second=await measure();
  console.log('  first conflict flush on a fresh DB object: '+JSON.stringify(first)+'; next flush: '+JSON.stringify(second));
  assert.equal(first.ddl,1,'the first flush pays one DDL');assert.equal(second.ddl,0,'the next flush does not');
  assert.equal(first.upserts,LEDGER_PER_FLUSH);assert.equal(second.upserts,LEDGER_PER_FLUSH);
  assert.equal(first.prepared,second.prepared+1,'the whole difference is that one DDL statement: ceiling is baseline + LEDGER_PER_FLUSH + at most 1');
});
// Số query đo trên cùng kịch bản với publisher TRƯỚC thay đổi này (origin/main 9320a25): đường bình thường không đổi.
const NORMAL_PATH_QUERIES=20*3;
await test('normal path: writes nothing to room_reward_conflicts and costs the same queries as before the ledger',async()=>{
  const grants=Array.from({length:20},(_,i)=>grantOf('n'+String(i).padStart(3,'0'),i+1)),ph=outboxOf(...grants),c=countQueries();
  let error;try{error=await flushed(ph);}finally{c.stop();}
  assert.equal(error,null);assert.deepEqual(pendingIds(ph),[]);
  assert.equal(DB.raw.prepare('SELECT count(*) n FROM room_rewards').get().n,20);assert.equal(ledgerRows().length,0);
  console.log('  D1 queries for 20 sound grants: '+c.n);
  assert.ok(c.n<=4*20,'<=4 queries per grant: '+c.n);assert.equal(c.n,NORMAL_PATH_QUERIES);
});
await test('budget: a conflict costs <=5 statements per grant; 250 conflicting grants in one flush stay under 1000 statements (conservative upper bound of the query quota)',async()=>{
  // Ghim lần đầu: read + 2 lệnh ghim = 3 query/grant; sổ cộng thêm tối đa LEDGER_PER_FLUSH.
  const pinned=Array.from({length:40},(_,i)=>grantOf('p'+String(i).padStart(3,'0')));
  for(const g of pinned)receipt(g.id,{payload:'{"kind":"qcKq","tin":[],"x":1}'});
  let ph=outboxOf(...pinned),c=countQueries(),error;
  try{error=await flushed(ph);}finally{c.stop();}
  assert.equal(error.conflicts.length,40);assert.ok(c.n<=3*40+LEDGER_PER_FLUSH,'pin + capped ledger: '+c.n);console.log('  D1 queries for 40 first-time pinned conflicts: '+c.n);
  assert.equal(ledgerRows().length,LEDGER_PER_FLUSH);assert.equal(DB.raw.prepare('SELECT count(*) n FROM room_rewards WHERE claimed=2').get().n,40,'every one pinned');
  c=countQueries();try{await flushed(ph);}finally{c.stop();}
  assert.ok(c.n<=40+LEDGER_PER_FLUSH,'already pinned: reads + capped ledger: '+c.n);assert.equal(ledgerRows().length,40,'with a stable candidate order the rotation completes the ledger on the second flush (best effort, not a guarantee)');
  // 250 grant conflict trong MỘT lần flush: claimed=1 lệch (không ghim) + quarantine của người khác.
  DB.raw.exec('DELETE FROM room_rewards; DELETE FROM room_reward_quarantine; DELETE FROM room_reward_conflicts');
  const many=Array.from({length:250},(_,i)=>grantOf('m'+String(i).padStart(3,'0')));
  for(const [i,g] of many.entries()){if(i%2)receipt(g.id,{payload:'{"kind":"qcKq","tin":[],"x":1}',claimed:1});else quarantine(g.id,'owner-not-found','{"someone":"else"}');}
  ph=outboxOf(...many);c=countQueries();
  try{error=await flushed(ph);}finally{c.stop();}
  console.log('  D1 statements for 250 conflicting grants: '+c.n+' (batches '+c.batches+' + direct '+c.direct+' = '+c.lower()+' queries by the D1 documentation)');
  assert.equal(error.conflicts.length,250);assert.equal(pendingIds(ph).length,250);assert.equal(ledgerRows().length,LEDGER_PER_FLUSH);
  assert.ok(c.n<=250+LEDGER_PER_FLUSH,'baseline reads + capped ledger: '+c.n);
});
await test('no pin cap: 250 first-time mismatched receipts are ALL pinned in the first flush (claim pays none, including #176+); only the ledger is budgeted and catches up next flush',async()=>{
  const mkDb=()=>{
    const d=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));   // schema chưa khởi tạo: roomRewardSchema nằm trong số đo
    d.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'ledger','fixture','fixture'); INSERT INTO characters(user_id,slot,data) VALUES(1,0,'{\"name\":\"hero\",\"lvl\":30,\"exp\":0}')");
    return d;
  };
  const D2=mkDb(),many=Array.from({length:250},(_,i)=>grantOf('f'+String(i).padStart(3,'0')));
  const seed=d=>{for(const g of many)d.raw.prepare('INSERT INTO room_rewards(id,user_id,slot,character_id,zone,exp,payload,claimed) VALUES(?,?,?,?,?,?,?,0)').run(g.id,1,0,CID,319,7,'{"kind":"qcKq","tin":[],"x":1}');};
  seed(D2);
  const ph={env:{DB:D2},qcCho:new Map([[ACCOUNT,{kn:1750,tin:[],_grants:many}]])};
  const count=(d,sql)=>d.raw.prepare(sql).get().n,pinnedN=()=>count(D2,'SELECT count(*) n FROM room_rewards WHERE claimed=2'),ledgerN=()=>count(D2,'SELECT count(*) n FROM room_reward_conflicts'),quarN=()=>count(D2,'SELECT count(*) n FROM room_reward_quarantine');
  let c=countQueries(D2),error;
  try{error=await flushRoomRewards(ph).then(()=>null,e=>e);}finally{c.stop();}
  console.log('  D1 statements for 250 first-time pins in one flush (with schema init): '+c.n+', ledger rows: '+ledgerN()+' (batches '+c.batches+' + direct '+c.direct+' = '+c.lower()+')');
  assert.ok(c.n<1000,'statements: '+c.n);assert.ok(c.lower()<c.n);assert.equal(error.conflicts.length,250);
  assert.equal(pinnedN(),250,'every mismatched receipt is isolated at once, no cap');assert.equal(quarN(),250);
  assert.equal(ledgerN(),LEDGER_PER_FLUSH,'the ledger adds a hard-capped number of upserts per flush, whatever the backlog');
  assert.equal(ph.qcCho.get(ACCOUNT)._grants.length,250,'nothing acknowledged');
  // Claim THẬT trên receipt thứ #176+ (và mọi receipt khác): không receipt lệch nào được trả.
  const claimEnv=envNT({DB:D2}),before=D2.raw.prepare('SELECT id,claimed,payload FROM room_rewards ORDER BY id').all().map(r=>({...r}));
  await claimRoomRewards(claimEnv,1,0);
  assert.deepEqual(D2.raw.prepare('SELECT id,claimed,payload FROM room_rewards ORDER BY id').all().map(r=>({...r})),before,'claim changed nothing');
  assert.equal(count(D2,"SELECT count(*) n FROM room_rewards WHERE claimed=1"),0);
  for(const id of ['f175','f200','f249'])assert.equal(D2.raw.prepare('SELECT claimed FROM room_rewards WHERE id=?').get(id).claimed,2,id+' (#176+) is isolated');
  // Đối chứng: cùng receipt KHÔNG bị ghim thì claim trả chúng (test có khả năng phát hiện lỗi).
  const D3=mkDb();seed(D3);await claimRoomRewards(envNT({DB:D3}),1,0);
  assert.ok(count(D3,'SELECT count(*) n FROM room_rewards WHERE claimed=1')>0,'control: unpinned mismatched receipts ARE paid by a claim');
  // Các flush kế: mỗi flush ghi sổ thêm LEDGER_PER_FLUSH; đủ 250 sau ceil((250-25)/25)=9 flush nữa.
  let flushes=0;while(ledgerN()<250&&flushes<12){c=countQueries(D2);try{error=await flushRoomRewards(ph).then(()=>null,e=>e);}finally{c.stop();}flushes++;assert.ok(c.n<1000,'queries: '+c.n);}
  console.log('  flushes to record all 250 after the first: '+flushes);
  assert.equal(ledgerN(),250,'the ledger catches up');assert.ok(flushes<=Math.ceil(250/LEDGER_PER_FLUSH),'catches up in about 250/LEDGER_PER_FLUSH flushes: '+flushes);assert.equal(pinnedN(),250);assert.equal(quarN(),250);assert.equal(ph.qcCho.get(ACCOUNT)._grants.length,250,'still not acknowledged');
});
await test('backlog: 700 claimed=1 mismatching grants (no pin, the ledger is the only copy) -> reads stay at baseline, ledger statements <= LEDGER_PER_FLUSH per flush; with a STABLE candidate order the ledger fills in K flushes (best effort, no coverage guarantee)',async()=>{
  const many=Array.from({length:700},(_,i)=>grantOf('b'+String(i).padStart(3,'0')));
  for(const g of many)receipt(g.id,{payload:'{"kind":"qcKq","tin":[],"x":1}',claimed:1});
  const ph=outboxOf(...many);
  const stmts=[],real=DB.batch;DB.batch=async list=>{for(const s of list)stmts.push(s._sql||'');return real.call(DB,list);};
  let c=countQueries(),error;
  try{error=await flushed(ph);}finally{c.stop();DB.batch=real;}
  const ledgerStmts=stmts.filter(s=>/INTO room_reward_conflicts/.test(s)).length,otherStmts=stmts.length-ledgerStmts;
  console.log('  700 conflicts: statements '+c.n+' (reads '+otherStmts+', ledger '+ledgerStmts+')');
  assert.equal(otherStmts,700,'reads stay at the pre-PR baseline: one per grant, nothing more');
  assert.equal(ledgerStmts,LEDGER_PER_FLUSH,'hard cap per flush, regardless of the backlog');
  assert.equal(error.conflicts.length,700);assert.equal(pendingIds(ph).length,700,'nothing acknowledged');assert.equal(ledgerRows().length,LEDGER_PER_FLUSH);
  let flushes=1;while(ledgerRows().length<700&&flushes<40){await flushed(ph);flushes++;}
  assert.equal(ledgerRows().length,700,'under a stable candidate order (nothing ACKed, no reordering) the rotation reaches every grant — this is not a guarantee when the order changes');assert.equal(flushes,Math.ceil(700/LEDGER_PER_FLUSH));
});
await test('extra reads (350 grants without characterId: one owner SELECT each) never push the total past baseline + LEDGER_PER_FLUSH',async()=>{
  const many=Array.from({length:350},(_,i)=>grantOf('e'+String(i).padStart(3,'0'),7,{characterId:undefined}));
  for(const g of many)receipt(g.id,{payload:'{"kind":"qcKq","tin":[],"x":1}',claimed:1});
  const ph=outboxOf(...many);
  const stmts=[],real=DB.batch;DB.batch=async list=>{for(const s of list)stmts.push(s._sql||'');return real.call(DB,list);};
  let c=countQueries();try{await flushed(ph);}finally{c.stop();DB.batch=real;}
  const ledgerStmts=stmts.filter(s=>/INTO room_reward_conflicts/.test(s)).length,baseline=c.n-ledgerStmts;
  console.log('  350 grants with owner lookups: total '+c.n+' = baseline '+baseline+' + ledger '+ledgerStmts);
  assert.equal(baseline,700,'350 reads + 350 owner lookups, independent of the ledger');assert.ok(ledgerStmts<=LEDGER_PER_FLUSH);assert.ok(c.n<=baseline+LEDGER_PER_FLUSH);
});
// Legacy conflict: tổng hợp legacy có id cố định và quarantine cùng id mang payload khác -> isolate không xác nhận được -> conflict.
const legacyEntry=(i)=>({kn:5,tin:[],_legacy:{id:'L'+String(i).padStart(3,'0'),account:'leg'+i,source:'qcCho',kn:5,tin:[]}});
const legacyConflict=i=>quarantine('L'+String(i).padStart(3,'0'),'legacy-owner-unknown','{"someone":"else"}');
const recordStmts=()=>{const stmts=[],real=DB.batch;DB.batch=async list=>{for(const s of list)stmts.push(s._sql||'');return real.call(DB,list);};return {stmts,stop:()=>{DB.batch=real;}};};
await test('legacy conflicts share the ledger budget: 60 legacy conflicts -> <=LEDGER_PER_FLUSH ledger statements per flush, all recorded after 3 flushes',async()=>{
  const entries=Array.from({length:60},(_,i)=>legacyEntry(i));entries.forEach((_,i)=>legacyConflict(i));
  const ph={env:{DB},qcCho:new Map(entries.map((e,i)=>['leg'+i,e]))};
  let flushes=0;
  while(ledgerRows().length<60&&flushes<8){
    const rec=recordStmts();let error;try{error=await flushed(ph);}finally{rec.stop();}
    const n=rec.stmts.filter(s=>/INTO room_reward_conflicts/.test(s)).length;assert.ok(n<=LEDGER_PER_FLUSH,'ledger statements in one flush: '+n);assert.ok(error instanceof RoomRewardConflict);flushes++;
  }
  assert.equal(ledgerRows().length,60);assert.equal(flushes,3);assert.equal(ledgerRows().every(r=>r.reason==='room-reward-legacy-not-confirmed'),true);
  assert.equal([...ph.qcCho.values()].filter(e=>e._legacy).length,60,'legacy records are never acknowledged on this branch');
});
await test('mixed backlog: 40 legacy + 40 grant conflicts -> <=LEDGER_PER_FLUSH ledger statements in total, the sound grant still publishes in the same flush BEFORE the ledger write',async()=>{
  const legacy=Array.from({length:40},(_,i)=>legacyEntry(i));legacy.forEach((_,i)=>legacyConflict(i));
  const bad=Array.from({length:40},(_,i)=>grantOf('g'+String(i).padStart(2,'0')));for(const g of bad)receipt(g.id,{payload:'{"kind":"qcKq","tin":[],"x":1}',claimed:1});
  const good=grantOf('z-good',9);
  const ph={env:{DB},qcCho:new Map([...legacy.map((e,i)=>['leg'+i,e]),[ACCOUNT,{kn:0,tin:[],_grants:[...bad,good]}]])};
  let flushes=0;
  while(ledgerRows().length<80&&flushes<10){
    const rec=recordStmts();try{await flushed(ph);}finally{rec.stop();}
    const ledgerAt=rec.stmts.map((s,i)=>/INTO room_reward_conflicts/.test(s)?i:-1).filter(i=>i>=0),goodAt=rec.stmts.map((s,i)=>/INTO room_rewards\b/.test(s)?i:-1).filter(i=>i>=0);
    assert.ok(ledgerAt.length<=LEDGER_PER_FLUSH,'ledger statements in one flush: '+ledgerAt.length);
    if(flushes===0){assert.equal(DB.raw.prepare("SELECT exp FROM room_rewards WHERE id='z-good'").get().exp,9,'sound grant published in the very first flush');assert.ok(goodAt.length&&Math.max(...goodAt)<Math.min(...ledgerAt),'ledger is written AFTER the publish statements');}
    flushes++;
  }
  assert.equal(ledgerRows().length,80);assert.equal(flushes,Math.ceil(80/LEDGER_PER_FLUSH));
});
await test('flush scopes keep separate cursors: alternating whole-room and single-account flushes record all 50 conflicts (stable candidate order; best effort, not a coverage guarantee)',async()=>{
  const a=Array.from({length:30},(_,i)=>grantOf('a'+String(i).padStart(2,'0'))),b=Array.from({length:20},(_,i)=>grantOf('b'+String(i).padStart(2,'0'),7,{account:'acct-b'}));
  for(const g of [...a,...b])receipt(g.id,{payload:'{"kind":"qcKq","tin":[],"x":1}',claimed:1});
  const ph={env:{DB},qcCho:new Map([[ACCOUNT,{kn:0,tin:[],_grants:a}],['acct-b',{kn:0,tin:[],_grants:b}]])};
  for(let i=0;i<2;i++){await flushRoomRewards(ph).catch(()=>null);await flushRoomRewards(ph,ACCOUNT).catch(()=>null);}
  assert.equal(ledgerRows().length,50,'with a stable candidate order every conflict reached the ledger within two whole-room flushes, however the single-account flushes interleave');
});
await test('scope keys are safe for odd account names: onlyAccount "__proto__" (and "*", which must not share the whole-room cursor) with >25 conflicts are recorded (stable candidate order)',async()=>{
  for(const name of ['__proto__','*']){
    DB.raw.exec('DELETE FROM room_rewards; DELETE FROM room_reward_quarantine; DELETE FROM room_reward_conflicts');
    const mine=Array.from({length:40},(_,i)=>grantOf('o'+String(i).padStart(2,'0'),7,{account:name})),other=Array.from({length:30},(_,i)=>grantOf('w'+String(i).padStart(2,'0')));
    for(const g of [...mine,...other])receipt(g.id,{payload:'{"kind":"qcKq","tin":[],"x":1}',claimed:1});
    const ph={env:{DB},qcCho:new Map([[ACCOUNT,{kn:0,tin:[],_grants:other}],[name,{kn:0,tin:[],_grants:mine}]])};
    await flushRoomRewards(ph,name).catch(e=>{assert.ok(e instanceof RoomRewardConflict,String(e?.stack||e));});
    assert.equal(ledgerRows().length,LEDGER_PER_FLUSH,name+': first flush records the cap');
    await flushRoomRewards(ph,name).catch(e=>{assert.ok(e instanceof RoomRewardConflict,String(e?.stack||e));});
    assert.equal(ledgerRows().filter(r=>r.id.startsWith('o')).length,40,name+': the second flush completes the 40 conflicts of the account (no cursor lost or polluted)');
    assert.equal(Object.keys(Object.prototype).length,0,'Object.prototype was not polluted');assert.equal(ph._ledgerCursors instanceof Map,true);
    // Flush toàn phòng dùng con trỏ riêng: không bị con trỏ của tài khoản này ảnh hưởng, 70 conflict -> đủ sau 3 flush.
    let n=0;while(ledgerRows().length<70&&n<5){await flushRoomRewards(ph).catch(()=>null);n++;}
    assert.equal(ledgerRows().length,70,name+': whole-room flushes still finish the rest');
  }
});
await test('grant_hash follows the exact key order the publisher compares: metadata keys in another order = another version = two ledger rows',async()=>{
  const a=grantOf('k-order',7,{metadata:{x:1,y:2}}),b=grantOf('k-order',7,{metadata:{y:2,x:1}});
  assert.notEqual(await grantHash(a),await grantHash(b));assert.equal(await grantHash(a),await grantHash(JSON.parse(JSON.stringify({...a,_sealed:true}))),'transient seal and a JSON round trip do not change the hash');
  receipt('k-order',{payload:'{"kind":"qcKq","tin":[],"x":1,"y":2}',claimed:1});
  assert.ok(await flushed(outboxOf(a)));assert.ok(await flushed(outboxOf(b)));
  assert.equal(ledgerRows().length,2,'two versions, two rows');assert.deepEqual(ledgerRows().map(r=>JSON.stringify(JSON.parse(r.grant).metadata)).sort(),['{"x":1,"y":2}','{"y":2,"x":1}']);
});
await test('rollback to the pre-T09 publisher: it ACKs pinned and conflicting grants (the hazard) but their content is recoverable',async()=>{
  const old=await loadOldPublisher();
  const pinned=grantOf('a-pinned',7,{metadata:{dem:1}}),foreign=grantOf('d-foreign',7,{account:'nobody',uid:undefined,characterId:undefined});
  receipt('a-pinned',{exp:7,payload:'{"kind":"qcKq","tin":[],"dem":2}'});
  quarantine('d-foreign','owner-not-found','{"someone":"else"}');
  const mk=()=>outboxOf(grantOf('a-pinned',7,{metadata:{dem:1}}),grantOf('d-foreign',7,{account:'nobody',uid:undefined,characterId:undefined}));
  // Publisher mới: cả hai ở lại outbox, được ghi sổ; a-pinned bị ghim (claimed=2 + quarantine receipt-mismatch).
  const fresh=mk();assert.ok((await flushed(fresh)) instanceof RoomRewardConflict);
  assert.deepEqual(pendingIds(fresh).sort(),['a-pinned','d-foreign']);
  assert.equal(DB.raw.prepare("SELECT claimed FROM room_rewards WHERE id='a-pinned'").get().claimed,2);
  // Rollback: một Durable Object nạp lại cùng outbox rồi chạy publisher CŨ trên trạng thái D1 do publisher mới để lại.
  const rolledBack=mk();await old.flushRoomRewards(rolledBack);
  assert.deepEqual(pendingIds(rolledBack),[],'documented hazard: the old publisher ACKs both, so the outbox no longer holds them');
  // ...nhưng nội dung grant vẫn còn trong sổ conflict và quarantine.
  const byId=Object.fromEntries(ledgerRows().map(r=>[r.id,r]));
  assert.deepEqual(JSON.parse(byId['a-pinned'].grant),JSON.parse(JSON.stringify(pinned)));assert.equal(byId['a-pinned'].resolved,0);
  assert.deepEqual(JSON.parse(byId['d-foreign'].grant),JSON.parse(JSON.stringify(foreign)));
  const pin=DB.raw.prepare("SELECT reason,payload FROM room_reward_quarantine WHERE id='a-pinned'").get();
  assert.equal(pin.reason,'receipt-mismatch');assert.equal(JSON.parse(pin.payload).metadata.dem,1,'the pinned grant is also in quarantine');
  assert.equal(DB.raw.prepare("SELECT claimed FROM room_rewards WHERE id='a-pinned'").get().claimed,2,'the pin still blocks every claim');
});
await test('rollback with TWO different grant versions under one id: after the old publisher ACKs, both A and B are still in the ledger',async()=>{
  const old=await loadOldPublisher();
  // Receipt đã claimed=1, user/slot/exp khớp, chỉ payload lệch: publisher cũ chỉ so user/slot/exp nên ACK cả hai bản.
  receipt('dup-id',{exp:7,payload:'{"kind":"qcKq","tin":[],"dem":0}',claimed:1});
  const A=()=>grantOf('dup-id',7,{metadata:{dem:1}}),B=()=>grantOf('dup-id',7,{metadata:{dem:2}});
  const first=outboxOf(A());assert.ok((await flushed(first)) instanceof RoomRewardConflict);
  const second=outboxOf(B());assert.ok((await flushed(second)) instanceof RoomRewardConflict);   // outbox bị ghi đè thành B cùng id
  const rolled=outboxOf(B());await old.flushRoomRewards(rolled);
  assert.deepEqual(pendingIds(rolled),[],'the old publisher ACKs B');
  const rows=ledgerRows();assert.equal(rows.length,2);
  assert.deepEqual(rows.map(r=>JSON.parse(r.grant).metadata.dem).sort(),[1,2],'both versions survive');
  assert.deepEqual(rows.map(r=>r.grant_hash).sort(),[await grantHash(A()),await grantHash(B())].sort());
});
console.log(`room-reward-conflict-ledger: ${passed} passed, ${failed} failed`);
if(failed)process.exit(1);
