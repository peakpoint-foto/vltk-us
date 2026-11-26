// T09 Mức 2: tools/ops/room-reward-reconcile.mjs — dry-run mặc định, gỡ ghim có guard, audit, không bao giờ đụng claimed=1.
// D1 được tiêm (SQLite offline); adapter wrangler được kiểm bằng runner giả chạy SQL đã nhúng literal trên SQLite.
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {flushRoomRewards,roomRewardSchema} from '../src/room-rewards.js';
import {dryRun,applyUnpin,unpinStatements,inspect,main,wranglerDb,inlineSql,parseArgs} from '../../tools/ops/room-reward-reconcile.mjs';
const SCHEMA=fileURLToPath(new URL('../schema.sql',import.meta.url));
const OK='{"kind":"qcKq","tin":[]}',BAD='{"kind":"qcKq","tin":[],"x":1}';
function world(){
  const DB=makeStrictDB(SCHEMA);
  DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'ledger','fixture','fixture'); INSERT INTO characters(user_id,slot,data) VALUES(1,0,'{\"name\":\"hero\",\"lvl\":30,\"exp\":0}')");
  const cid=DB.raw.prepare('SELECT id FROM characters').get().id;
  const grant=(id,kn=7)=>({id,account:'ledger',kind:'qcKq',zone:319,kn,tin:[],slot:0,uid:1,characterId:cid,metadata:{}});
  const receipt=(id,{exp=7,payload=OK,claimed=0}={})=>DB.raw.prepare('INSERT INTO room_rewards(id,user_id,slot,character_id,zone,exp,payload,claimed) VALUES(?,?,?,?,?,?,?,?)').run(id,1,0,cid,319,exp,payload,claimed);
  const outbox=(...grants)=>({env:{DB},qcCho:new Map([['ledger',{kn:7,tin:[],_grants:grants}]])});
  const dump=()=>JSON.stringify(['room_rewards','room_reward_quarantine','room_reward_conflicts'].map(t=>DB.raw.prepare(`SELECT * FROM ${t} ORDER BY id`).all()));
  const row=id=>({...DB.raw.prepare('SELECT claimed,payload FROM room_rewards WHERE id=?').get(id)});
  const pins=()=>DB.raw.prepare('SELECT id,reason FROM room_reward_quarantine ORDER BY id').all().map(r=>[r.id,r.reason]);
  const ledger=id=>({...DB.raw.prepare('SELECT * FROM room_reward_conflicts WHERE id=?').get(id)});
  return {DB,cid,grant,receipt,outbox,dump,row,pins,ledger};
}
// Dựng trạng thái thật do publisher mới để lại: receipt lệch -> ghim (claimed=2 + quarantine) + sổ conflict.
async function pinned(w,id,payload=BAD){
  await roomRewardSchema(w.DB);w.receipt(id,{payload});
  const ph=w.outbox(w.grant(id));const error=await flushRoomRewards(ph).then(()=>null,e=>e);assert.ok(error,'publisher reports the conflict');
  assert.equal(w.row(id).claimed,2);return ph;
}
let passed=0,failed=0;
async function test(name,fn){try{await fn();passed++;console.log('PASS',name);}catch(e){failed++;console.error('FAIL',name,e.stack||e.message);}}
const auditTo=lines=>line=>lines.push(structuredClone(line));

await test('dry-run classifies (a) unpin / (b) compensate / (c) claimed and writes nothing',async()=>{
  const w=world();await pinned(w,'a-match');await pinned(w,'b-differs');
  w.receipt('c-claimed',{payload:BAD,claimed:1});
  await flushRoomRewards(w.outbox(w.grant('c-claimed'))).catch(()=>{});
  w.DB.raw.prepare("UPDATE room_rewards SET payload=? WHERE id='a-match'").run(OK);   // receipt giờ khớp grant đã ghim
  const before=w.dump();
  const report=await dryRun(w.DB);
  assert.equal(w.dump(),before,'dry-run writes nothing');
  const byId=Object.fromEntries(report.entries.map(e=>[e.id,e]));
  assert.deepEqual(report.entries.map(e=>[e.id,e.class,e.action]),[['a-match','a-unpin','unpin'],['b-differs','b-compensate','compensate'],['c-claimed','c-claimed','claimed-report-only']]);
  assert.equal(byId['b-differs'].grant.id,'b-differs','the grant is reported for manual compensation');assert.equal(byId['c-claimed'].claimed,1);
  const out=[];assert.equal(await main([],{db:w.DB,log:s=>out.push(s)}),0);assert.equal(JSON.parse(out[0]).mode,'dry-run');assert.equal(w.dump(),before);
});
await test('apply (a): ONE atomic batch unpins, resolves the conflict, appends audit lines; the publisher then ACKs the grant',async()=>{
  const w=world(),ph=await pinned(w,'a-match');w.DB.raw.prepare("UPDATE room_rewards SET payload=? WHERE id='a-match'").run(OK);
  const batches=[],original=w.DB.batch;w.DB.batch=async list=>{batches.push(list.length);return original(list);};
  const lines=[];const result=await applyUnpin(w.DB,'a-match',{audit:auditTo(lines),now:()=>'T'});
  w.DB.batch=original;
  assert.deepEqual(result,{id:'a-match',applied:true,status:'applied'});assert.deepEqual(batches,[3],'one batch');
  assert.deepEqual(w.row('a-match'),{claimed:0,payload:OK});assert.deepEqual(w.pins(),[]);assert.equal(w.ledger('a-match').resolved,1);
  assert.deepEqual(lines.map(l=>[l.id,l.action,l.status]),[['a-match','unpin','intent'],['a-match','unpin','applied']]);
  assert.equal(lines[0].before.quarantine.reason,'receipt-mismatch');assert.equal(JSON.parse(lines[0].before.receipt.payload).kind,'qcKq');assert.equal(lines[0].before.grant.id,'a-match');
  await flushRoomRewards(ph);assert.deepEqual([...ph.qcCho.get('ledger')._grants],[],'the receipt matches the grant and is unclaimed: the next flush ACKs it');
});
await test('guard: a receipt changed between read and write makes the batch a no-op (audit says noop-guard)',async()=>{
  const w=world();await pinned(w,'a-match');w.DB.raw.prepare("UPDATE room_rewards SET payload=? WHERE id='a-match'").run(OK);
  const before=w.dump(),original=w.DB.batch,lines=[];
  w.DB.batch=async list=>{w.DB.raw.prepare("UPDATE room_rewards SET payload=? WHERE id='a-match'").run('{"kind":"qcKq","tin":[],"changed":1}');return original(list);};
  const result=await applyUnpin(w.DB,'a-match',{audit:auditTo(lines)});w.DB.batch=original;
  assert.equal(result.applied,false);assert.equal(result.status,'noop-guard');
  assert.equal(w.row('a-match').claimed,2);assert.deepEqual(w.pins(),[['a-match','receipt-mismatch']]);assert.equal(w.ledger('a-match').resolved,0);
  assert.equal(lines.at(-1).status,'noop-guard');
  // Quarantine đổi giữa lúc đọc và ghi: cũng no-op, receipt vẫn claimed=2.
  const v=world();await pinned(v,'a-match');v.DB.raw.prepare("UPDATE room_rewards SET payload=? WHERE id='a-match'").run(OK);
  const o2=v.DB.batch;v.DB.batch=async list=>{v.DB.raw.prepare("UPDATE room_reward_quarantine SET payload=payload||' ' WHERE id='a-match'").run();return o2(list);};
  assert.equal((await applyUnpin(v.DB,'a-match',{audit:auditTo([])})).applied,false);v.DB.batch=o2;
  assert.equal(v.row('a-match').claimed,2);assert.equal(v.pins().length,1);assert.equal(v.ledger('a-match').resolved,0);
});
await test('never touches claimed=1: refused, and the guards make a forced batch a no-op',async()=>{
  const w=world();w.receipt('c-claimed',{payload:BAD,claimed:1});await flushRoomRewards(w.outbox(w.grant('c-claimed'))).catch(()=>{});
  const before=w.dump();
  await assert.rejects(()=>applyUnpin(w.DB,'c-claimed',{audit:auditTo([])}),/refuse: c-claimed thuộc loại c-claimed/);assert.equal(w.dump(),before);
  // Ép: trạng thái đọc khi còn claimed=2 nhưng hàng đã claimed=1 lúc ghi -> guard claimed=2 chặn.
  const w2=world();await pinned(w2,'a-match');w2.DB.raw.prepare("UPDATE room_rewards SET payload=? WHERE id='a-match'").run(OK);
  const {state}=await inspect(w2.DB,'a-match');
  w2.DB.raw.prepare("UPDATE room_rewards SET claimed=1 WHERE id='a-match'").run();const claimedDump=w2.dump();
  await w2.DB.batch(unpinStatements(w2.DB,'a-match',state,true));
  assert.equal(w2.dump(),claimedDump,'a paid receipt is neither unpinned nor altered');
});
await test('refusals: --apply needs --audit and --id; the D1 target is never defaulted; refusal writes nothing',async()=>{
  const w=world();await pinned(w,'a-match');w.DB.raw.prepare("UPDATE room_rewards SET payload=? WHERE id='a-match'").run(OK);const before=w.dump(),errs=[];
  const run=(argv,deps={})=>main(argv,{err:s=>errs.push(s),log(){},...deps});
  assert.equal(await run(['--apply','--id','a-match'],{db:w.DB}),2);assert.match(errs.at(-1),/--audit/);
  assert.equal(await run(['--apply','--audit','x.jsonl'],{db:w.DB}),2);assert.match(errs.at(-1),/--id/);
  assert.equal(await run([]),2);assert.match(errs.at(-1),/--config/);
  assert.equal(await run(['--config','c.toml','--db','d']),2,'neither --remote nor --local');
  assert.equal(await run(['--config','c.toml','--db','d','--remote','--local']),2,'both');
  assert.equal(await run(['--bogus']),2);assert.equal(await run(['--apply','--id']),2);
  assert.equal(w.dump(),before);
  // Hàng không phải loại (a): từ chối, không ghi audit, không ghi D1.
  const lines=[];assert.equal(await run(['--apply','--id','nope','--audit','x.jsonl'],{db:w.DB,append:l=>lines.push(l)}),2);assert.deepEqual(lines,[]);assert.equal(w.dump(),before);
  assert.deepEqual(parseArgs(['--remote','--db','d','--config','c']),{remote:true,db:'d',config:'c'});
  // --apply hợp lệ qua main: một hàng, có audit.
  assert.equal(await run(['--apply','--id','a-match','--audit','x.jsonl'],{db:w.DB,append:l=>lines.push(l)}),0);
  assert.deepEqual(lines.map(l=>l.status),['intent','applied']);assert.equal(w.row('a-match').claimed,0);
});
await test('an audit failure before the write blocks the write',async()=>{
  const w=world();await pinned(w,'a-match');w.DB.raw.prepare("UPDATE room_rewards SET payload=? WHERE id='a-match'").run(OK);const before=w.dump();
  await assert.rejects(()=>applyUnpin(w.DB,'a-match',{audit(){throw new Error('disk full');}}),/disk full/);assert.equal(w.dump(),before);
});
await test('wrangler adapter: literals round-trip quotes and NUL; a full dry-run and apply work through generated SQL',async()=>{
  const w=world(),nasty="{\"kind\":\"qcKq\",\"tin\":[\"it's\"],\"n\":\"a\\u0000b\"}";
  assert.equal(inlineSql("SELECT ? AS a,'?' AS b,?",['x',null]),"SELECT CAST(x'78' AS TEXT) AS a,'?' AS b,NULL");
  assert.throws(()=>inlineSql('SELECT ?',[]),/thiếu/);assert.throws(()=>inlineSql('SELECT 1',[1]),/thừa/);
  await roomRewardSchema(w.DB);
  w.receipt('a-match',{payload:OK});
  const g={...w.grant('a-match'),tin:["it's"],metadata:{n:'a\u0000b'}};
  w.DB.raw.prepare("UPDATE room_rewards SET payload=? WHERE id='a-match'").run(JSON.stringify({n:'a\u0000b',kind:'qcKq',tin:["it's"]}));
  // ghim bằng chính payload receipt (đã khớp grant) để có trạng thái (a) với dữ liệu "khó"
  w.DB.raw.prepare("UPDATE room_rewards SET claimed=2 WHERE id='a-match'").run();
  w.DB.raw.prepare("INSERT INTO room_reward_quarantine(id,reason,payload) VALUES('a-match','receipt-mismatch',?)").run(JSON.stringify({...g,_sealed:true}));
  w.DB.raw.exec("INSERT INTO room_reward_conflicts(id,reason,grant,first_seen,last_seen) VALUES('a-match','room-reward-receipt-mismatch','{}',1,1)");
  const run=async text=>{
    const statements=text.split(/;\n/).filter(s=>s.trim());const out=[];
    w.DB.raw.exec('BEGIN');
    try{for(const s of statements)out.push(/^\s*SELECT/i.test(s)?{results:w.DB.raw.prepare(s).all().map(r=>({...r}))}:{results:[],meta:{changes:Number(w.DB.raw.prepare(s).run().changes)}});w.DB.raw.exec('COMMIT');}catch(e){w.DB.raw.exec('ROLLBACK');throw e;}
    return out;
  };
  const db=wranglerDb(run);
  assert.equal((await db.prepare('SELECT length(CAST(? AS BLOB)) AS n').bind('a\u0000b\'c').first()).n,5,'raw NUL and quote survive inlining');
  const report=await dryRun(db);
  assert.deepEqual(report.entries.map(e=>[e.id,e.class]),[['a-match','a-unpin']]);
  const lines=[];assert.equal((await applyUnpin(db,'a-match',{audit:auditTo(lines)})).applied,true);
  assert.deepEqual(w.row('a-match').claimed,0);assert.deepEqual(w.pins(),[]);assert.equal(w.ledger('a-match').resolved,1);
});
console.log(`room-reward-reconcile: ${passed} passed, ${failed} failed`);
if(failed)process.exit(1);
