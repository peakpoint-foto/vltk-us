// T09 Mức 2: tools/ops/room-reward-reconcile.mjs — dry-run mặc định, gỡ ghim tự guard từng lệnh (mọi tiền tố an toàn), audit từ
// meta.changes, không bao giờ đụng claimed=1, kiểm vị trí, ca B7 không tự gỡ. D1 được tiêm (SQLite offline); CLI được kiểm bằng một
// `wrangler` giả mô phỏng đúng hành vi wrangler@4.162.0: `--remote --file` chỉ trả thống kê (không có hàng), `--command` trả hàng + meta.changes.
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {flushRoomRewards,roomRewardSchema,grantHash,roomRewardPayload,claimRoomRewards} from '../src/room-rewards.js';
import {envNT} from '../src/nguyentu.js';
import {readFileSync,existsSync} from 'node:fs';
import {localStateTag,localStatePath} from '../../tools/ops/room-reward-reconcile.mjs';
import {dryRun,dryRunId,applyUnpin as applyUnpinStrict,resolveStatement,unpinStatements,inspect,main as mainReal,wranglerDb,wranglerRunner,inlineSql,parseArgs,collectIds,evidenceLines,d1Identity,lockTarget,freezeConfig,exitCodeFor} from '../../tools/ops/room-reward-reconcile.mjs';
// Đích D1 của test: --apply bắt buộc --target <remote|local>:<uuid> khớp CẢ chế độ lẫn database_id DUY NHẤT của --db trong --config (đọc bằng deps.readConfig). Wrapper `mainRaw`
// thêm --config/--db/--target (chế độ lấy từ --local/--remote; D1 tiêm không nêu chế độ thì thêm --remote) và readConfig mặc định khi test không tự nêu (deps.noDbId bỏ qua việc thêm --target).
const DBID='11111111-2222-3333-4444-555555555555';
const cfgFor=(name,id=DBID)=>`[[d1_databases]]\nbinding = "DB"\ndatabase_name = "${name}"\ndatabase_id = "${id}"\n`;
const mainRaw=async(argv,deps={})=>{
  const a=[...argv],val=f=>a.includes(f)?a[a.indexOf(f)+1]:null;
  if(a.includes('--apply')&&deps.db&&!a.includes('--config'))a.push('--config','c.toml');
  if(a.includes('--apply')&&deps.db&&!a.includes('--db'))a.push('--db','d1');
  if(a.includes('--apply')&&deps.db&&!a.includes('--local')&&!a.includes('--remote'))a.push('--remote');
  if(a.includes('--apply')&&!deps.noDbId&&!a.includes('--target'))a.push('--target',(a.includes('--local')?'local':'remote')+':'+DBID+(a.includes('--local')&&val('--config')?'@'+await localStateTag(val('--config')):''));
  const d={...deps};if(a.includes('--config')&&!d.readConfig)d.readConfig=()=>cfgFor(val('--db')||'d1');
  return mainReal(a,d);
};
// Mọi test cũ chạy với xác nhận outbox (--confirm-outbox-checked + --grant-hash/--receipt-hash/--quarantine-hash lấy từ dry-run --id ngay trước khi
// apply); các test của cờ này gọi bản `Raw` hoặc truyền các cờ tường minh (hoặc `deps.noHashes` để bỏ receipt/quarantine hash).
const hashesOf=async(db,id)=>{const e=(await dryRunId(db,id)).entries[0];return {grantHash:e.grantHash,receiptHash:e.receiptHash??'none',quarantineHash:e.quarantineHash??'none'};};
// `applyUnpinRaw`: giữ nguyên tham số của test, chỉ điền receipt/quarantine hash từ dry-run ngay trước khi gọi khi test không truyền (test của hai cờ này
// truyền `expectedReceiptHash`/`expectedQuarantineHash` tường minh, kể cả null, hoặc gọi `applyUnpinStrict`).
const applyUnpinRaw=async(db,id,o)=>{
  o={confirmClaimCasDeployed:true,...o};   // điều kiện tiên quyết claim CAS: mặc định đã xác nhận; test của cờ này gọi applyUnpinStrict hoặc truyền false tường minh
  if(!o.expectedGrantHash||o.expectedReceiptHash!==undefined||o.expectedQuarantineHash!==undefined)return applyUnpinStrict(db,id,o);
  const h=await hashesOf(db,id);
  return applyUnpinStrict(db,id,{expectedReceiptHash:h.receiptHash,expectedQuarantineHash:h.quarantineHash,...o});
};
const applyUnpin=async(db,id,o)=>{const h=await hashesOf(db,id);return applyUnpinRaw(db,id,{confirmOutboxChecked:true,expectedGrantHash:h.grantHash,...o});};
const main=async(argv,deps)=>{
  if(!argv.includes('--apply')||deps?.noConfirm)return mainRaw(argv,deps);
  const id=argv[argv.indexOf('--id')+1],src=deps?.db||deps?.hashDb,h=id&&src?await hashesOf(src,id):null;
  return mainRaw([...argv,'--confirm-outbox-checked',...(deps?.noClaimCas?[]:['--confirm-claim-cas-deployed']),...(h?['--grant-hash',h.grantHash,...(deps?.noHashes?[]:['--receipt-hash',h.receiptHash,'--quarantine-hash',h.quarantineHash])]:[])],deps);
};
const SCHEMA=fileURLToPath(new URL('../schema.sql',import.meta.url));
const OK='{"kind":"qcKq","tin":[]}',BAD='{"kind":"qcKq","tin":[],"x":1}',PRODUCER='combat:'+'a'.repeat(64);
const HOOKS=[];
function world(){
  const DB=makeStrictDB(SCHEMA);
  DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'ledger','fixture','fixture'); INSERT INTO characters(user_id,slot,data) VALUES(1,0,'{\"name\":\"hero\",\"lvl\":30,\"exp\":0}')");
  const cid=DB.raw.prepare('SELECT id FROM characters').get().id;
  const grant=(id,kn=7,over={})=>({id,account:'ledger',kind:'qcKq',zone:319,kn,tin:[],slot:0,uid:1,characterId:cid,metadata:{},...over});
  const receipt=(id,{exp=7,payload=OK,claimed=0}={})=>DB.raw.prepare('INSERT INTO room_rewards(id,user_id,slot,character_id,zone,exp,payload,claimed) VALUES(?,?,?,?,?,?,?,?)').run(id,1,0,cid,319,exp,payload,claimed);
  const outbox=(...grants)=>({env:{DB},qcReceiptState:{producer:PRODUCER,sequence:9},qcCho:new Map([['ledger',{kn:7,tin:[],_grants:grants}]])});
  const dump=()=>JSON.stringify(['room_rewards','room_reward_quarantine','room_reward_conflicts','room_reward_positions'].map(t=>DB.raw.prepare(`SELECT * FROM ${t} ORDER BY 1,2`).all()));
  const row=id=>({...DB.raw.prepare('SELECT claimed,payload FROM room_rewards WHERE id=?').get(id)});
  const pins=()=>DB.raw.prepare('SELECT id,reason FROM room_reward_quarantine ORDER BY id').all().map(r=>[r.id,r.reason]);
  const ledger=id=>DB.raw.prepare('SELECT * FROM room_reward_conflicts WHERE id=? ORDER BY first_seen,grant_hash').all(id).map(r=>({...r}));
  const fix=(id,payload=OK)=>DB.raw.prepare('UPDATE room_rewards SET payload=? WHERE id=?').run(payload,id);
  // Chạy hook TRƯỚC mỗi lệnh ghi (theo đầu câu SQL) để mô phỏng thay đổi chen giữa hai lệnh. Mọi hook được ghi vào HOOKS và `test()` đòi MỖI hook đã chạy
  // ít nhất một lần: hook không bao giờ chạy nghĩa là kịch bản chen ngang không xảy ra (ví dụ CLI bị chặn sớm vì thiếu cờ) và các assert phía sau vô nghĩa.
  const before=(pattern,hook)=>{const rec={pattern,n:0};HOOKS.push(rec);const prepare=DB.prepare;DB.prepare=sql=>{const s=prepare(sql);const wrap=st=>({...st,bind:(...a)=>wrap(st.bind(...a)),run:async()=>{if(pattern.test(sql)){rec.n++;await hook(sql);}return st.run();}});return wrap(s);};return()=>{DB.prepare=prepare;};};
  const after=(pattern,hook)=>{const rec={pattern,n:0};HOOKS.push(rec);const prepare=DB.prepare;DB.prepare=sql=>{const s=prepare(sql);const wrap=st=>({...st,bind:(...a)=>wrap(st.bind(...a)),run:async()=>{const r=await st.run();if(pattern.test(sql)){rec.n++;await hook(sql);}return r;}});return wrap(s);};return()=>{DB.prepare=prepare;};};
  // Như `before` nhưng hook chạy trước mỗi lần ĐỌC (`first`/`all`) khớp câu SQL (snapshot cuối là một câu SELECT đọc).
  const beforeRead=(pattern,hook)=>{const rec={pattern,n:0};HOOKS.push(rec);const prepare=DB.prepare;DB.prepare=sql=>{const s=prepare(sql);const wrap=st=>({...st,bind:(...a)=>wrap(st.bind(...a)),first:async(...a)=>{if(pattern.test(sql)){rec.n++;await hook(sql);}return st.first(...a);},all:async(...a)=>{if(pattern.test(sql)){rec.n++;await hook(sql);}return st.all(...a);}});return wrap(s);};return()=>{DB.prepare=prepare;};};
  return {DB,cid,grant,receipt,outbox,dump,row,pins,ledger,fix,before,after,beforeRead};
}
// Dựng trạng thái thật do publisher mới để lại: receipt lệch -> ghim (claimed=2 + quarantine) + sổ conflict.
async function pinned(w,id,payload=BAD,grantOver={},position=null){
  await roomRewardSchema(w.DB);w.receipt(id,{payload});
  if(position)w.DB.raw.prepare('INSERT INTO room_reward_positions(receipt_id,producer,sequence,published_at) VALUES(?,?,?,1)').run(id,position.producer,position.sequence);
  const ph=w.outbox(w.grant(id,7,grantOver));const error=await flushRoomRewards(ph).then(()=>null,e=>e);assert.ok(error,'publisher reports the conflict');
  assert.equal(w.row(id).claimed,2);return ph;
}
let passed=0,failed=0;
async function test(name,fn){HOOKS.length=0;try{await fn();const dead=HOOKS.filter(h=>h.n===0).map(h=>String(h.pattern));if(dead.length)throw new Error('hook(s) never fired (scenario did not happen): '+dead.join(' , '));passed++;console.log('PASS',name);}catch(e){failed++;console.error('FAIL',name,e.stack||e.message);}}
const auditTo=lines=>line=>lines.push(structuredClone(line));
const matchingPinned=async(w,id='a-match',...rest)=>{const ph=await pinned(w,id,...rest);w.fix(id);return ph;};   // receipt sau đó được sửa cho khớp grant đã ghim

await test('dry-run classifies (a) unpin / (b) verify-manual / (c) claimed and writes nothing; evidence file for manual cases',async()=>{
  const w=world();await matchingPinned(w,'a-match');await pinned(w,'b-differs');
  w.receipt('c-claimed',{payload:BAD,claimed:1});await flushRoomRewards(w.outbox(w.grant('c-claimed'))).catch(()=>{});
  const before=w.dump();
  const report=await dryRun(w.DB);
  assert.equal(w.dump(),before,'dry-run writes nothing');
  assert.deepEqual(report.entries.map(e=>[e.id,e.class,e.action]),[['a-match','a-unpin','unpin'],['b-differs','b-verify-manual','verify-manual'],['c-claimed','c-claimed','claimed-report-only']]);
  const b=report.entries[1];assert.equal(b.grant.id,'b-differs');assert.deepEqual(b.evidence.diff.map(d=>d.field),['payload'],'the differing field is shown: receipt now vs grant');
  assert.equal(b.evidence.diff[0].receipt,BAD);assert.equal(b.evidence.diff[0].grant,OK);
  const out=[],files=[];assert.equal(await main([],{db:w.DB,log:s=>out.push(s)}),0);assert.equal(JSON.parse(out[0]).mode,'dry-run');
  assert.equal(await main(['--evidence','ev.jsonl'],{db:w.DB,log:s=>out.push(s),writeEvidence:t=>files.push(t)}),0);
  const lines=files[0].trim().split('\n').map(l=>JSON.parse(l));assert.deepEqual(lines.map(l=>[l.id,l.class]),[['b-differs','b-verify-manual']]);assert.equal(lines[0].receiptNow.payload,BAD);assert.equal(lines[0].grantStored.id,'b-differs');
  assert.equal(w.dump(),before);
});
await test('apply (a): sequential self-guarded statements; audit result comes from meta.changes; the publisher then ACKs the grant',async()=>{
  const w=world(),ph=await matchingPinned(w);
  const order=[];const undo=w.after(/./,sql=>order.push(sql.split(' ').slice(0,3).join(' ')));
  const lines=[];const result=await applyUnpin(w.DB,'a-match',{audit:auditTo(lines),now:()=>'T'});undo();
  assert.deepEqual(result,{id:'a-match',applied:true,status:'applied',changes:{receipt:1,quarantine:1,ledger:1}});
  assert.deepEqual(order.slice(-3),['UPDATE room_rewards SET','DELETE FROM room_reward_quarantine','UPDATE room_reward_conflicts SET']);
  assert.deepEqual(w.row('a-match'),{claimed:0,payload:OK});assert.deepEqual(w.pins(),[]);assert.equal(w.ledger('a-match')[0].resolved,1);
  assert.deepEqual(lines.map(l=>[l.id,l.action,l.status]),[['a-match','unpin','intent'],['a-match','unpin','applied']]);
  assert.equal(lines[0].before.quarantine.reason,'receipt-mismatch');assert.deepEqual(lines[1].changes,{receipt:1,quarantine:1,ledger:1});
  await flushRoomRewards(ph);assert.deepEqual([...ph.qcCho.get('ledger')._grants],[],'the receipt matches the grant and is unclaimed: the next flush ACKs it');
});
await test('guards: receipt, quarantine or position changed — or the quarantine gone — between read and write is a no-op (noop-guard)',async()=>{
  const cases=[
    ['receipt payload changed',w=>w.DB.raw.prepare("UPDATE room_rewards SET payload=? WHERE id='a-match'").run('{"kind":"qcKq","tin":[],"changed":1}'),2],
    ['quarantine payload changed',w=>w.DB.raw.prepare("UPDATE room_reward_quarantine SET payload=payload||' ' WHERE id='a-match'").run(),2],
    ['quarantine disappeared',w=>w.DB.raw.prepare("DELETE FROM room_reward_quarantine WHERE id='a-match'").run(),2]
  ];
  for(const [label,mutate,claimed] of cases){
    const w=world();await matchingPinned(w);const undo=w.before(/^UPDATE room_rewards/,()=>mutate(w));
    const lines=[];const result=await applyUnpin(w.DB,'a-match',{audit:auditTo(lines)});undo();
    assert.equal(result.status,'noop-guard',label);assert.equal(result.applied,false);assert.deepEqual(result.changes,{receipt:0,quarantine:null,ledger:null},label);
    assert.equal(w.row('a-match').claimed,claimed,label+': claimed=2 is NOT moved to 0 when the quarantine evidence is gone');assert.equal(w.ledger('a-match')[0].resolved,0,label);
    assert.equal(lines.at(-1).status,'noop-guard');
  }
});
await test('every prefix of the statement chain is safe; a stopped chain reports partial with a cleanup and resumes',async()=>{
  const w=world(),ph=await matchingPinned(w);
  const lines=[];const undo=w.before(/^DELETE FROM room_reward_quarantine/,()=>{throw Object.assign(new Error('D1 rejected the statement'),{definite:true});});
  await assert.rejects(()=>applyUnpin(w.DB,'a-match',{audit:auditTo(lines)}),e=>e.auditStatus==='partial'&&/dry-run --id a-match/.test(e.cleanup)&&!/claim vẫn bị chặn|chạy lại --apply/.test(e.cleanup));undo();
  // Tiền tố sau S1: claimed=0 còn quarantine -> không trả được (quarantine chặn claim), publisher không ACK và không đổi hàng.
  assert.deepEqual(w.row('a-match'),{claimed:0,payload:OK});assert.deepEqual(w.pins(),[['a-match','receipt-mismatch']]);
  assert.equal(lines.at(-1).status,'partial');assert.deepEqual(lines.at(-1).changes,{receipt:1,quarantine:null,ledger:null});
  const error=await flushRoomRewards(ph).then(()=>null,e=>e);
  assert.match(error.message,/room-reward-receipt-quarantine-conflict/,'not acknowledged while the quarantine stands');assert.deepEqual(ph.qcCho.get('ledger')._grants.map(g=>g.id),['a-match']);
  assert.deepEqual(w.row('a-match'),{claimed:0,payload:OK});assert.deepEqual(w.pins(),[['a-match','receipt-mismatch']],'the publisher neither pays, ACKs nor removes anything: the quarantine keeps blocking the claim');
  assert.equal((await dryRun(w.DB)).entries[0].class,'a-unpin-resume');
  const lines2=[];const result=await applyUnpin(w.DB,'a-match',{audit:auditTo(lines2)});
  assert.equal(result.status,'applied');assert.deepEqual(result.changes,{receipt:null,quarantine:1,ledger:1});assert.deepEqual(w.pins(),[]);assert.equal(lines2[0].action,'unpin-resume');
  // Sổ lỗi sau khi quarantine đã gỡ: đích đã đạt, chỉ sổ chưa resolved; báo rõ cách dọn.
  const v=world();await matchingPinned(v);const undo2=v.before(/^UPDATE room_reward_conflicts/,()=>{throw Object.assign(new Error('ledger down'),{definite:true});});
  await assert.rejects(()=>applyUnpin(v.DB,'a-match',{audit:auditTo([])}),e=>e.auditStatus==='applied-ledger-pending'&&/dry-run --id a-match/.test(e.cleanup)&&/KHÔNG có lệnh SQL thủ công bỏ guard/.test(e.cleanup)&&!/UPDATE room_reward_conflicts/.test(e.cleanup));undo2();
  assert.deepEqual(v.row('a-match'),{claimed:0,payload:OK});assert.deepEqual(v.pins(),[]);
  // Chạy lại cùng lệnh apply hoàn tất S3 (lớp ledger-resume: quarantine đã gỡ, sổ còn một phiên bản chưa resolved) với đủ guard.
  assert.equal((await dryRunId(v.DB,'a-match')).entries[0].class,'ledger-resume');
  const rerun=await applyUnpin(v.DB,'a-match',{audit:auditTo([])});assert.equal(rerun.status,'applied');assert.deepEqual(rerun.changes,{receipt:null,quarantine:null,ledger:1});assert.equal(v.ledger('a-match')[0].resolved,1);
});
await test('a claim slipping in right after the unpin does not make the audit lie',async()=>{
  const w=world();await matchingPinned(w);
  // Claim chen ngay sau khi quarantine bị gỡ: receipt thành claimed=1 (payload gắn chú thích) trước khi lệnh sổ chạy.
  const undo=w.after(/^DELETE FROM room_reward_quarantine/,()=>w.DB.raw.prepare("UPDATE room_rewards SET claimed=1,payload=json_set(payload,'$.baseExp',7,'$.awardedExp',7,'$.policyVersion',1) WHERE id='a-match'").run());
  const lines=[];const result=await applyUnpin(w.DB,'a-match',{audit:auditTo(lines)});undo();
  assert.equal(result.status,'applied');assert.deepEqual(result.changes,{receipt:1,quarantine:1,ledger:1});assert.equal(lines.at(-1).status,'applied');
  assert.equal(w.row('a-match').claimed,1,'the claim keeps its result');assert.equal(w.ledger('a-match')[0].resolved,1);
});
await test('never touches claimed=1: refused, and the guards make a forced S1/S2 a no-op',async()=>{
  const w=world();w.receipt('c-claimed',{payload:BAD,claimed:1});await flushRoomRewards(w.outbox(w.grant('c-claimed'))).catch(()=>{});
  const before=w.dump();
  await assert.rejects(()=>applyUnpin(w.DB,'c-claimed',{audit:auditTo([])}),/refuse: c-claimed thuộc loại c-claimed/);assert.equal(w.dump(),before);
  const v=world();await matchingPinned(v);const {plan}=await inspect(v.DB,'a-match',(await collectIds(v.DB)).conflicts.get('a-match'));
  v.DB.raw.prepare("UPDATE room_rewards SET claimed=1 WHERE id='a-match'").run();const claimedDump=v.dump();
  const set=unpinStatements(v.DB,'a-match',plan.state,{position:plan.position,hash:plan.hash,ledger:true});
  assert.equal((await set.unpin.run()).meta.changes,0);assert.equal((await set.remove.run()).meta.changes,0);
  assert.equal(v.dump(),claimedDump,'a paid receipt is neither unpinned nor altered');
});
await test('positions: a payload fix is not enough when the position row contradicts the grant; matching or absent position unpins; a position changed before the write blocks it',async()=>{
  const g={producer:PRODUCER,sequence:3};
  const w=world();await matchingPinned(w,'p-bad',BAD,g,{producer:PRODUCER,sequence:4});
  const entry=(await dryRun(w.DB)).entries[0];
  assert.equal(entry.class,'position-mismatch');assert.equal(entry.action,'report-only');assert.deepEqual(entry.position,{grant:{producer:PRODUCER,sequence:3},row:{producer:PRODUCER,sequence:4}});
  const before=w.dump();await assert.rejects(()=>applyUnpin(w.DB,'p-bad',{audit:auditTo([])}),/position-mismatch/);assert.equal(w.dump(),before);
  assert.equal(evidenceLines({entries:[entry]}).length,1,'position-mismatch is exported as evidence for manual review');
  const ok=world();await matchingPinned(ok,'p-ok',BAD,g,{producer:PRODUCER,sequence:3});
  assert.equal((await applyUnpin(ok.DB,'p-ok',{audit:auditTo([])})).status,'applied');
  const absent=world();await matchingPinned(absent,'p-absent',BAD,g);   // receipt cũ chưa có hàng position: không mâu thuẫn
  assert.equal((await applyUnpin(absent.DB,'p-absent',{audit:auditTo([])})).status,'applied');
  const racy=world();await matchingPinned(racy,'p-race',BAD,g,{producer:PRODUCER,sequence:3});
  const undo=racy.before(/^UPDATE room_rewards/,()=>racy.DB.raw.prepare("UPDATE room_reward_positions SET sequence=9 WHERE receipt_id='p-race'").run());
  const res=await applyUnpin(racy.DB,'p-race',{audit:auditTo([])});undo();
  assert.equal(res.status,'noop-guard');assert.equal(racy.row('p-race').claimed,2);assert.equal(racy.pins().length,1);
});
await test('case B7 (the REAL one): good receipt A, the outbox was overwritten with B under the same id -> the tool never unpins and reports the case with evidence',async()=>{
  const w=world();await roomRewardSchema(w.DB);
  const A=w.grant('b7-id',7,{metadata:{dem:1}}),B=w.grant('b7-id',7,{metadata:{dem:2}});
  const first=w.outbox(A);await flushRoomRewards(first);assert.deepEqual(first.qcCho.get('ledger')._grants,[],'A published and acknowledged: the receipt is A');
  const receiptA=w.row('b7-id').payload;
  const second=w.outbox(B);assert.ok(await flushRoomRewards(second).then(()=>null,e=>e),'B (same id, other payload) conflicts');
  assert.equal(w.row('b7-id').claimed,2,'the publisher pinned the unclaimed receipt');
  const before=w.dump();const report=await dryRun(w.DB);assert.equal(w.dump(),before);
  const [entry]=report.entries;
  assert.equal(entry.class,'b-verify-manual');assert.equal(entry.action,'verify-manual');assert.equal(entry.matches,false);
  assert.equal(entry.receipt.payload,receiptA,'the receipt A is shown');assert.equal(entry.grant.metadata.dem,2,'the stored grant is B');
  assert.deepEqual(entry.evidence.diff.map(d=>d.field),['payload']);assert.match(entry.note,/B7/);assert.equal(entry.versions[0].hash,await grantHash(B));
  await assert.rejects(()=>applyUnpin(w.DB,'b7-id',{audit:auditTo([])}),/refuse: b7-id thuộc loại b-verify-manual/);assert.equal(w.dump(),before);
  assert.equal(await main(['--apply','--id','b7-id','--audit','x'],{db:w.DB,err(){},log(){},append(){}}),2);assert.equal(w.dump(),before);
});
await test('refusals: --apply needs --audit and --id; the D1 target is never defaulted; refusal writes nothing',async()=>{
  const w=world();await matchingPinned(w);const before=w.dump(),errs=[];
  const run=(argv,deps={})=>main(argv,{err:s=>errs.push(s),log(){},...deps});
  assert.equal(await run(['--apply','--id','a-match'],{db:w.DB}),2);assert.match(errs.at(-1),/--audit/);
  assert.equal(await run(['--apply','--audit','x.jsonl'],{db:w.DB}),2);assert.match(errs.at(-1),/--id/);
  assert.equal(await run([]),2);assert.match(errs.at(-1),/--config/);
  assert.equal(await run(['--config','c.toml','--db','d']),2,'neither --remote nor --local');
  assert.equal(await run(['--config','c.toml','--db','d','--remote','--local']),2,'both');
  assert.equal(await run(['--bogus']),2);assert.equal(await run(['--apply','--id']),2);assert.equal(await run(['--apply','--id','a','--audit','x','--evidence','e'],{db:w.DB}),2);
  assert.equal(w.dump(),before);
  const lines=[];assert.equal(await run(['--apply','--id','nope','--audit','x.jsonl'],{db:w.DB,append:l=>lines.push(l)}),2);assert.deepEqual(lines,[]);assert.equal(w.dump(),before);
  assert.deepEqual(parseArgs(['--remote','--db','d','--config','c']),{remote:true,db:'d',config:'c'});
  assert.equal(await run(['--apply','--id','a-match','--audit','x.jsonl'],{db:w.DB,append:l=>lines.push(l)}),0);
  assert.deepEqual(lines.map(l=>l.status),['intent','applied']);assert.equal(w.row('a-match').claimed,0);
});
await test('an audit failure before the write blocks the write',async()=>{
  const w=world();await matchingPinned(w);const before=w.dump();
  await assert.rejects(()=>applyUnpin(w.DB,'a-match',{audit(){throw new Error('disk full');}}),/disk full/);assert.equal(w.dump(),before);
});
// ---- CLI qua một `wrangler` giả: mô phỏng hành vi wrangler@4.162.0 (đã đối chiếu cli.js) ----
// remote --file  -> đường import: chỉ thống kê "Total queries executed", không có hàng SELECT
// --command      -> POST /query: mảng {results,success,meta}; remote có meta.changes, local chỉ có meta.duration
function fakeWrangler(w,calls){
  return (cmd,args)=>{
    const a=args.map(x=>x.replace(/^"|"$/g,'')),flag=name=>a.includes(name),value=name=>a[a.indexOf(name)+1];
    calls.push({args:a});
    const remote=flag('--remote'),file=flag('--file'),command=flag('--command');
    if(remote&&file)return {status:0,stdout:'⛅️ wrangler\n[\n'+JSON.stringify({results:[{'Total queries executed':1,'Rows read':0,'Rows written':0}],success:true,meta:{duration:1}})+'\n]',stderr:''};
    assert.ok(command,'wrangler call must carry --command or --file');
    const out=[];
    for(const sql of value('--command').split(/;(?=SELECT changes\(\))/)){
      if(/^\s*SELECT/i.test(sql))out.push({results:w.DB.raw.prepare(sql).all().map(r=>({...r})),success:true,meta:{duration:1}});
      else{const r=w.DB.raw.prepare(sql).run();out.push({results:[],success:true,meta:remote?{duration:1,changes:Number(r.changes)}:{duration:1}});}
    }
    return {status:0,stdout:'⛅️ wrangler\n'+JSON.stringify(out,null,2),stderr:''};
  };
}
await test('CLI via a faithful fake wrangler: remote reads use --command (never --file, which returns no rows); apply works with meta.changes',async()=>{
  const w=world();await matchingPinned(w);const calls=[];
  const run=(argv,extra={})=>main(argv,{err(){},log(){},spawn:fakeWrangler(w,calls),platform:'linux',hashDb:w.DB,...extra});
  const out=[];assert.equal(await main(['--config','c.toml','--db','d1','--remote'],{log:s=>out.push(s),err(){},spawn:fakeWrangler(w,calls),platform:'linux'}),0);
  const report=JSON.parse(out[0]);assert.deepEqual(report.entries.map(e=>[e.id,e.class]),[['a-match','a-unpin']],'rows came back through --command');
  const lines=[];assert.equal(await run(['--config','c.toml','--db','d1','--remote','--apply','--id','a-match','--audit','x'],{append:l=>lines.push(l)}),0);
  assert.deepEqual(lines.map(l=>l.status),['intent','applied']);assert.deepEqual(lines[1].changes,{receipt:1,quarantine:1,ledger:1});
  assert.equal(w.row('a-match').claimed,0);assert.deepEqual(w.pins(),[]);
  assert.ok(calls.length>0&&calls.every(c=>!c.args.includes('--file')&&c.args.includes('--command')&&c.args.includes('--remote')&&c.args.includes('--config')&&c.args.includes('d1')),'every call: --command, explicit --remote/--config/db, never --file');
  assert.ok(calls.every(c=>c.args.filter(x=>x.startsWith('--command')).length===1&&!/;\s*(UPDATE|DELETE|INSERT)/i.test(c.args[c.args.indexOf('--command')+1])),'one statement per remote write call: no multi-statement command');
  // Hồi quy: nếu mã đọc bằng `--remote --file`, wrangler thật chỉ trả thống kê import và fake này cũng vậy: dry-run ở trên sẽ không thấy hàng nào.
  // Local: wrangler không trả meta.changes -> công cụ dùng SELECT changes() cùng lệnh.
  const l=world();await matchingPinned(l);const calls2=[],lines2=[];
  assert.equal(await main(['--config','c.toml','--db','d1','--local','--apply','--id','a-match','--audit','x'],{err(){},log(){},append:x=>lines2.push(x),spawn:fakeWrangler(l,calls2),platform:'linux',hashDb:l.DB}),0);
  assert.deepEqual(lines2[1].changes,{receipt:1,quarantine:1,ledger:1});assert.ok(calls2.every(c=>c.args.includes('--local')&&!c.args.includes('--remote')));
});
await test('CLI: a runner that returns no meta.changes is reported as unknown-result (never guessed); dangerous SQL / over-long commands are refused on Windows',async()=>{
  const w=world();await matchingPinned(w);const before=w.dump(),errs=[],lines=[];
  const spawn=(cmd,args)=>{const r=fakeWrangler(w,[])(cmd,args),json=JSON.parse(r.stdout.slice(r.stdout.indexOf('[')));for(const x of json)if(x.meta)delete x.meta.changes;return {...r,stdout:'wrangler\n'+JSON.stringify(json)};};
  assert.equal(await main(['--config','c.toml','--db','d','--remote','--apply','--id','a-match','--audit','x'],{err:s=>errs.push(s),log(){},append:l=>lines.push(l),spawn,platform:'linux',hashDb:w.DB}),2);
  assert.equal(lines.at(-1).status,'unknown-result');assert.match(errs.join('\n'),/meta\.changes/);
  assert.equal(w.row('a-match').claimed,0,'S1 ran, its result is unknown: the chain stopped there (safe prefix)');void before;
  const calls3=[];
  assert.throws(()=>wranglerRunner({config:'c',db:'d"&calc',mode:'remote',platform:'win32',spawn(){throw new Error('must not run');}}),/--db/);void calls3;
  const big=world();await matchingPinned(big,'big',BAD,{tin:['y'.repeat(3000)]});big.fix('big',JSON.stringify({kind:'qcKq',tin:['y'.repeat(3000)]}));
  const db=wranglerDb(async text=>{const r=fakeWrangler(big,[])('npx',['--remote','--command',text]);return JSON.parse(r.stdout.slice(r.stdout.indexOf('[')));},{maxSqlLength:7000});
  const lines2=[];await assert.rejects(()=>applyUnpin(db,'big',{audit:auditTo(lines2)}),/dòng lệnh/);assert.deepEqual(lines2,[],'refused before the intent line and before any write');
  assert.equal(big.row('big').claimed,2);
});
await test('shell safety: no spawn ever uses a shell; Windows runs node + wrangler.js with an argument array; dynamic arguments with shell characters are refused',async()=>{
  const w=world();await matchingPinned(w);const seen=[];
  const spawn=(cmd,args,opts)=>{seen.push({cmd,args,opts});return fakeWrangler(w,[])(cmd,args);};
  for(const platform of ['win32','linux']){
    seen.length=0;const out=[];
    assert.equal(await main(['--config','C:/ALL JX/(x86)/wrangler.toml','--db','vltk-web-staging','--remote'],{log:s=>out.push(s),err(){},spawn,platform,runner:o=>wranglerRunner({...o,wranglerCli:'C:/cache/wrangler/bin/wrangler.js'})}),0);
    assert.ok(seen.length>0&&seen.every(s=>s.opts.shell===false),platform+': shell is never used');
    if(platform==='win32'){assert.ok(seen.every(s=>s.cmd===process.execPath&&s.args[0]==='C:/cache/wrangler/bin/wrangler.js'),'node + wrangler.js, no npx.cmd');}
    else assert.ok(seen.every(s=>s.cmd==='npx'&&s.args[0]==='--yes'));
    assert.ok(seen.every(s=>s.args.includes('--remote')&&s.args.includes('--config')&&s.args.includes('vltk-web-staging')));
  }
  for(const [flag,value] of [['--db','x&calc'],['--db','a|b'],['--config','a%PATH%b'],['--config','a"b'],['--db','a;b'],['--db','$(x)'],['--db','--help'],['--db','a\nb'],['--db','a`b'],['--audit','x&y'],['--evidence','e>f'],['--config','a^b'],['--db','a!b']]){
    const argv=['--config','c.toml','--db','d','--remote'];argv.splice(argv.indexOf(flag)>=0?argv.indexOf(flag):argv.length,argv.indexOf(flag)>=0?2:0,flag,value);
    const errs=[];assert.equal(await main(flag==='--audit'?[...argv,'--apply','--id','x']:flag==='--evidence'?argv:argv,{log(){},err:s=>errs.push(s),spawn(){throw new Error('must not spawn');}}),2,flag+' '+JSON.stringify(value));
    assert.match(errs.join(''),/không được phép|thiếu giá trị/,flag);
  }
});
await test('(C) several unresolved grant versions for one id -> b-verify-manual, apply refused; a version appearing after inspect blocks the write',async()=>{
  const w=world();await matchingPinned(w);
  const g2=w.grant('a-match',8);w.DB.raw.prepare("INSERT INTO room_reward_conflicts(id,grant_hash,reason,grant,first_seen,last_seen,resolved) VALUES('a-match',?,'room-reward-receipt-mismatch',?,1,1,0)").run(await grantHash(g2),JSON.stringify(g2));
  const entry=(await dryRun(w.DB)).entries[0];assert.equal(entry.class,'b-verify-manual');assert.equal(entry.action,'verify-manual');assert.equal(entry.versions.length,2);assert.match(entry.note,/phiên bản grant khác/);
  const before=w.dump();await assert.rejects(()=>applyUnpin(w.DB,'a-match',{audit:auditTo([])}),/b-verify-manual/);assert.equal(w.dump(),before);
  // Phiên bản mới xuất hiện SAU inspect: chính câu lệnh ghi chặn.
  const v=world();await matchingPinned(v);
  const undo=v.before(/^UPDATE room_rewards/,()=>v.DB.raw.prepare("INSERT INTO room_reward_conflicts(id,grant_hash,reason,grant,first_seen,last_seen,resolved) VALUES('a-match','late-hash','x','{}',1,1,0)").run());
  const res=await applyUnpin(v.DB,'a-match',{audit:auditTo([])});undo();
  assert.equal(res.status,'noop-guard');assert.equal(v.row('a-match').claimed,2);assert.equal(v.pins().length,1);
  // Hàng sổ cùng id nhưng đã resolved không chặn.
  const r=world();await matchingPinned(r);r.DB.raw.prepare("INSERT INTO room_reward_conflicts(id,grant_hash,reason,grant,first_seen,last_seen,resolved) VALUES('a-match','old','x','{}',1,1,1)").run();
  assert.equal((await applyUnpin(r.DB,'a-match',{audit:auditTo([])})).status,'applied');
});
await test('(D) the ledger row is resolved only if it still matches what was read: a new conflict or a changed position after the quarantine is gone is partial, never applied',async()=>{
  const g={producer:PRODUCER,sequence:3};
  const a=world();await matchingPinned(a);
  const undoA=a.after(/^DELETE FROM room_reward_quarantine/,()=>a.DB.raw.prepare("UPDATE room_reward_conflicts SET last_seen=last_seen+5 WHERE id='a-match'").run());   // publisher báo conflict mới
  const lines=[];const resA=await applyUnpin(a.DB,'a-match',{audit:auditTo(lines)});undoA();
  assert.equal(resA.status,'partial');assert.equal(resA.applied,false);assert.deepEqual(resA.changes,{receipt:1,quarantine:1,ledger:0});assert.match(resA.cleanup,/dry-run --id a-match/);assert.doesNotMatch(resA.cleanup,/UPDATE room_reward_conflicts/,'no unguarded SQL is printed');
  assert.equal(a.ledger('a-match')[0].resolved,0);assert.equal(a.pins().length,0,'the unpin itself is done');assert.equal(lines.at(-1).status,'partial');
  const rerunA=await applyUnpin(a.DB,'a-match',{audit:auditTo([])});assert.equal(rerunA.status,'applied','the rerun re-reads the new last_seen and resolves under the same guards');assert.equal(a.ledger('a-match')[0].resolved,1);
  const b=world();await matchingPinned(b,'p-race',BAD,g,{producer:PRODUCER,sequence:3});
  const undoB=b.after(/^DELETE FROM room_reward_quarantine/,()=>b.DB.raw.prepare("UPDATE room_reward_positions SET sequence=9 WHERE receipt_id='p-race'").run());
  const resB=await applyUnpin(b.DB,'p-race',{audit:auditTo([])});undoB();
  assert.equal(resB.status,'partial');assert.deepEqual(resB.changes,{receipt:1,quarantine:1,ledger:0});assert.equal(b.ledger('p-race')[0].resolved,0);assert.doesNotMatch(resB.cleanup,/UPDATE room_reward_conflicts/);
  assert.equal((await dryRunId(b.DB,'p-race')).entries[0].class,'position-mismatch','a rerun refuses: the position contradicts the grant');await assert.rejects(()=>applyUnpin(b.DB,'p-race',{audit:auditTo([])}),/position-mismatch/);
});
await test('(E) an old-version claim slipping in between S1 and S2 pays the matching receipt; the tool then reports partial and the rerun cleans up (paid-cleanup) without paying twice',async()=>{
  const w=world();await matchingPinned(w);
  const undo=w.after(/^UPDATE room_rewards SET claimed=0/,()=>w.DB.raw.prepare("UPDATE room_rewards SET claimed=1 WHERE id='a-match'").run());   // claim cũ bỏ qua quarantine
  const lines=[];const first=await applyUnpin(w.DB,'a-match',{audit:auditTo(lines)});undo();
  assert.equal(first.status,'partial');assert.deepEqual(first.changes,{receipt:1,quarantine:0,ledger:null});assert.match(first.cleanup,/meta\.changes=0/);assert.match(first.cleanup,/KHÔNG chứng minh/);assert.match(first.cleanup,/dry-run --id a-match/);assert.doesNotMatch(first.cleanup,/claim vẫn bị chặn|quarantine còn,/,'S2=0 proves nothing about the state');
  assert.deepEqual(w.row('a-match'),{claimed:1,payload:OK});assert.equal(w.pins().length,1);
  const entry=(await dryRun(w.DB)).entries[0];assert.equal(entry.class,'paid-cleanup');assert.equal(entry.action,'unpin');
  const lines2=[];const second=await applyUnpin(w.DB,'a-match',{audit:auditTo(lines2)});
  assert.equal(second.status,'applied');assert.deepEqual(second.changes,{receipt:null,quarantine:1,ledger:1});
  assert.deepEqual(w.row('a-match'),{claimed:1,payload:OK},'the receipt is untouched: not paid a second time, not revoked');assert.deepEqual(w.pins(),[]);assert.equal(w.ledger('a-match')[0].resolved,1);
  assert.deepEqual(lines2.map(l=>[l.action,l.status]),[['paid-cleanup','intent'],['paid-cleanup','applied']]);
  // claimed=1 KHÁC grant đã ghim, hoặc không có quarantine khớp: vẫn chỉ báo cáo.
  const d=world();await pinned(d,'d-diff');d.DB.raw.prepare("UPDATE room_rewards SET claimed=1 WHERE id='d-diff'").run();
  assert.equal((await dryRun(d.DB)).entries[0].class,'c-claimed');await assert.rejects(()=>applyUnpin(d.DB,'d-diff',{audit:auditTo([])}),/c-claimed/);assert.equal(d.pins().length,1);
});
await test('(S3) the receipt is re-read after the quarantine is gone: a receipt changed while still claimed=0 (payload or EXP) is NEVER resolved nor reported applied',async()=>{
  // Đổi giữa S2 và lần đọc lại receipt của S3.
  for(const [label,sql] of [['payload',"UPDATE room_rewards SET payload='{\"kind\":\"qcKq\",\"tin\":[],\"z\":9}' WHERE id='a-match'"],['exp',"UPDATE room_rewards SET exp=99 WHERE id='a-match'"]]){
    const w=world();await matchingPinned(w);
    const undo=w.after(/^DELETE FROM room_reward_quarantine/,()=>w.DB.raw.prepare(sql).run());
    const lines=[];const res=await applyUnpin(w.DB,'a-match',{audit:auditTo(lines)});undo();
    assert.equal(res.status,'partial',label);assert.equal(res.applied,false);assert.deepEqual(res.changes,{receipt:1,quarantine:1,ledger:null},label);
    assert.match(res.cleanup,/không còn khớp grant/,label);assert.equal(w.ledger('a-match')[0].resolved,0,label+': ledger stays unresolved');assert.equal(lines.at(-1).status,'partial');
  }
  // Đổi giữa lần đọc lại và S3: chính câu lệnh S3 guard lại receipt vừa đọc.
  const v=world();await matchingPinned(v);
  const undo2=v.before(/^UPDATE room_reward_conflicts/,()=>v.DB.raw.prepare("UPDATE room_rewards SET exp=77 WHERE id='a-match'").run());
  const res2=await applyUnpin(v.DB,'a-match',{audit:auditTo([])});undo2();
  assert.equal(res2.status,'partial');assert.deepEqual(res2.changes,{receipt:1,quarantine:1,ledger:0});assert.equal(v.ledger('a-match')[0].resolved,0);
  // Annotation hợp lệ của claim (baseExp/awardedExp/policyVersion) vẫn khớp theo vị từ của sản phẩm: resolve như bình thường (xem test 'a claim slipping').
});
await test('grant versions that differ only in metadata key order are two versions: reconcile refuses to pick one (b-verify-manual)',async()=>{
  const w=world();await matchingPinned(w,'k-order',BAD,{metadata:{x:1,y:2}});w.fix('k-order','{"x":1,"y":2,"kind":"qcKq","tin":[]}');
  const other=w.grant('k-order',7,{metadata:{y:2,x:1}});
  w.DB.raw.prepare("INSERT INTO room_reward_conflicts(id,grant_hash,reason,grant,first_seen,last_seen,resolved) VALUES(?,?,?,?,1,1,0)").run('k-order',await grantHash(other),'room-reward-receipt-mismatch',JSON.stringify(other));
  const entry=(await dryRun(w.DB)).entries[0];assert.equal(entry.class,'b-verify-manual');assert.equal(entry.versions.length,2);
  const before=w.dump();await assert.rejects(()=>applyUnpin(w.DB,'k-order',{audit:auditTo([])}),/b-verify-manual/);assert.equal(w.dump(),before);
});
await test('(unknown) a command that committed but whose response was lost is unknown-result: nothing is claimed about the state; only a definite rejection is partial',async()=>{
  // Mức DB: lệnh đã commit rồi mới lỗi.
  const w=world();await matchingPinned(w);const lines=[];
  const undo=w.after(/^DELETE FROM room_reward_quarantine/,()=>{throw new Error('connection lost');});
  await assert.rejects(()=>applyUnpin(w.DB,'a-match',{audit:auditTo(lines)}),e=>e.auditStatus==='unknown-result'&&/KHÔNG XÁC ĐỊNH/.test(e.cleanup)&&/dry-run/.test(e.cleanup)&&/không giả định/.test(e.cleanup)&&!/claim vẫn bị chặn|chạy lại --apply/.test(e.cleanup));undo();
  assert.equal(lines.at(-1).status,'unknown-result');assert.deepEqual(w.pins(),[],'the statement really did commit: the tool must not have claimed the quarantine still stands');
  // Mức CLI: wrangler giả áp lệnh rồi trả lỗi (mất phản hồi / JSON hỏng) cho S2.
  for(const broken of [{status:1,stdout:'',stderr:'ECONNRESET'},{status:0,stdout:'not json at all',stderr:''}]){
    const x=world();await matchingPinned(x);const calls=[],inner=fakeWrangler(x,calls),audit=[],errs=[];
    const spawn=(cmd,args)=>{const r=inner(cmd,args);return /^DELETE FROM room_reward_quarantine/.test(args[args.indexOf('--command')+1])?broken:r;};
    const code=await main(['--config','c.toml','--db','d1','--remote','--apply','--id','a-match','--audit','a.jsonl'],{err:s=>errs.push(s),log(){},spawn,platform:'linux',append:l=>audit.push(l),hashDb:x.DB});
    assert.equal(code,2);assert.equal(audit.at(-1).status,'unknown-result');assert.match(errs.join('\n'),/KHÔNG XÁC ĐỊNH/);assert.deepEqual(x.pins(),[],'the lost-response command had committed');
  }
  // Chỉ D1 từ chối câu lệnh (success=false trong JSON hợp lệ) là lỗi xác định.
  const y=world();await matchingPinned(y);const inner=fakeWrangler(y,[]),audit2=[];
  const spawn2=(cmd,args)=>/^DELETE FROM room_reward_quarantine/.test(args[args.indexOf('--command')+1])?{status:0,stdout:'[\n'+JSON.stringify({results:[],success:false,error:'SQLITE_ERROR'})+'\n]',stderr:''}:inner(cmd,args);
  assert.equal(await main(['--config','c.toml','--db','d1','--remote','--apply','--id','a-match','--audit','a.jsonl'],{err(){},log(){},spawn:spawn2,platform:'linux',append:l=>audit2.push(l),hashDb:y.DB}),2);
  assert.equal(audit2.at(-1).status,'partial',"a statement D1 rejected did not apply: S1 done, quarantine still there");assert.equal(y.pins().length,1);
});
await test('(unreadable-response) valid JSON of the wrong shape ([], [{}], results:null) is never an empty SELECT or a successful write: reads stop before any write (exit 2), a final-ledger-check read or a write response after sending is unknown-result, never applied',async()=>{
  const BAD_SHAPES=['[]','[{}]','[{"results":null}]'];
  const cli=(x,intercept,extra={})=>{const inner=fakeWrangler(x,[]),audit=[],errs=[];
    const spawn=(cmd,args)=>{const sql=args[args.indexOf('--command')+1],bad=intercept(sql);return bad?{status:0,stdout:'wrangler\n'+bad,stderr:''}:inner(cmd,args);};
    return {audit,errs,run:argv=>main(argv,{err:s=>errs.push(s),log(){},spawn,platform:'linux',append:l=>audit.push(l),hashDb:x.DB,...extra})};};
  const APPLY=['--config','c.toml','--db','d1','--remote','--apply','--id','a-match','--audit','a.jsonl'],DRY=['--config','c.toml','--db','d1','--remote','--id','a-match'];
  const readSqlite=sql=>/sqlite_master/.test(sql),readReceipt=sql=>/^SELECT/.test(sql)&&/room_rewards/.test(sql);
  for(const [label,pick] of [['ledgerExists',readSqlite],['inspect (receipt read)',readReceipt]])for(const bad of BAD_SHAPES){
    const x=world();await matchingPinned(x);const before=x.dump();
    const c=cli(x,sql=>pick(sql)?bad:null);
    assert.equal(await c.run(APPLY),2,label+' '+bad);assert.equal(x.dump(),before,label+' '+bad+': nothing written');assert.deepEqual(c.audit,[],label+' '+bad+': stopped before the intent line');assert.match(c.errs.join('\n'),/unreadable-response/);
    const d=cli(x,sql=>pick(sql)?bad:null);assert.equal(await d.run(DRY),2,label+' dry-run '+bad);assert.match(d.errs.join('\n'),/unreadable-response/);
  }
  // Lần kiểm sổ cuối (đọc SAU khi đã ghi): không bao giờ báo applied.
  for(const bad of BAD_SHAPES){
    const x=world();await matchingPinned(x);const c=cli(x,sql=>/p_present/.test(sql)?bad:null);   // snapshot cuối (một SELECT)
    assert.equal(await c.run(APPLY),2,'final ledger check '+bad);assert.equal(c.audit.at(-1).status,'unknown-result');assert.ok(!c.audit.some(l=>l.status==='applied'));assert.match(c.errs.join('\n'),/unreadable-response/);assert.match(c.errs.join('\n'),/KHÔNG XÁC ĐỊNH/);assert.deepEqual(x.pins(),[],'the writes before it did commit');
  }
  // Phản hồi của lệnh ghi sai cấu trúc ([] / [{}] / success không phải true) sau khi đã gửi: unknown-result.
  for(const bad of ['[]','[{}]','[{"results":[],"success":null,"meta":{"changes":1}}]','[{"meta":{"changes":1}}]','[{"results":[],"meta":{"changes":1}}]']){
    const x=world();await matchingPinned(x);const c=cli(x,sql=>/^DELETE FROM room_reward_quarantine/.test(sql)?bad:null);
    assert.equal(await c.run(APPLY),2,'write response '+bad);assert.equal(c.audit.at(-1).status,'unknown-result');assert.ok(!c.audit.some(l=>l.status==='applied'));
  }
  // Phản hồi bình thường vẫn chạy.
  const ok=world();await matchingPinned(ok);assert.equal(await cli(ok,()=>null).run(APPLY),0);
});
await test('(success required) a write response without success===true — even with a valid meta.changes — is unknown-result and STOPS the chain (S1, S2 and S3 / ledger-resume paths)',async()=>{
  const MISSING='[{"meta":{"changes":1}}]';
  const APPLY=['--config','c.toml','--db','d1','--remote','--apply','--id','a-match','--audit','a.jsonl'];
  const run=async(setup,intercept)=>{const x=world();await setup(x);const inner=fakeWrangler(x,[]),sent=[],audit=[],errs=[];
    const spawn=(cmd,args)=>{const sql=args[args.indexOf('--command')+1];sent.push(sql);return intercept(sql)?{status:0,stdout:'wrangler\n'+MISSING,stderr:''}:inner(cmd,args);};
    const code=await main(APPLY,{err:s=>errs.push(s),log(){},spawn,platform:'linux',append:l=>audit.push(l),hashDb:x.DB});return {x,sent,audit,errs,code};};
  // S1 thiếu success: không có S2/S3 nào được gửi.
  const s1=await run(x=>matchingPinned(x),sql=>/^UPDATE room_rewards SET claimed=0/.test(sql));
  assert.equal(s1.code,2);assert.equal(s1.audit.at(-1).status,'unknown-result');assert.ok(!s1.sent.some(s=>/^DELETE FROM room_reward_quarantine|^UPDATE room_reward_conflicts/.test(s)),'the chain stopped after S1');assert.match(s1.errs.join('\n'),/success/);
  // S2 thiếu success: S3 không được gửi, sổ giữ nguyên.
  const s2=await run(x=>matchingPinned(x),sql=>/^DELETE FROM room_reward_quarantine/.test(sql));
  assert.equal(s2.code,2);assert.equal(s2.audit.at(-1).status,'unknown-result');assert.ok(!s2.sent.some(s=>/^UPDATE room_reward_conflicts/.test(s)),'the chain stopped after S2');
  // S3 thiếu success (đường ledger-resume: chỉ còn S3).
  const s3=await run(async x=>{await matchingPinned(x);x.DB.raw.exec("DELETE FROM room_reward_quarantine WHERE id='a-match'; UPDATE room_rewards SET claimed=0 WHERE id='a-match'");},sql=>/^UPDATE room_reward_conflicts/.test(sql));
  assert.equal(s3.code,2);assert.equal(s3.audit.at(-1).status,'unknown-result');assert.ok(!s3.audit.some(l=>l.status==='applied'));
  // paid-cleanup: S2 thiếu success.
  const pc=await run(async x=>{await matchingPinned(x);x.DB.raw.exec("UPDATE room_rewards SET claimed=1 WHERE id='a-match'");},sql=>/^DELETE FROM room_reward_quarantine/.test(sql));
  assert.equal(pc.code,2);assert.equal(pc.audit.at(-1).status,'unknown-result');assert.ok(!pc.sent.some(s=>/^UPDATE room_reward_conflicts/.test(s)));
  // Mức DB: changesOf cũng đòi success.
  const w=world();await matchingPinned(w);const prepare=w.DB.prepare;
  w.DB.prepare=sql=>{const st=prepare(sql);const wrap=s=>({...s,bind:(...a)=>wrap(s.bind(...a)),run:async()=>{const r=await s.run();if(/^UPDATE room_rewards SET claimed=0/.test(sql)){const {success,...rest}=r;return rest;}return r;}});return wrap(st);};
  await assert.rejects(()=>applyUnpin(w.DB,'a-match',{audit:auditTo([])}),e=>e.auditStatus==='unknown-result');
});
await test('(final snapshot) position changed or owner deleted right after S2 (no ledger row at inspect) is never applied; exit code is not 0',async()=>{
  const mk=async()=>{const w=world();await matchingPinned(w,'p-pos',BAD,{producer:PRODUCER,sequence:3},{producer:PRODUCER,sequence:3});w.DB.raw.exec("DELETE FROM room_reward_conflicts WHERE id='p-pos'");return w;};
  for(const [label,sql] of [['position moved to another sequence',"UPDATE room_reward_positions SET sequence=9 WHERE receipt_id='p-pos'"],['position row removed',"DELETE FROM room_reward_positions WHERE receipt_id='p-pos'"],['owner character deleted',"DELETE FROM characters"],['owner moved to another slot',"UPDATE characters SET slot=1"]]){
    const w=await mk(),lines=[];const hash=(await dryRunId(w.DB,'p-pos')).entries[0].grantHash;
    let ran1=0;const undo=w.after(/^DELETE FROM room_reward_quarantine/,()=>{ran1++;w.DB.raw.exec(sql);});
    const res=await applyUnpinRaw(w.DB,'p-pos',{audit:auditTo(lines),confirmOutboxChecked:true,expectedGrantHash:hash});undo();assert.equal(ran1,1,label+': the hook after S2 ran');
    assert.equal(res.status,'partial',label);assert.equal(res.applied,false);assert.match(res.cleanup,/snapshot/,label);assert.match(res.cleanup,/dry-run --id p-pos/,label);assert.ok(!lines.some(l=>l.status==='applied'));
    // Qua CLI với ĐỦ cờ bắt buộc (wrapper `main` thêm --confirm-outbox-checked/--grant-hash/--receipt-hash/--quarantine-hash/--database-id): hook sau S2 phải THỰC SỰ chạy
    // và file audit có dòng `partial`; nếu CLI bị chặn sớm vì thiếu cờ thì hook không chạy và test trượt.
    const w2=await mk();let ran2=0;const lines2=[];const undo2=w2.after(/^DELETE FROM room_reward_quarantine/,()=>{ran2++;w2.DB.raw.exec(sql);});
    assert.equal(await main(['--apply','--id','p-pos','--audit','a.jsonl'],{db:w2.DB,err(){},log(){},append:l=>lines2.push(l)}),2,label+': exit code');undo2();
    assert.equal(ran2,1,label+': the hook after S2 ran through the CLI');assert.equal(lines2.at(-1).status,'partial',label+': the audit has the partial line');assert.ok(!lines2.some(l=>l.status==='applied'));
  }
  // Không đổi gì: applied.
  const ok=await mk();assert.equal((await applyUnpin(ok.DB,'p-pos',{audit:auditTo([])})).status,'applied');
});
await test('(P1 position) a position row that was PRESENT at inspect must still be there and equal; one that was ABSENT must still be absent — S1, S2 (with a ledger row) and S3 all guard it',async()=>{
  const POS={producer:PRODUCER,sequence:3};
  // S3: hàng position khớp bị xóa ngay sau S2 KHI CÓ hàng sổ (không xóa hàng sổ): S3 không resolve -> partial, sổ giữ nguyên, chạy lại được.
  const a=world();await matchingPinned(a,'p-pos',BAD,POS,POS);assert.equal(a.ledger('p-pos').length,1,'the ledger row is there');
  const hashA=(await dryRunId(a.DB,'p-pos')).entries[0].grantHash;
  const undoA=a.after(/^DELETE FROM room_reward_quarantine/,()=>a.DB.raw.exec("DELETE FROM room_reward_positions WHERE receipt_id='p-pos'"));
  const linesA=[];const resA=await applyUnpinRaw(a.DB,'p-pos',{audit:auditTo(linesA),confirmOutboxChecked:true,expectedGrantHash:hashA});undoA();
  assert.equal(resA.status,'partial');assert.equal(resA.applied,false);assert.deepEqual(resA.changes,{receipt:1,quarantine:1,ledger:0});assert.equal(a.ledger('p-pos')[0].resolved,0,'the ledger row is NOT resolved');assert.ok(!linesA.some(l=>l.status==='applied'));
  assert.equal((await dryRunId(a.DB,'p-pos')).entries[0].class,'ledger-resume','the id can be re-run');
  assert.equal((await applyUnpin(a.DB,'p-pos',{audit:auditTo([])})).status,'applied');assert.equal(a.ledger('p-pos')[0].resolved,1);
  // S1: hàng position khớp bị xóa giữa inspect và S1 -> noop-guard.
  const b=world();await matchingPinned(b,'p-pos',BAD,POS,POS);
  const undoB=b.before(/^UPDATE room_rewards SET claimed=0/,()=>b.DB.raw.exec("DELETE FROM room_reward_positions WHERE receipt_id='p-pos'"));
  const resB=await applyUnpin(b.DB,'p-pos',{audit:auditTo([])});undoB();
  assert.equal(resB.status,'noop-guard');assert.equal(b.row('p-pos').claimed,2,'still pinned');assert.equal(b.pins().length,1);
  // S1: hàng position VẮNG lúc inspect rồi xuất hiện (dù khớp) trước S1 -> noop-guard.
  const c=world();await matchingPinned(c,'p-pos',BAD,POS,null);assert.equal((await dryRunId(c.DB,'p-pos')).entries[0].position.row,null,'absent at inspect');
  const undoC=c.before(/^UPDATE room_rewards SET claimed=0/,()=>c.DB.raw.prepare("INSERT INTO room_reward_positions(receipt_id,producer,sequence,published_at) VALUES('p-pos',?,3,1)").run(PRODUCER));
  const resC=await applyUnpin(c.DB,'p-pos',{audit:auditTo([])});undoC();assert.equal(resC.status,'noop-guard');assert.equal(c.pins().length,1);
  // S2: hàng position khớp bị xóa giữa S1 và S2 -> partial (quarantine còn chặn claim).
  const d=world();await matchingPinned(d,'p-pos',BAD,POS,POS);
  const undoD=d.after(/^UPDATE room_rewards SET claimed=0/,()=>d.DB.raw.exec("DELETE FROM room_reward_positions WHERE receipt_id='p-pos'"));
  const resD=await applyUnpin(d.DB,'p-pos',{audit:auditTo([])});undoD();assert.equal(resD.status,'partial');assert.equal(d.pins().length,1,'the quarantine still blocks the claim');
  // Bảng sổ: vắng lúc inspect thì phải còn vắng (bảng được tạo giữa inspect và S1 -> noop-guard).
  const e=world();await matchingPinned(e);e.DB.raw.exec('DROP TABLE room_reward_conflicts');
  assert.equal((await dryRunId(e.DB,'a-match')).ledger,false);
  const undoE=e.before(/^UPDATE room_rewards SET claimed=0/,()=>e.DB.raw.exec('CREATE TABLE room_reward_conflicts(id TEXT NOT NULL,grant_hash TEXT NOT NULL,reason TEXT NOT NULL,grant TEXT NOT NULL,first_seen INTEGER NOT NULL,last_seen INTEGER NOT NULL,resolved INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(id,grant_hash))'));
  const resE=await applyUnpin(e.DB,'a-match',{audit:auditTo([])});undoE();assert.equal(resE.status,'noop-guard');assert.equal(e.pins().length,1);
  // Không đổi gì: applied.
  const ok=world();await matchingPinned(ok,'p-pos',BAD,POS,POS);assert.equal((await applyUnpin(ok.DB,'p-pos',{audit:auditTo([])})).status,'applied');
  const ok2=world();await matchingPinned(ok2,'p-pos',BAD,POS,null);assert.equal((await applyUnpin(ok2.DB,'p-pos',{audit:auditTo([])})).status,'applied');
});
await test('(P1 own ledger row) S1/S2 guard the very ledger row (same hash) that was read: last_seen bumped between S1 and S2 does NOT let S2 delete the quarantine; absent-at-inspect must stay absent',async()=>{
  const bump="UPDATE room_reward_conflicts SET last_seen=last_seen+5 WHERE id='a-match'";
  // S1 -> chen last_seen -> S2: quarantine KHÔNG bị xóa, partial kèm hướng dẫn, chạy lại được (a-unpin-resume).
  const a=world();await matchingPinned(a);
  const undoA=a.after(/^UPDATE room_rewards SET claimed=0/,()=>a.DB.raw.exec(bump));
  const resA=await applyUnpin(a.DB,'a-match',{audit:auditTo([])});undoA();
  assert.equal(resA.status,'partial');assert.equal(resA.applied,false);assert.deepEqual(resA.changes,{receipt:1,quarantine:0,ledger:null});assert.match(resA.cleanup,/dry-run --id a-match/);
  assert.deepEqual(a.pins(),[['a-match','receipt-mismatch']],'the quarantine was NOT deleted');assert.equal(a.row('a-match').claimed,0,'S1 had run: the quarantine still blocks the claim');assert.equal(a.ledger('a-match')[0].resolved,0);
  assert.equal((await dryRunId(a.DB,'a-match')).entries[0].class,'a-unpin-resume');assert.equal((await applyUnpin(a.DB,'a-match',{audit:auditTo([])})).status,'applied');assert.equal(a.ledger('a-match')[0].resolved,1);
  // last_seen đổi / hàng được resolved trước S1 -> noop-guard.
  for(const [label,sql] of [['last_seen bumped',bump],['row resolved',"UPDATE room_reward_conflicts SET resolved=1 WHERE id='a-match'"],['row deleted',"DELETE FROM room_reward_conflicts WHERE id='a-match'"]]){
    const b=world();await matchingPinned(b);const undoB=b.before(/^UPDATE room_rewards SET claimed=0/,()=>b.DB.raw.exec(sql));
    const resB=await applyUnpin(b.DB,'a-match',{audit:auditTo([])});undoB();assert.equal(resB.status,'noop-guard',label);assert.equal(b.row('a-match').claimed,2,label);assert.equal(b.pins().length,1,label);
  }
  // Vắng lúc inspect (không có hàng sổ cùng hash) mà xuất hiện trước S1 / giữa S1 và S2 -> noop-guard / partial.
  const mk=async()=>{const w=world();await matchingPinned(w);w.DB.raw.exec("DELETE FROM room_reward_conflicts WHERE id='a-match'");return w;};
  const insertOwn=w=>{const payload=w.DB.raw.prepare("SELECT payload FROM room_reward_quarantine WHERE id='a-match'").get().payload,hash=hashOf[0];return ()=>w.DB.raw.prepare("INSERT INTO room_reward_conflicts(id,grant_hash,reason,grant,first_seen,last_seen,resolved) VALUES('a-match',?,'room-reward-receipt-mismatch',?,5,5,0)").run(hash,payload);};
  const hashOf=[];
  const c=await mk();hashOf[0]=(await dryRunId(c.DB,'a-match')).entries[0].grantHash;
  const undoC=c.before(/^UPDATE room_rewards SET claimed=0/,insertOwn(c));const resC=await applyUnpin(c.DB,'a-match',{audit:auditTo([])});undoC();
  assert.equal(resC.status,'noop-guard');assert.equal(c.pins().length,1);assert.equal(c.row('a-match').claimed,2);
  const d=await mk();hashOf[0]=(await dryRunId(d.DB,'a-match')).entries[0].grantHash;
  const undoD=d.after(/^UPDATE room_rewards SET claimed=0/,insertOwn(d));const resD=await applyUnpin(d.DB,'a-match',{audit:auditTo([])});undoD();
  assert.equal(resD.status,'partial');assert.equal(d.pins().length,1,'the quarantine was not deleted');
});
await test('(P1 position, every branch) the position row is ALWAYS read: a grant WITHOUT producer/sequence on a receipt that already has a position row is b-verify-manual; a position row that appears between S1 and S2 / before S2, S3 or the final snapshot is never applied',async()=>{
  const POS={producer:PRODUCER,sequence:5};
  const insertPos=w=>()=>w.DB.raw.prepare('INSERT INTO room_reward_positions(receipt_id,producer,sequence,published_at) VALUES(?,?,?,1)').run('a-match',POS.producer,POS.sequence);
  // 1) Receipt có position sẵn (nguồn khác) mà grant không mang producer/sequence -> b-verify-manual, apply từ chối, không ghi gì.
  const a=world();await matchingPinned(a,'a-match',BAD,{},POS);const before=a.dump();
  const entry=(await dryRunId(a.DB,'a-match')).entries[0];
  assert.equal(entry.class,'b-verify-manual');assert.equal(entry.action,'verify-manual');assert.match(entry.note,/KHÔNG mang producer\/sequence/);assert.deepEqual(entry.position.row,POS);assert.equal(entry.position.grant,null);
  await assert.rejects(applyUnpinRaw(a.DB,'a-match',{audit:auditTo([]),confirmOutboxChecked:true,expectedGrantHash:entry.grantHash}),/refuse: a-match thuộc loại b-verify-manual/);assert.equal(a.dump(),before);
  assert.equal((await dryRun(a.DB)).entries.find(e=>e.id==='a-match').class,'b-verify-manual','the whole-table dry-run says the same');
  // 2) Vắng lúc inspect (grant không mang position) thì phải còn vắng: xuất hiện trước S1 -> noop-guard; giữa S1 và S2 -> partial, quarantine KHÔNG bị xóa.
  const b=world();await matchingPinned(b);const undoB=b.before(/^UPDATE room_rewards SET claimed=0/,insertPos(b));
  const resB=await applyUnpin(b.DB,'a-match',{audit:auditTo([])});undoB();assert.equal(resB.status,'noop-guard');assert.equal(b.row('a-match').claimed,2);assert.equal(b.pins().length,1);
  const c=world();await matchingPinned(c);const undoC=c.after(/^UPDATE room_rewards SET claimed=0/,insertPos(c));
  const resC=await applyUnpin(c.DB,'a-match',{audit:auditTo([])});undoC();assert.equal(resC.status,'partial');assert.equal(resC.applied,false);assert.deepEqual(resC.changes,{receipt:1,quarantine:0,ledger:null});assert.equal(c.pins().length,1,'the quarantine was not deleted');
  // 3) Giữa S2 và S3: S3 guard vị trí -> partial (changes.ledger=0), sổ không bị resolve.
  const d=world();await matchingPinned(d);const undoD=d.after(/^DELETE FROM room_reward_quarantine/,insertPos(d));
  const resD=await applyUnpin(d.DB,'a-match',{audit:auditTo([])});undoD();assert.equal(resD.status,'partial');assert.deepEqual(resD.changes,{receipt:1,quarantine:1,ledger:0});assert.equal(d.ledger('a-match')[0].resolved,0);
  // 4) Ngay trước snapshot cuối (khi lúc inspect chưa có hàng sổ nên không có S3): snapshot thấy p_present -> partial.
  const e=world();await matchingPinned(e);e.DB.raw.exec("DELETE FROM room_reward_conflicts WHERE id='a-match'");const undoE=e.beforeRead(/AS ledger_table_present/,insertPos(e));
  const resE=await applyUnpin(e.DB,'a-match',{audit:auditTo([])});undoE();assert.equal(resE.status,'partial');assert.equal(resE.applied,false);assert.match(resE.cleanup,/room_reward_positions/);
  // 5) Đối chứng: không đổi gì -> applied.
  const f=world();await matchingPinned(f);assert.equal((await applyUnpin(f.DB,'a-match',{audit:auditTo([])})).status,'applied');
});
await test('(P1 owner mapping) grant WITHOUT uid: owner is derived from users.ten=grant.account, so that mapping is guarded in S1/S2/S3 and in the final snapshot; a grant WITH uid is not affected',async()=>{
  const NOUID={uid:undefined,characterId:undefined},rename="UPDATE users SET ten='someone-else' WHERE id=1";
  const mk=async()=>{const w=world();await matchingPinned(w,'a-match',BAD,NOUID);return w;};
  const a=await mk(),ea=(await dryRunId(a.DB,'a-match')).entries[0];assert.equal(ea.class,'a-unpin');assert.equal(ea.grant.uid,undefined,'the stored grant carries no uid');
  // Tên bị chuyển sang user khác trước S1 -> noop-guard; giữa S1 và S2 -> partial và quarantine KHÔNG bị xóa; giữa S2 và S3 -> partial (ledger 0).
  const b=await mk();const undoB=b.before(/^UPDATE room_rewards SET claimed=0/,()=>b.DB.raw.exec(rename));
  const resB=await applyUnpin(b.DB,'a-match',{audit:auditTo([])});undoB();assert.equal(resB.status,'noop-guard');assert.equal(b.row('a-match').claimed,2);
  const c=await mk();const undoC=c.after(/^UPDATE room_rewards SET claimed=0/,()=>c.DB.raw.exec(rename));
  const resC=await applyUnpin(c.DB,'a-match',{audit:auditTo([])});undoC();assert.equal(resC.status,'partial');assert.deepEqual(resC.changes,{receipt:1,quarantine:0,ledger:null});assert.equal(c.pins().length,1,'S2 did not delete the pin');
  const d=await mk();const undoD=d.after(/^DELETE FROM room_reward_quarantine/,()=>d.DB.raw.exec(rename));
  const resD=await applyUnpin(d.DB,'a-match',{audit:auditTo([])});undoD();assert.equal(resD.status,'partial');assert.deepEqual(resD.changes,{receipt:1,quarantine:1,ledger:null},'the product predicate re-read before S3 already refuses: S3 is not even sent');assert.equal(d.ledger('a-match')[0].resolved,0);
  // Snapshot cuối (không có S3): ánh xạ tên bị đổi ngay trước snapshot -> partial, có lý do về tên tài khoản.
  const e=await mk();e.DB.raw.exec("DELETE FROM room_reward_conflicts WHERE id='a-match'");const undoE=e.beforeRead(/AS ledger_table_present/,()=>e.DB.raw.exec(rename));
  const resE=await applyUnpin(e.DB,'a-match',{audit:auditTo([])});undoE();assert.equal(resE.status,'partial');assert.match(resE.cleanup,/tên tài khoản của grant không còn ánh xạ/);
  // Đối chứng: không đổi -> applied; grant CÓ uid thì ánh xạ tên không phải điều kiện (đổi tên không chặn).
  const f=await mk();assert.equal((await applyUnpin(f.DB,'a-match',{audit:auditTo([])})).status,'applied');
  const g=world();await matchingPinned(g);const undoG=g.before(/^UPDATE room_rewards SET claimed=0/,()=>g.DB.raw.exec(rename));
  assert.equal((await applyUnpin(g.DB,'a-match',{audit:auditTo([])})).status,'applied');undoG();
});
await test('(final snapshot ledger table) the ledger table is checked INSIDE the final snapshot: created (with an unresolved conflict) right after S2, or dropped after S2, is never applied; exit code 2',async()=>{
  const CREATE='CREATE TABLE room_reward_conflicts(id TEXT NOT NULL,grant_hash TEXT NOT NULL,reason TEXT NOT NULL,grant TEXT NOT NULL,first_seen INTEGER NOT NULL,last_seen INTEGER NOT NULL,resolved INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(id,grant_hash))';
  const mkAbsent=async()=>{const w=world();await matchingPinned(w);w.DB.raw.exec('DROP TABLE room_reward_conflicts');return w;};
  const appear=w=>()=>{const payload=w.DB.raw.prepare("SELECT payload FROM room_reward_quarantine WHERE id='a-match'").get()?.payload??'{"id":"a-match"}';w.DB.raw.exec(CREATE);w.DB.raw.prepare("INSERT INTO room_reward_conflicts(id,grant_hash,reason,grant,first_seen,last_seen,resolved) VALUES('a-match','late-hash','room-reward-receipt-mismatch',?,5,5,0)").run(payload);};
  const a=await mkAbsent(),hashA=(await dryRunId(a.DB,'a-match')).entries[0].grantHash;assert.equal((await dryRunId(a.DB,'a-match')).ledger,false);
  const undoA=a.after(/^DELETE FROM room_reward_quarantine/,appear(a));const linesA=[];
  const resA=await applyUnpinRaw(a.DB,'a-match',{audit:auditTo(linesA),confirmOutboxChecked:true,expectedGrantHash:hashA});undoA();
  assert.equal(resA.status,'partial');assert.equal(resA.applied,false);assert.match(resA.cleanup,/bảng sổ conflict vừa xuất hiện/);assert.match(resA.cleanup,/dry-run --id a-match/);assert.ok(!linesA.some(l=>l.status==='applied'));
  const b=await mkAbsent();let ranB=0;const linesB=[];const undoB=b.after(/^DELETE FROM room_reward_quarantine/,()=>{ranB++;appear(b)();});
  assert.equal(await main(['--apply','--id','a-match','--audit','a.jsonl'],{db:b.DB,err(){},log(){},append:l=>linesB.push(l)}),2);undoB();
  assert.equal(ranB,1,'the hook after S2 ran through the CLI (all required flags were passed)');assert.equal(linesB.at(-1).status,'partial');assert.ok(!linesB.some(l=>l.status==='applied'));
  // Có lúc inspect (nhưng không có hàng sổ cùng hash nên không có S3) rồi bảng biến mất sau S2: câu SELECT cuối lỗi "no such table" -> unknown-result, KHÔNG applied.
  const c=world();await matchingPinned(c);c.DB.raw.exec("DELETE FROM room_reward_conflicts WHERE id='a-match'");const hashC=(await dryRunId(c.DB,'a-match')).entries[0].grantHash;assert.equal((await dryRunId(c.DB,'a-match')).ledger,true);
  const undoC=c.after(/^DELETE FROM room_reward_quarantine/,()=>c.DB.raw.exec('DROP TABLE room_reward_conflicts'));const linesC=[];
  const errC=await applyUnpinRaw(c.DB,'a-match',{audit:auditTo(linesC),confirmOutboxChecked:true,expectedGrantHash:hashC}).then(()=>null,e=>e);undoC();
  assert.ok(errC,'the final SELECT failed');assert.equal(errC.auditStatus,'unknown-result');assert.match(String(errC.message),/no such table/);assert.ok(!linesC.some(l=>l.status==='applied'));assert.equal(linesC.at(-1).status,'unknown-result');
  // MỘT câu SELECT cuối khi bảng đã có lúc inspect: đổi trạng thái ngay TRƯỚC câu SELECT đó (đóng hàng sổ + tạo quarantine) không còn khe giữa hai câu.
  const d1=world();await matchingPinned(d1);const hashD=(await dryRunId(d1.DB,'a-match')).entries[0].grantHash;
  const undoD1=d1.beforeRead(/AS ledger_table_present/,()=>{d1.DB.raw.exec("UPDATE room_reward_conflicts SET resolved=1 WHERE id='a-match'");d1.DB.raw.prepare("INSERT INTO room_reward_quarantine(id,reason,payload) VALUES('a-match','owner-not-found','{}') ON CONFLICT(id) DO NOTHING").run();});
  const resD1=await applyUnpinRaw(d1.DB,'a-match',{audit:auditTo([]),confirmOutboxChecked:true,expectedGrantHash:hashD});undoD1();
  assert.equal(resD1.status,'partial');assert.equal(resD1.applied,false);assert.match(resD1.cleanup,/quarantine/);
  // Hàng sổ MỚI (chưa resolved) xuất hiện ngay trước câu SELECT cuối: cùng một câu thấy nó -> applied-ledger-pending, không applied.
  const e1=world();await matchingPinned(e1);const hashE=(await dryRunId(e1.DB,'a-match')).entries[0].grantHash;
  const undoE1=e1.beforeRead(/AS ledger_table_present/,()=>e1.DB.raw.prepare("INSERT INTO room_reward_conflicts(id,grant_hash,reason,grant,first_seen,last_seen,resolved) VALUES('a-match','late-hash','room-reward-receipt-mismatch','{}',5,5,0)").run());
  const resE1=await applyUnpinRaw(e1.DB,'a-match',{audit:auditTo([]),confirmOutboxChecked:true,expectedGrantHash:hashE});undoE1();
  assert.equal(resE1.status,'applied-ledger-pending');assert.equal(resE1.applied,false);assert.deepEqual(resE1.ledgerUnresolved,['late-hash']);
  // Số câu SELECT cuối: ĐÚNG MỘT khi bảng có lúc inspect (không câu B riêng).
  const f1=world();await matchingPinned(f1);const selF=[];const undoF=f1.beforeRead(/AS ledger_table_present/,()=>selF.push(1));
  await applyUnpin(f1.DB,'a-match',{audit:auditTo([])});undoF();assert.equal(selF.length,1,'exactly one final SELECT');
  assert.equal(f1.DB.raw.prepare("SELECT count(*) n FROM room_reward_conflicts WHERE resolved=0").get().n,0);
  // Không đổi gì: applied (cả hai dạng có bảng / không có bảng).
  const d=await mkAbsent();assert.equal((await applyUnpin(d.DB,'a-match',{audit:auditTo([])})).status,'applied');
  const e=world();await matchingPinned(e);assert.equal((await applyUnpin(e.DB,'a-match',{audit:auditTo([])})).status,'applied');
});
await test('(P2 shapes) every read response is validated: a malformed probe/row (null, number, missing column, wrong type) stops BEFORE any write even when an unresolved version-B ledger row exists; after a write it is unknown-result',async()=>{
  const APPLY=['--config','c.toml','--db','d1','--remote','--apply','--id','a-match','--audit','a.jsonl'];
  const mutating=(x,match,mutate)=>{const inner=fakeWrangler(x,[]);return (cmd,args)=>{const sql=args[args.indexOf('--command')+1],r=inner(cmd,args);if(!match(sql))return r;const json=JSON.parse(r.stdout.slice(r.stdout.indexOf('[')));mutate(json);return {...r,stdout:'wrangler\n'+JSON.stringify(json)};};};
  const raw=(match,body)=>{return (inner=>(cmd,args)=>{const sql=args[args.indexOf('--command')+1];return match(sql)?{status:0,stdout:'wrangler\n'+body,stderr:''}:inner(cmd,args);});};
  const run=async(x,spawn)=>{const sent=[],audit=[],errs=[];const code=await main(APPLY,{err:s=>errs.push(s),log(){},spawn:(c,a)=>{sent.push(a[a.indexOf('--command')+1]);return spawn(c,a);},platform:'linux',append:l=>audit.push(l),hashDb:x.DB});return {code,sent,audit,errs};};
  const writes=sent=>sent.filter(s=>/^(UPDATE|DELETE|INSERT)/i.test(s));
  // 1) Probe ledgerExists sai cấu trúc khi có hàng sổ phiên bản B chưa resolved: nếu bị hiểu là "không có bảng sổ" thì guard phiên bản bị bỏ.
  for(const body of ['[{"results":[null]}]','[{"results":[1]}]','[{"results":["x"]}]','[{"results":[[]]}]','[{"results":[{"present":"yes"}]}]']){
    const x=world();await matchingPinned(x);x.DB.raw.exec("INSERT INTO room_reward_conflicts(id,grant_hash,reason,grant,first_seen,last_seen,resolved) VALUES('a-match','version-b','room-reward-receipt-mismatch','{\"id\":\"a-match\",\"other\":1}',5,5,0)");
    const before=x.dump(),inner=fakeWrangler(x,[]);
    const r=await run(x,raw(sql=>/sqlite_master/.test(sql),body)(inner));
    assert.equal(r.code,2,body);assert.match(r.errs.join('\n'),/unreadable-response/,body);assert.deepEqual(writes(r.sent),[],'no write was sent: '+body);assert.equal(x.dump(),before);assert.deepEqual(r.audit,[]);
  }
  // 2) Hàng settlement (inspect) thiếu cột / sai kiểu / thiếu hàng.
  const settle=sql=>/^SELECT r\.id AS rid/.test(sql)&&!/p_present/.test(sql);
  for(const [label,mutate] of [['missing column claimed',j=>{delete j[0].results[0].claimed;}],['claimed is a string',j=>{j[0].results[0].claimed='2';}],['payload is a number',j=>{j[0].results[0].payload=5;}],['no row',j=>{j[0].results=[];}],['row is null',j=>{j[0].results=[null];}]]){
    const x=world();await matchingPinned(x);const before=x.dump();
    const r=await run(x,mutating(x,settle,mutate));
    assert.equal(r.code,2,label);assert.match(r.errs.join('\n'),/unreadable-response/,label);assert.deepEqual(writes(r.sent),[],label);assert.equal(x.dump(),before,label);
  }
  // 3) Hàng sổ của id / position / owner sai cấu trúc.
  for(const [label,match,mutate] of [
    ['ledger last_seen is a string',sql=>/^SELECT id,grant_hash,reason,grant,first_seen,last_seen,resolved FROM room_reward_conflicts/.test(sql),j=>{j[0].results[0].last_seen='5';}],
    ['ledger row missing grant_hash',sql=>/^SELECT id,grant_hash,reason,grant,first_seen,last_seen,resolved FROM room_reward_conflicts/.test(sql),j=>{delete j[0].results[0].grant_hash;}],
    ['owner ok is a string',sql=>/^SELECT 1 AS ok FROM characters/.test(sql),j=>{j[0].results[0].ok='1';}]]){
    const x=world();await matchingPinned(x);const before=x.dump();
    const r=await run(x,mutating(x,match,mutate));
    assert.equal(r.code,2,label);assert.match(r.errs.join('\n'),/unreadable-response/,label);assert.deepEqual(writes(r.sent),[],label);assert.equal(x.dump(),before,label);
  }
  const pos=world();await matchingPinned(pos,'p-pos',BAD,{producer:PRODUCER,sequence:3},{producer:PRODUCER,sequence:3});
  {const APPLY_P=APPLY.map(s=>s==='a-match'?'p-pos':s),sent=[],errs=[];const before=pos.DB.raw?pos.dump():'';
   const code=await main(APPLY_P,{err:s=>errs.push(s),log(){},spawn:(c,a)=>{sent.push(a[a.indexOf('--command')+1]);return mutating(pos,sql=>/^SELECT producer,sequence FROM room_reward_positions/.test(sql),j=>{j[0].results[0].sequence='3';})(c,a);},platform:'linux',append(){},hashDb:pos.DB});
   assert.equal(code,2);assert.match(errs.join('\n'),/unreadable-response/);assert.deepEqual(writes(sent),[]);assert.equal(pos.dump(),before);}
  // 4) Snapshot cuối (đọc SAU khi ghi): thiếu cột / sai kiểu -> unknown-result, không bao giờ applied.
  const snapA=sql=>/p_present/.test(sql),snapB=snapA;   // một câu SELECT duy nhất mang cả open_rows/open_hashes khi bảng sổ có lúc inspect
  for(const [label,match,mutate] of [['owner_ok missing',snapA,j=>{delete j[0].results[0].owner_ok;}],['p_present is a string',snapA,j=>{j[0].results[0].p_present='0';}],['ledger_table_present missing',snapA,j=>{delete j[0].results[0].ledger_table_present;}],['open_rows missing',snapB,j=>{delete j[0].results[0].open_rows;}],['open_rows is a string',snapB,j=>{j[0].results[0].open_rows='0';}],['no row',snapA,j=>{j[0].results=[];}]]){
    const x=world();await matchingPinned(x);
    const r=await run(x,mutating(x,match,mutate));
    assert.equal(r.code,2,label);assert.equal(r.audit.at(-1).status,'unknown-result',label);assert.ok(!r.audit.some(l=>l.status==='applied'),label);assert.match(r.errs.join('\n'),/unreadable-response/,label);
  }
  // 5) Dry-run tổng: probe sai cấu trúc cũng dừng (thoát 2).
  const d=world();await matchingPinned(d);const errsD=[];
  assert.equal(await main(['--config','c.toml','--db','d1','--remote'],{err:s=>errsD.push(s),log(){},spawn:raw(sql=>/sqlite_master/.test(sql),'[{"results":[null]}]')(fakeWrangler(d,[])),platform:'linux'}),2);assert.match(errsD.join('\n'),/unreadable-response/);
});
await test('(paging) the whole-table dry-run pages by key with LIMIT: quarantine by id, ledger by (id, grant_hash); several versions of one id may straddle a page boundary',async()=>{
  const w=world();for(let i=1;i<=5;i++)await pinned(w,'q-'+i);
  for(const [id,h] of [['q-2','h-b'],['q-2','h-c'],['q-4','h-b']])w.DB.raw.prepare("INSERT INTO room_reward_conflicts(id,grant_hash,reason,grant,first_seen,last_seen,resolved) VALUES(?,?,'room-reward-receipt-mismatch','{\"id\":\"x\"}',5,5,0)").run(id,h);
  const full=await collectIds(w.DB,{pageSize:1000});
  for(const pageSize of [1,2,3,8]){
    const paged=await collectIds(w.DB,{pageSize});
    assert.deepEqual(paged.ids,full.ids,'ids, pageSize '+pageSize);assert.deepEqual([...paged.conflicts].map(([k,v])=>[k,v.map(r=>r.grant_hash)]),[...full.conflicts].map(([k,v])=>[k,v.map(r=>r.grant_hash)]),'every ledger row, pageSize '+pageSize);
  }
  assert.deepEqual(full.ids,['q-1','q-2','q-3','q-4','q-5']);assert.equal(full.conflicts.get('q-2').length,3);assert.equal(full.conflicts.get('q-4').length,2);
  await assert.rejects(()=>collectIds(w.DB,{pageSize:0}),/pageSize/);
  // Qua wrangler giả: mọi truy vấn liệt kê đều có LIMIT và chia trang đúng số lần; kết quả của dry-run không đổi.
  const sqls=[],inner=fakeWrangler(w,[]),out=[];
  assert.equal(await main(['--config','c.toml','--db','d1','--remote'],{err(){},log:s=>out.push(s),spawn:(c,a)=>{sqls.push(a[a.indexOf('--command')+1]);return inner(c,a);},platform:'linux',pageSize:2}),0);
  const lists=sqls.filter(s=>/^SELECT id/.test(s)&&/ORDER BY id/.test(s));assert.ok(lists.length>=5,'several pages: '+lists.length);assert.ok(lists.every(s=>/LIMIT 2$/.test(s)),'every listing query has LIMIT');
  assert.deepEqual(JSON.parse(out[0]).entries.map(e=>e.id),['q-1','q-2','q-3','q-4','q-5']);
  assert.deepEqual((await dryRun(w.DB,{pageSize:2})).entries.map(e=>[e.id,e.versions.length]),(await dryRun(w.DB,{pageSize:1000})).entries.map(e=>[e.id,e.versions.length]));
});
const STG='aaaaaaaa-1111-4111-8111-111111111111',PRD='bbbbbbbb-2222-4222-8222-222222222222';
await test('(target) every audit line and the dry-run output carry the D1 target (db, config, mode, database_id from config) to tell staging from production',async()=>{
  const toml='name = "x"\n[[d1_databases]]\nbinding = "DB"\ndatabase_name = "vltk-web-prod"\ndatabase_id = "'+PRD+'"\n\n[env.staging]\n[[env.staging.d1_databases]]\nbinding = "DB"\ndatabase_name = "vltk-web-staging"\ndatabase_id = "'+STG+'"\n';
  assert.deepEqual(d1Identity(toml,'vltk-web-staging').map(b=>[b.section,b.database_id]),[['env.staging.d1_databases',STG]]);
  assert.deepEqual(d1Identity(toml,'vltk-web-prod').map(b=>b.database_id),[PRD]);
  assert.deepEqual(d1Identity(toml,'nope'),[]);
  const tomlStg=cfgFor('vltk-web-staging',STG),tomlPrd=cfgFor('vltk-web-prod',PRD);
  const w=world();await matchingPinned(w);const out=[],audit=[];
  const deps={err(){},log:s=>out.push(s),spawn:fakeWrangler(w,[]),platform:'linux',hashDb:w.DB,readConfig:()=>tomlStg,append:l=>audit.push(l)};
  assert.equal(await main(['--config','wr.toml','--db','vltk-web-staging','--remote','--id','a-match'],deps),0);
  const t=JSON.parse(out[0]).target;assert.deepEqual([t.db,t.config,t.mode],['vltk-web-staging','wr.toml','remote']);assert.equal(t.databaseIds[0].database_id,STG);assert.equal(t.databaseId,STG,'the dry-run prints the locked database_id');assert.equal(t.token,'remote:'+STG,'the dry-run prints the approval token <mode>:<uuid>');
  assert.equal(await main(['--config','wr.toml','--db','vltk-web-staging','--remote','--apply','--id','a-match','--audit','a.jsonl','--target','remote:'+STG],deps),0);
  assert.ok(audit.length>=2&&audit.every(l=>l.target&&l.target.db==='vltk-web-staging'&&l.target.config==='wr.toml'&&l.target.mode==='remote'&&l.target.databaseIds[0].database_id===STG&&l.target.databaseId===STG&&l.target.token==='remote:'+STG),'intent and result lines carry the target, the uuid and the token');
  // Cùng grantHash trên prod: định danh đích khác -> hồ sơ phân biệt được.
  const w2=world();await matchingPinned(w2);const audit2=[];const tagLocal=await localStateTag('wr.toml');
  assert.equal(await main(['--config','wr.toml','--db','vltk-web-prod','--local','--apply','--id','a-match','--audit','a.jsonl','--target','local:'+PRD+'@'+await localStateTag('wr.toml')],{...deps,readConfig:()=>tomlPrd,spawn:fakeWrangler(w2,[]),hashDb:w2.DB,append:l=>audit2.push(l)}),0);
  assert.ok(audit2.every(l=>l.target.db==='vltk-web-prod'&&l.target.mode==='local'&&l.target.databaseId===PRD&&l.target.token==='local:'+PRD+'@'+tagLocal));
  assert.equal(audit.at(-1).grantHash,audit2.at(-1).grantHash,'same grantHash, different target');
  // Lỗi đọc config với D1 TIÊM (test): không chặn dry-run, nhưng ghi rõ; với D1 thật thì không xác định được đích -> từ chối (xem test khóa đích).
  const w3=world();await matchingPinned(w3);const out3=[];
  assert.equal(await mainReal(['--config','missing.toml','--db','d','--remote','--id','a-match'],{db:w3.DB,err(){},log:s=>out3.push(s),readConfig:()=>{throw new Error('ENOENT');}}),0);assert.match(JSON.parse(out3[0]).target.configError,/ENOENT/);assert.equal(JSON.parse(out3[0]).target.databaseId,null);
});
await test('(D1 target lock) one database_id for the whole run: not unique -> refuse (dry-run too); apply needs --database-id equal to the dry-run one; every wrangler call uses one FROZEN config; config changed before a write -> refused, nothing written',async()=>{
  const run=async(argv,{config=cfgFor('d1',STG),world:w=world(),extra={}}={})=>{
    const calls=[],errs=[],audit=[],out=[],frozen=[];
    const inner=fakeWrangler(w,calls),readCalls=[];
    const spawn=(cmd,args)=>{const cfgPath=args[args.indexOf('--config')+1];frozen.push({path:cfgPath,text:readFileSync(cfgPath,'utf8')});return inner(cmd,args);};
    const deps={err:s=>errs.push(s),log:s=>out.push(s),spawn,platform:'linux',append:l=>audit.push(l),hashDb:w.DB,readConfig:p=>{readCalls.push(p);return typeof config==='function'?config(readCalls.length):config;},...extra};
    const code=await main(argv,deps);return {code,calls,errs,audit,out,frozen,readCalls,w};
  };
  const A=['--config','wr.toml','--db','d1','--remote'],APPLY=[...A,'--apply','--id','a-match','--audit','a.jsonl'];
  const fresh=async()=>{const w=world();await matchingPinned(w);return w;};
  // 1) Một config frozen cho MỌI lệnh; nội dung chỉ chứa đúng khối đã khóa; thư mục tạm bị xóa sau khi chạy.
  const w1=await fresh(),r1=await run([...APPLY,'--target','remote:'+STG],{world:w1});
  assert.equal(r1.code,0);assert.ok(r1.frozen.length>=4);assert.equal(new Set(r1.frozen.map(f=>f.path)).size,1,'one frozen config for every command');
  assert.notEqual(r1.frozen[0].path,'wr.toml','wrangler is NOT pointed at the original --config');assert.ok(!existsSync(r1.frozen[0].path),'the temporary frozen config is removed');
  assert.equal((r1.frozen[0].text.match(/\[\[d1_databases\]\]/g)||[]).length,1);assert.match(r1.frozen[0].text,new RegExp('database_id = "'+STG+'"'));assert.match(r1.frozen[0].text,/database_name = "d1"/);
  assert.ok(r1.audit.length>=2&&r1.audit.every(l=>l.target.databaseId===STG&&l.target.token==='remote:'+STG),'every audit line carries the uuid and the token');
  // 2) --apply không có --target / sai uuid / ĐỔI CHẾ ĐỘ với cùng uuid -> từ chối trước mọi lệnh (không spawn, không ghi, không audit). --database-id cũ không còn được nhận.
  for(const [label,flags,re] of [['missing',[],/--target/],['wrong uuid',['--target','remote:'+PRD],/KHÔNG khớp đích thực tế/],['same uuid, other mode (local approval used with --remote)',['--target','local:'+STG],/KHÔNG khớp đích thực tế/],['old flag',['--database-id',STG],/--database-id đã được thay bằng --target/]]){
    const w=await fresh(),before=w.dump(),r=await run([...APPLY,...flags],{world:w,extra:{noDbId:true}});
    assert.equal(r.code,2,label);assert.match(r.errs.join('\n'),re,label);assert.equal(r.calls.length,0,label+': wrangler never spawned');assert.equal(r.audit.length,0,label);assert.equal(w.dump(),before,label);
  }
  {const w=await fresh(),before=w.dump(),r=await run(['--config','wr.toml','--db','d1','--local','--apply','--id','a-match','--audit','a.jsonl','--target','remote:'+STG],{world:w,extra:{noDbId:true}});
   assert.equal(r.code,2,'remote approval used with --local');assert.match(r.errs.join('\n'),/KHÔNG khớp đích thực tế/);assert.equal(r.calls.length,0);assert.equal(r.audit.length,0);assert.equal(w.dump(),before);}
  assert.throws(()=>parseArgs(['--target','sandbox:'+STG]),/--target cần dạng/);assert.throws(()=>parseArgs(['--target','remote:not-a-uuid']),/--target cần dạng/);assert.equal(parseArgs(['--target','local:'+STG.toUpperCase()]).target,'local:'+STG,'the uuid part is case-insensitive and lowercased');
  // 3) Không xác định được MỘT database_id duy nhất -> từ chối (cả dry-run): nhiều id khác nhau, chỉ có trong [env.*], thiếu id, không phải UUID.
  const two=cfgFor('d1',STG)+cfgFor('d1',PRD),envOnly='[env.production]\n[[env.production.d1_databases]]\nbinding = "DB"\ndatabase_name = "d1"\ndatabase_id = "'+PRD+'"\n',noId='[[d1_databases]]\nbinding = "DB"\ndatabase_name = "d1"\n',badId=cfgFor('d1','not-a-uuid');
  for(const [label,config] of [['two ids',two],['env only',envOnly],['no id',noId],['not a uuid',badId]]){
    for(const argv of [A,[...APPLY,'--target','remote:'+STG]]){
      const w=await fresh(),before=w.dump(),r=await run(argv,{world:w,config});
      assert.equal(r.code,2,label);assert.match(r.errs.join('\n'),/MỘT database_id duy nhất|không xác định được/,label);assert.equal(r.calls.length,0,label+': nothing spawned');assert.equal(w.dump(),before,label);
    }
  }
  assert.equal(lockTarget(two.replace(PRD,STG),'d1').databaseId,STG,'the same id in two blocks is still unique');
  // 4) Config đổi (sang DB khác) SAU khi khóa và TRƯỚC lệnh ghi đầu tiên -> từ chối, không ghi gì; lệnh đọc đã dùng bản frozen.
  const w4=await fresh(),before4=w4.dump();
  const r4=await run([...APPLY,'--target','remote:'+STG],{world:w4,config:n=>n===1?cfgFor('d1',STG):cfgFor('d1',PRD)});
  assert.equal(r4.code,2);assert.match(r4.errs.join('\n'),/database_id của --db trong --config đã đổi/);assert.equal(w4.dump(),before4,'nothing written');
  assert.ok(!r4.calls.some(c=>!/^SELECT/i.test(c.args[c.args.indexOf('--command')+1])),'no write command reached wrangler');
  assert.ok(r4.frozen.every(f=>f.text.includes(STG)&&!f.text.includes(PRD)),'every command that did run used the frozen (approved) id');
  assert.deepEqual(r4.audit.map(l=>l.status),['intent','error']);assert.ok(r4.audit.every(l=>l.target.databaseId===STG));
  // 5) --local: trạng thái local vẫn nằm cạnh config GỐC (--persist-to), không nằm trong thư mục tạm của bản frozen.
  const w5=await fresh(),r5=await run(['--config','sub/wr.toml','--db','d1','--local','--id','a-match'],{world:w5});
  assert.equal(r5.code,0);assert.ok(r5.calls.every(c=>{const v=c.args[c.args.indexOf('--persist-to')+1];return c.args.includes('--persist-to')&&/sub[\\/]\.wrangler[\\/]state$/.test(v);}),'--persist-to points beside the original config');
  const persistPath=localStatePath('sub/wr.toml');
  assert.ok(r5.calls.every(c=>{const v=c.args[c.args.indexOf('--persist-to')+1];return c.args.includes('--persist-to')&&v===persistPath;}),'--persist-to is exactly the path hashed into target.token (same helper)');
});
await test('apply reads ONLY the target id: no unfiltered SELECT over quarantine / ledger (unrelated backlog is never downloaded)',async()=>{
  const w=world();await matchingPinned(w);for(let i=0;i<30;i++)await pinned(w,'noise-'+i);
  const sqls=[],inner=fakeWrangler(w,[]);
  const spawn=(cmd,args)=>{sqls.push(args[args.indexOf('--command')+1]);return inner(cmd,args);};
  const audit=[];assert.equal(await main(['--config','c.toml','--db','d1','--remote','--apply','--id','a-match','--audit','a.jsonl'],{err(){},log(){},spawn,platform:'linux',append:l=>audit.push(l),hashDb:w.DB}),0);
  assert.equal(audit.at(-1).status,'applied');
  const selects=sqls.filter(s=>/^SELECT/i.test(s));assert.ok(selects.length>=4,'it did read');
  const keyed=s=>/sqlite_master/.test(s)||/CAST\(x'/.test(s)||/WHERE c\.id=\d+ AND c\.user_id=\d+/.test(s);   // owner: tra cứu khóa chính characters
  for(const s of selects)assert.ok(keyed(s),'every read is keyed by a bound id (or only checks the schema): '+s.slice(0,120));
  assert.ok(!selects.some(s=>/reason=|resolved=0 ORDER BY|FROM room_reward_quarantine WHERE reason/.test(s)&&!/CAST\(x'/.test(s)),'no full-table scan of quarantine/ledger');
  assert.equal(w.pins().filter(p=>p[0].startsWith('noise-')).length,30,'unrelated backlog untouched');
  // Id lạ: bị từ chối, vẫn không quét toàn bảng.
  const sqls2=[];const spawn2=(cmd,args)=>{sqls2.push(args[args.indexOf('--command')+1]);return inner(cmd,args);};
  assert.equal(await mainRaw(['--config','c.toml','--db','d1','--remote','--apply','--id','nope','--audit','a.jsonl','--confirm-outbox-checked','--grant-hash','0'.repeat(64)],{err(){},log(){},spawn:spawn2,platform:'linux',append(){}}),2);
  assert.ok(sqls2.filter(s=>/^SELECT/i.test(s)).every(keyed));
});
await test('(final check) a receipt that changes right after S2 is partial even when the ledger had NO row at inspect time; applied is never reported',async()=>{
  for(const [label,sql] of [['payload',"UPDATE room_rewards SET payload='{\"kind\":\"qcKq\",\"tin\":[],\"z\":9}' WHERE id='a-match'"],['exp',"UPDATE room_rewards SET exp=99 WHERE id='a-match'"],['claimed back to 2',"UPDATE room_rewards SET claimed=2 WHERE id='a-match'"]]){
    const w=world();await matchingPinned(w);w.DB.raw.exec("DELETE FROM room_reward_conflicts WHERE id='a-match'");   // lúc inspect chưa có hàng sổ
    const hash=(await dryRunId(w.DB,'a-match')).entries[0].grantHash,lines=[];
    const undo=w.after(/^DELETE FROM room_reward_quarantine/,()=>w.DB.raw.prepare(sql).run());
    const res=await applyUnpinRaw(w.DB,'a-match',{audit:auditTo(lines),confirmOutboxChecked:true,expectedGrantHash:hash});undo();
    assert.equal(res.status,'partial',label);assert.equal(res.applied,false);assert.match(res.cleanup,/dry-run --id a-match/,label);assert.equal(lines.at(-1).status,'partial');assert.ok(!lines.some(l=>l.status==='applied'));
  }
  // Không đổi gì: applied như cũ.
  const ok=world();await matchingPinned(ok);ok.DB.raw.exec("DELETE FROM room_reward_conflicts WHERE id='a-match'");assert.equal((await applyUnpin(ok.DB,'a-match',{audit:auditTo([])})).status,'applied');
});
await test('(S3 versions) another unresolved grant version for the same id appearing right after S2 (A.last_seen unchanged) blocks S3: partial, A is NOT resolved',async()=>{
  const w=world();await matchingPinned(w);const lastSeenA=w.ledger('a-match')[0].last_seen;
  const undo=w.after(/^DELETE FROM room_reward_quarantine/,()=>w.DB.raw.prepare("INSERT INTO room_reward_conflicts(id,grant_hash,reason,grant,first_seen,last_seen,resolved) VALUES('a-match','version-b','room-reward-receipt-mismatch','{\"id\":\"a-match\",\"other\":1}',5,5,0)").run());
  const res=await applyUnpin(w.DB,'a-match',{audit:auditTo([])});undo();
  assert.equal(res.status,'partial');assert.equal(res.applied,false);assert.deepEqual(res.changes,{receipt:1,quarantine:1,ledger:0});
  const rows=w.ledger('a-match');assert.equal(rows.length,2);assert.ok(rows.every(r=>r.resolved===0),'neither version is resolved');assert.equal(rows.find(r=>r.grant_hash!=='version-b').last_seen,lastSeenA,'A unchanged: only the versions guard stopped S3');
  assert.match(res.cleanup,/guard của S3 không khớp/);assert.match(res.cleanup,/KHÔNG khẳng định trạng thái hiện tại của sổ/);assert.doesNotMatch(res.cleanup,/giữ nguyên chưa resolved/,'no claim about the current state of the ledger');
});
await test('(outbox) a-unpin refuses --apply without --confirm-outbox-checked (nothing written, no audit line); with it the audit records the flag and operator',async()=>{
  const w=world();await matchingPinned(w);const before=w.dump(),lines=[];
  const h=(await dryRunId(w.DB,'a-match')).entries[0];for(const k of ['grantHash','quarantineHash','receiptHash'])assert.match(h[k],/^[0-9a-f]{64}$/,'dry-run prints '+k);
  await assert.rejects(()=>applyUnpinRaw(w.DB,'a-match',{audit:auditTo(lines),operator:'op1',expectedGrantHash:h.grantHash}),/--confirm-outbox-checked/,'hash alone is not enough');
  await assert.rejects(()=>applyUnpinRaw(w.DB,'a-match',{audit:auditTo(lines),operator:'op1',confirmOutboxChecked:true}),/--grant-hash/,'flag alone is not enough');
  await assert.rejects(()=>applyUnpinRaw(w.DB,'a-match',{audit:auditTo(lines),operator:'op1',confirmOutboxChecked:true,expectedGrantHash:'0'.repeat(64)}),/KHÔNG khớp/,'a different hash is refused');
  assert.equal(w.dump(),before);assert.deepEqual(lines,[],'refusals write nothing and leave no audit line');
  const errs=[];assert.equal(await main(['--apply','--id','a-match','--audit','x.jsonl'],{db:w.DB,err:s=>errs.push(s),log(){},append:l=>lines.push(l),noConfirm:true}),2);assert.match(errs.join('\n'),/--confirm-outbox-checked/);assert.equal(w.dump(),before);assert.deepEqual(lines,[]);
  const errs2=[];assert.equal(await main(['--apply','--id','a-match','--audit','x.jsonl','--confirm-outbox-checked'],{db:w.DB,err:s=>errs2.push(s),log(){},append:l=>lines.push(l),noConfirm:true}),2);assert.match(errs2.join('\n'),/--confirm-claim-cas-deployed/);assert.equal(w.dump(),before);
  const errs2b=[];assert.equal(await main(['--apply','--id','a-match','--audit','x.jsonl','--confirm-outbox-checked','--confirm-claim-cas-deployed'],{db:w.DB,err:s=>errs2b.push(s),log(){},append:l=>lines.push(l),noConfirm:true}),2);assert.match(errs2b.join('\n'),/--grant-hash/);assert.equal(w.dump(),before);
  const errs3=[];assert.equal(await main(['--apply','--id','a-match','--audit','x.jsonl','--confirm-outbox-checked','--confirm-claim-cas-deployed','--grant-hash','abc'],{db:w.DB,err:s=>errs3.push(s),log(){},append:l=>lines.push(l),noConfirm:true}),2);assert.match(errs3.join('\n'),/64 ký tự hex/);
  assert.match(h.note,new RegExp('--confirm-outbox-checked, --confirm-claim-cas-deployed, --grant-hash '+h.grantHash+', --receipt-hash <hash\\|none>, --quarantine-hash <hash\\|none> VÀ --target <token>'),'the dry-run tells the operator which flags and hash to pass');
  // Điều kiện tiên quyết claim CAS: thiếu --confirm-claim-cas-deployed -> từ chối (lớp apply nào cũng vậy), không ghi, không audit; thông điệp nêu rõ đó là lời xác nhận của người vận hành.
  const hh=await hashesOf(w.DB,'a-match');
  await assert.rejects(()=>applyUnpinStrict(w.DB,'a-match',{audit:auditTo(lines),confirmOutboxChecked:true,expectedGrantHash:hh.grantHash,expectedReceiptHash:hh.receiptHash,expectedQuarantineHash:hh.quarantineHash}),e=>/--confirm-claim-cas-deployed/.test(e.message)&&/KHÔNG kiểm chứng được bằng máy/.test(e.message)&&/wrangler deployments list/.test(e.message)&&/bản trước T09 hoặc T09 trước CAS/.test(e.message));
  assert.equal(w.dump(),before,'nothing written');assert.deepEqual(lines,[],'no audit line');
  const res=await applyUnpinRaw(w.DB,'a-match',{audit:auditTo(lines),operator:'op1',confirmOutboxChecked:true,expectedGrantHash:h.grantHash});
  assert.equal(res.status,'applied');assert.ok(lines.length>=2&&lines.every(l=>l.confirmOutboxChecked===true&&l.confirmClaimCasDeployed===true&&l.operator==='op1'&&l.grantHash===h.grantHash),'every audit line carries both confirmations, the operator and the grant hash');assert.equal(lines[0].quarantineHash,h.quarantineHash);assert.equal(lines[0].receiptHash,h.receiptHash);
  // Mọi lớp apply (kể cả resume / paid-cleanup / ledger-resume) đều cần cờ VÀ hash: chúng cũng gỡ quarantine/resolve sổ trong lúc outbox có thể đã đổi.
  const v=world();await matchingPinned(v);const undo=v.before(/^DELETE FROM room_reward_quarantine/,()=>{throw Object.assign(new Error('rejected'),{definite:true});});
  await assert.rejects(()=>applyUnpin(v.DB,'a-match',{audit:auditTo([])}));undo();
  const hv=(await dryRunId(v.DB,'a-match')).entries[0];assert.equal(hv.class,'a-unpin-resume');
  const dumpV=v.dump();await assert.rejects(()=>applyUnpinRaw(v.DB,'a-match',{audit:auditTo([]),confirmOutboxChecked:false,expectedGrantHash:hv.grantHash}),/a-unpin-resume.*--confirm-outbox-checked/s);
  await assert.rejects(()=>applyUnpinRaw(v.DB,'a-match',{audit:auditTo([]),confirmOutboxChecked:true}),/a-unpin-resume.*--grant-hash/s);assert.equal(v.dump(),dumpV);
  assert.equal((await applyUnpinRaw(v.DB,'a-match',{audit:auditTo([]),confirmOutboxChecked:true,expectedGrantHash:hv.grantHash})).status,'applied');
  // Thông điệp nói thẳng đây là xác nhận của người vận hành, nêu bằng chứng độc lập và đường thủ công khi không có.
  const note=(await dryRun((await (async()=>{const x=world();await matchingPinned(x);return x;})()).DB)).entries[0].note;
  assert.match(note,/lời xác nhận của người vận hành/);assert.match(note,/KHÔNG kiểm chứng được bằng máy/);assert.match(note,/không phân biệt phiên bản grant/);assert.match(note,/dump\/storage của Durable Object/);assert.match(note,/hồ sơ sự kiện sinh grant/);assert.match(note,/b-verify-manual/);
});
await test('(grant-hash) the confirmation is tied to one grant VERSION: after the dry-run the stored grant becomes version B -> refused, nothing written; the new hash is accepted',async()=>{
  const w=world();await matchingPinned(w);
  const a=(await dryRunId(w.DB,'a-match')).entries[0];
  // Sau dry-run, bản lưu bị thay bằng phiên bản B của cùng id (receipt cũng khớp B): hash của A không còn đúng.
  const gA=JSON.parse(w.DB.raw.prepare("SELECT payload FROM room_reward_quarantine WHERE id='a-match'").get().payload),gB={...gA,metadata:{dem:1}};
  w.DB.raw.prepare("UPDATE room_reward_quarantine SET payload=? WHERE id='a-match'").run(JSON.stringify(gB));
  w.DB.raw.prepare("UPDATE room_rewards SET payload=? WHERE id='a-match'").run(roomRewardPayload(gB));
  w.DB.raw.exec("DELETE FROM room_reward_conflicts WHERE id='a-match'");
  const before=w.dump(),lines=[];
  const b=(await dryRunId(w.DB,'a-match')).entries[0];assert.equal(b.class,'a-unpin');assert.notEqual(b.grantHash,a.grantHash);
  await assert.rejects(()=>applyUnpinRaw(w.DB,'a-match',{audit:auditTo(lines),confirmOutboxChecked:true,expectedGrantHash:a.grantHash}),e=>/KHÔNG khớp/.test(e.message)&&e.message.includes(b.grantHash));
  assert.equal(w.dump(),before,'not a single row changed');assert.deepEqual(lines,[],'no audit line either');
  assert.equal((await applyUnpinRaw(w.DB,'a-match',{audit:auditTo(lines),confirmOutboxChecked:true,expectedGrantHash:b.grantHash})).status,'applied');assert.equal(lines.at(-1).grantHash,b.grantHash);
});
await test('ledger-resume needs NO quarantine at all: receipt matching + a quarantine of another reason is b-verify-manual (report only), apply refused',async()=>{
  for(const claimed of [0,1]){
    const w=world();await matchingPinned(w);
    w.DB.raw.prepare('UPDATE room_rewards SET claimed=? WHERE id=?').run(claimed,'a-match');w.DB.raw.prepare("UPDATE room_reward_quarantine SET reason='owner-not-found' WHERE id='a-match'").run();
    const e=(await dryRunId(w.DB,'a-match')).entries[0];assert.equal(e.class,'b-verify-manual','claimed='+claimed);assert.equal(e.action,'verify-manual');assert.match(e.note,/owner-not-found/);
    const before=w.dump();await assert.rejects(()=>applyUnpin(w.DB,'a-match',{audit:auditTo([])}),/b-verify-manual/);assert.equal(w.dump(),before);
    // Không còn quarantine nào -> đúng lớp ledger-resume.
    w.DB.raw.exec("DELETE FROM room_reward_quarantine WHERE id='a-match'");assert.equal((await dryRunId(w.DB,'a-match')).entries[0].class,'ledger-resume','claimed='+claimed);
  }
});
await test('dry-run --id reads the id directly: after S2 committed and no ledger row exists the id is not in the conflict set but --id still shows receipt, quarantine, position and every ledger row',async()=>{
  const w=world();await roomRewardSchema(w.DB);w.receipt('x-gone',{payload:OK,claimed:0});
  assert.equal((await dryRun(w.DB)).count,0,'not in the conflict/quarantine set');
  const out=[];assert.equal(await main(['--id','x-gone'],{db:w.DB,log:s=>out.push(s),err(){}}),0);
  const report=JSON.parse(out[0]);assert.equal(report.mode,'dry-run-id');assert.equal(report.id,'x-gone');assert.equal(report.entries[0].receipt.claimed,0);assert.equal(report.entries[0].receipt.payload,OK);assert.equal(report.entries[0].quarantine,null);assert.deepEqual(report.ledgerRows,[]);
  // Mọi hàng sổ, kể cả đã resolved, và position.
  const p=world();await matchingPinned(p,'p-pos',BAD,{producer:PRODUCER,sequence:3},{producer:PRODUCER,sequence:3});
  assert.equal((await applyUnpin(p.DB,'p-pos',{audit:auditTo([])})).status,'applied');
  assert.equal((await dryRun(p.DB)).count,0,'resolved: not in the unresolved set any more');
  const r=await dryRunId(p.DB,'p-pos');assert.equal(r.ledgerRows.length,1);assert.equal(r.ledgerRows[0].resolved,true);assert.equal(r.entries[0].receipt.claimed,0);assert.deepEqual(r.position,{producer:PRODUCER,sequence:3});
  // Không chạm D1: dry-run --id không ghi gì.
  const before=p.dump();await dryRunId(p.DB,'p-pos');assert.equal(p.dump(),before);
});
await test('owner: a character that no longer exists blocks the unpin (dry-run b-verify-manual "owner mất"); deleted between inspect and S1 -> noop-guard; between S1 and S2 -> partial',async()=>{
  const a=world();await matchingPinned(a);a.DB.raw.exec('DELETE FROM characters');
  const e=(await dryRunId(a.DB,'a-match')).entries[0];assert.equal(e.class,'b-verify-manual');assert.equal(e.action,'verify-manual');assert.match(e.note,/owner mất/);assert.equal(e.owner.present,false);
  const beforeA=a.dump();await assert.rejects(()=>applyUnpin(a.DB,'a-match',{audit:auditTo([])}),/b-verify-manual/);assert.equal(a.dump(),beforeA,'refused: nothing written');
  // Xóa giữa inspect và S1: guard chủ sở hữu trong S1 làm nó thành no-op.
  const b=world();await matchingPinned(b);
  const undo=b.before(/^UPDATE room_rewards SET claimed=0/,()=>b.DB.raw.exec('DELETE FROM characters'));
  const linesB=[];const res=await applyUnpin(b.DB,'a-match',{audit:auditTo(linesB)});undo();
  assert.equal(res.status,'noop-guard');assert.equal(res.applied,false);assert.deepEqual(res.changes,{receipt:0,quarantine:null,ledger:null});
  assert.deepEqual(b.row('a-match'),{claimed:2,payload:OK},'the receipt stays pinned');assert.deepEqual(b.pins(),[['a-match','receipt-mismatch']]);assert.equal(b.ledger('a-match')[0].resolved,0);assert.equal(linesB.at(-1).status,'noop-guard');
  // Xóa giữa S1 và S2: S2 cũng guard chủ sở hữu -> partial, quarantine và sổ giữ nguyên.
  const c=world();await matchingPinned(c);
  const undo2=c.after(/^UPDATE room_rewards SET claimed=0/,()=>c.DB.raw.exec('DELETE FROM characters'));
  const res2=await applyUnpin(c.DB,'a-match',{audit:auditTo([])});undo2();
  assert.equal(res2.status,'partial');assert.equal(res2.applied,false);assert.deepEqual(c.pins(),[['a-match','receipt-mismatch']],'the quarantine keeps blocking the claim');assert.equal(c.ledger('a-match')[0].resolved,0);
  // Nhân vật thuộc user/slot khác không phải chủ sở hữu.
  const d=world();await matchingPinned(d);d.DB.raw.exec("UPDATE characters SET slot=1");
  assert.equal((await dryRunId(d.DB,'a-match')).entries[0].class,'b-verify-manual');
});
await test('applied is never reported while the ledger still has an unresolved row S3 did not handle: applied-ledger-pending, rerun (ledger-resume) closes it',async()=>{
  const w=world();await matchingPinned(w);
  const hash=(await dryRunId(w.DB,'a-match')).entries[0].grantHash,payload=w.DB.raw.prepare("SELECT payload FROM room_reward_quarantine WHERE id='a-match'").get().payload;
  w.DB.raw.exec("DELETE FROM room_reward_conflicts WHERE id='a-match'");   // lúc đọc chưa có hàng sổ
  // Publisher vừa ghi hàng sổ sau khi inspect nhưng trước khi apply kết thúc.
  const undo=w.after(/^DELETE FROM room_reward_quarantine/,()=>w.DB.raw.prepare("INSERT INTO room_reward_conflicts(id,grant_hash,reason,grant,first_seen,last_seen,resolved) VALUES('a-match',?,'room-reward-receipt-mismatch',?,5,5,0)").run(hash,payload));
  const lines=[];const res=await applyUnpinRaw(w.DB,'a-match',{audit:auditTo(lines),confirmOutboxChecked:true,expectedGrantHash:hash});undo();
  assert.equal(res.status,'applied-ledger-pending');assert.equal(res.applied,false);assert.deepEqual(res.ledgerUnresolved,[hash]);assert.match(res.cleanup,/VẪN MỞ/);assert.match(res.cleanup,/ledger-resume/);
  assert.equal(lines.at(-1).status,'applied-ledger-pending');assert.deepEqual(w.pins(),[]);assert.equal(w.ledger('a-match')[0].resolved,0);
  const e=(await dryRunId(w.DB,'a-match')).entries[0];assert.equal(e.class,'ledger-resume');
  const r2=await applyUnpin(w.DB,'a-match',{audit:auditTo([])});assert.equal(r2.status,'applied');assert.equal(w.ledger('a-match')[0].resolved,1);
  // CLI: không báo thành công (mã thoát 2).
  const x=world();await matchingPinned(x);const hx=(await dryRunId(x.DB,'a-match')).entries[0].grantHash,px=x.DB.raw.prepare("SELECT payload FROM room_reward_quarantine WHERE id='a-match'").get().payload;x.DB.raw.exec("DELETE FROM room_reward_conflicts WHERE id='a-match'");
  const undo3=x.after(/^DELETE FROM room_reward_quarantine/,()=>x.DB.raw.prepare("INSERT INTO room_reward_conflicts(id,grant_hash,reason,grant,first_seen,last_seen,resolved) VALUES('a-match',?,'room-reward-receipt-mismatch',?,5,5,0)").run(hx,px));
  assert.equal(await main(['--apply','--id','a-match','--audit','x.jsonl'],{db:x.DB,err(){},log(){},append(){}}),2);undo3();
});
await test('(S3 owner tuple) grant WITHOUT uid: renaming account A->B AND replacing the receipt by B\'s before S3 never lets S3 resolve — the re-read must keep the (user_id, slot, character_id) reconciled at inspect, and S3 guards that tuple itself',async()=>{
  const NOUID={uid:undefined,characterId:undefined};
  const mk=async()=>{const w=world();w.DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(2,'other','fixture','fixture'); INSERT INTO characters(user_id,slot,data) VALUES(2,0,'{\"name\":\"hero2\",\"lvl\":30,\"exp\":0}')");await matchingPinned(w,'a-match',BAD,NOUID);return w;};
  const c2=w=>w.DB.raw.prepare('SELECT id FROM characters WHERE user_id=2').get().id;
  const takeOver=w=>()=>{w.DB.raw.exec("UPDATE users SET ten='old' WHERE id=1; UPDATE users SET ten='ledger' WHERE id=2");w.DB.raw.prepare("UPDATE room_rewards SET user_id=2,character_id=? WHERE id='a-match'").run(c2(w));};
  // 1) Đổi đồng thời ánh xạ tài khoản và chủ receipt ngay sau S2: vị từ sản phẩm vẫn "khớp" (tên -> user 2, receipt của user 2) nhưng tuple đã đổi -> S3 KHÔNG được gửi.
  const a=await mk();const sent=[];const undoA=a.after(/^DELETE FROM room_reward_quarantine/,takeOver(a));
  const prepA=a.DB.prepare;a.DB.prepare=sql=>{const s=prepA(sql);if(!/^UPDATE room_reward_conflicts SET resolved=1/.test(sql))return s;const wr=st=>({...st,bind:(...x)=>wr(st.bind(...x)),run:async()=>{sent.push(1);return st.run();}});return wr(s);};   // cảm biến thuần: đếm S3 đã gửi (KHÔNG phải hook chen ngang)
  const linesA=[];const resA=await applyUnpin(a.DB,'a-match',{audit:auditTo(linesA)});a.DB.prepare=prepA;undoA();
  assert.equal(resA.status,'partial');assert.equal(resA.applied,false);assert.deepEqual(resA.changes,{receipt:1,quarantine:1,ledger:null});assert.equal(sent.length,0,'S3 was never sent');
  assert.equal(a.ledger('a-match')[0].resolved,0,'the ledger row stays unresolved');assert.match(resA.cleanup,/chủ sở hữu đã đối soát/);assert.ok(!linesA.some(l=>l.status==='applied'));
  // 2) Chỉ receipt bị thay (tên giữ nguyên) trước S3 ở lớp ledger-resume (S3 là lệnh ghi đầu tiên): đọc lại trước S3 đã sạch, chính S3 phải guard tuple -> 0 hàng.
  const b=await mk();b.DB.raw.exec("UPDATE room_rewards SET claimed=0 WHERE id='a-match'; DELETE FROM room_reward_quarantine WHERE id='a-match'");
  assert.equal((await dryRunId(b.DB,'a-match')).entries[0].class,'ledger-resume');
  const undoB=b.before(/^UPDATE room_reward_conflicts SET resolved=1/,()=>b.DB.raw.prepare("UPDATE room_rewards SET user_id=2,character_id=? WHERE id='a-match'").run(c2(b)));
  const resB=await applyUnpin(b.DB,'a-match',{audit:auditTo([])});undoB();assert.equal(resB.status,'partial');assert.equal(resB.changes.ledger,0);assert.match(resB.cleanup,/guard của S3 không khớp/);assert.equal(b.ledger('a-match')[0].resolved,0);
  // 3) Mức câu lệnh: cùng receipt đọc lại (của user 2), `owner` = tuple đã đối soát (user 1) -> 0 hàng; `owner` = tuple hiện tại -> 1 hàng (đối chứng).
  const c=await mk();c.DB.raw.exec("UPDATE room_rewards SET claimed=0 WHERE id='a-match'; DELETE FROM room_reward_quarantine WHERE id='a-match'");
  const sel=()=>({...c.DB.raw.prepare("SELECT *,CAST(exp AS TEXT) AS exp_sql FROM room_rewards WHERE id='a-match'").get()});
  const old=sel();c.DB.raw.prepare("UPDATE room_rewards SET user_id=2,character_id=? WHERE id='a-match'").run(c2(c));const cur=sel();
  const lr=c.DB.raw.prepare("SELECT grant_hash,last_seen,grant FROM room_reward_conflicts WHERE id='a-match'").get(),base={hash:lr.grant_hash,lastSeen:lr.last_seen,ownGrant:lr.grant};
  assert.equal((await resolveStatement(c.DB,'a-match',{receipt:cur,owner:old,...base}).run()).meta.changes,0,'tuple pinned to the reconciled owner');
  assert.equal((await resolveStatement(c.DB,'a-match',{receipt:cur,owner:cur,...base}).run()).meta.changes,1,'control: same statement with the current tuple resolves');
  // 4) Đối chứng đầu-cuối: không thay đổi gì -> applied.
  const d=await mk();assert.equal((await applyUnpin(d.DB,'a-match',{audit:auditTo([])})).status,'applied');
});
await test('(receipt/quarantine hash) apply requires --receipt-hash and --quarantine-hash (hex or none) matching the approved dry-run; receipt claimed 2->1 after dry-run is refused; the audit records all three hashes',async()=>{
  const w=world();await matchingPinned(w);const h=await hashesOf(w.DB,'a-match');assert.match(h.receiptHash,/^[0-9a-f]{64}$/);assert.match(h.quarantineHash,/^[0-9a-f]{64}$/);
  const dump=w.dump(),lines=[];const base={audit:auditTo(lines),confirmOutboxChecked:true,confirmClaimCasDeployed:true,expectedGrantHash:h.grantHash};
  await assert.rejects(()=>applyUnpinStrict(w.DB,'a-match',{...base}),/--receipt-hash/,'missing --receipt-hash');
  await assert.rejects(()=>applyUnpinStrict(w.DB,'a-match',{...base,expectedReceiptHash:h.receiptHash}),/--quarantine-hash/,'missing --quarantine-hash');
  await assert.rejects(()=>applyUnpinStrict(w.DB,'a-match',{...base,expectedReceiptHash:'0'.repeat(64),expectedQuarantineHash:h.quarantineHash}),/--receipt-hash .*KHÔNG khớp/);
  await assert.rejects(()=>applyUnpinStrict(w.DB,'a-match',{...base,expectedReceiptHash:h.receiptHash,expectedQuarantineHash:'none'}),/--quarantine-hash none KHÔNG khớp/,'none while a quarantine row exists');
  assert.equal(w.dump(),dump,'refusals write nothing');assert.equal(lines.length,0,'and leave no audit line');
  // receipt claimed 2 -> 1 sau dry-run (một lần apply khác / claim thật): hash receipt đổi -> từ chối, không ghi, không audit.
  w.DB.raw.exec("UPDATE room_rewards SET claimed=1 WHERE id='a-match'");const after=w.dump();
  await assert.rejects(()=>applyUnpinStrict(w.DB,'a-match',{...base,expectedReceiptHash:h.receiptHash,expectedQuarantineHash:h.quarantineHash}),/--receipt-hash .*KHÔNG khớp/);assert.equal(w.dump(),after);assert.equal(lines.length,0);
  // Lớp ledger-resume: quarantine vắng -> `none`; một hash cụ thể khi vắng bị từ chối.
  const r=world();await matchingPinned(r);r.DB.raw.exec("UPDATE room_rewards SET claimed=0 WHERE id='a-match'; DELETE FROM room_reward_quarantine WHERE id='a-match'");
  const hr=await hashesOf(r.DB,'a-match');assert.equal(hr.quarantineHash,'none');
  await assert.rejects(()=>applyUnpinStrict(r.DB,'a-match',{audit:auditTo([]),confirmOutboxChecked:true,confirmClaimCasDeployed:true,expectedGrantHash:hr.grantHash,expectedReceiptHash:hr.receiptHash,expectedQuarantineHash:h.quarantineHash}),/--quarantine-hash .*KHÔNG khớp/);
  const linesR=[];const resR=await applyUnpinStrict(r.DB,'a-match',{audit:auditTo(linesR),confirmOutboxChecked:true,confirmClaimCasDeployed:true,expectedGrantHash:hr.grantHash,expectedReceiptHash:hr.receiptHash,expectedQuarantineHash:'none'});
  assert.equal(resR.status,'applied');for(const l of linesR){assert.equal(l.grantHash,hr.grantHash);assert.equal(l.receiptHash,hr.receiptHash);assert.equal(l.quarantineHash??null,null);}
  // Audit đầy đủ ba hash ở dòng intent VÀ dòng kết quả (đường a-unpin).
  const a=world();await matchingPinned(a);const ha=await hashesOf(a.DB,'a-match'),linesA=[];assert.equal((await applyUnpin(a.DB,'a-match',{audit:auditTo(linesA)})).status,'applied');
  assert.deepEqual(linesA.map(l=>l.status),['intent','applied']);for(const l of linesA){assert.equal(l.grantHash,ha.grantHash);assert.equal(l.receiptHash,ha.receiptHash);assert.equal(l.quarantineHash,ha.quarantineHash);}
  // Tham số dòng lệnh: định dạng được kiểm; thiếu cờ qua main -> thoát 2, không ghi.
  assert.throws(()=>parseArgs(['--receipt-hash','xyz']),/64 ký tự hex hoặc `none`/);assert.throws(()=>parseArgs(['--quarantine-hash']),/64 ký tự hex hoặc `none`/);
  assert.equal(parseArgs(['--receipt-hash','none','--quarantine-hash',h.quarantineHash])['receipt-hash'],'none');
  const m=world();await matchingPinned(m);const dm=m.dump();
  assert.equal(await main(['--apply','--id','a-match','--audit','x.jsonl'],{db:m.DB,noHashes:true,err(){},log(){},append(){}}),2);assert.equal(m.dump(),dm,'main refuses without --receipt-hash/--quarantine-hash');
  assert.equal(await main(['--apply','--id','a-match','--audit','x.jsonl'],{db:m.DB,err(){},log(){},append(){}}),0,'with all flags from the dry-run: applied');
});
await test('(ledger row content) S1/S2/S3 also guard the ledger row\'s `grant` TEXT: changing it while (id, grant_hash, last_seen) stay the same blocks S1/S2 (pin stays) and S3 (not resolved)',async()=>{
  const tamper=w=>()=>w.DB.raw.exec("UPDATE room_reward_conflicts SET grant=grant||' ' WHERE id='a-match'");
  const mk=async()=>{const w=world();await matchingPinned(w);return w;};
  const keyBefore=w=>JSON.stringify(w.DB.raw.prepare("SELECT id,grant_hash,last_seen,resolved FROM room_reward_conflicts WHERE id='a-match'").get());
  const a=await mk();const kA=keyBefore(a);const undoA=a.before(/^UPDATE room_rewards SET claimed=0/,tamper(a));
  const resA=await applyUnpin(a.DB,'a-match',{audit:auditTo([])});undoA();assert.equal(resA.status,'noop-guard');assert.equal(a.row('a-match').claimed,2);assert.equal(a.pins().length,1);assert.equal(keyBefore(a),kA,'same key, only the text differs');
  const b=await mk();const undoB=b.after(/^UPDATE room_rewards SET claimed=0/,tamper(b));
  const resB=await applyUnpin(b.DB,'a-match',{audit:auditTo([])});undoB();assert.equal(resB.status,'partial');assert.deepEqual(resB.changes,{receipt:1,quarantine:0,ledger:null});assert.equal(b.pins().length,1,'S2 did not delete the pin');
  const c=await mk();const undoC=c.after(/^DELETE FROM room_reward_quarantine/,tamper(c));
  const resC=await applyUnpin(c.DB,'a-match',{audit:auditTo([])});undoC();assert.equal(resC.status,'partial');assert.equal(resC.changes.ledger,0);assert.match(resC.cleanup,/guard của S3 không khớp/);assert.equal(c.ledger('a-match')[0].resolved,0,'S3 did not resolve');
  const d=await mk();assert.equal((await applyUnpin(d.DB,'a-match',{audit:auditTo([])})).status,'applied');assert.equal(d.ledger('a-match')[0].resolved,1);
});
await test('(claim CAS) claimRoomRewards claims by the CONTENT it read (both the realm and the plain UPDATE): a receipt changed between the read and the batch rolls the whole batch back and the player gets nothing of the old content',async()=>{
  const B='{"kind":"qcKq","tin":[],"note":"B"}',heroData=JSON.stringify({name:'hero',lvl:30,exp:0,gold:0,bag:[],equip:{},viTri:{z:319,x:100,y:100}});
  // Mô phỏng: receipt đọc ở dạng A; trước khi batch chạy nội dung bị sửa (và ghim/gỡ ghim) -> hook chạy NGAY TRƯỚC batch có UPDATE claim.
  const setup=async(realm)=>{
    const w=world();await roomRewardSchema(w.DB);w.DB.raw.prepare("UPDATE characters SET data=? WHERE user_id=1 AND slot=0").run(heroData);w.receipt('c1',{payload:OK,exp:7});
    const env=envNT({DB:w.DB,REALM_COMPAT:'1',...(realm?{REALM_ID:'ctc'}:{})});
    const hooked=[];const batch=w.DB.batch;
    const hookBatch=hook=>{w.DB.batch=async cmds=>{if(cmds.some(c=>/^UPDATE room_rewards SET claimed = 1\b/.test(c._sql))){hooked.push(1);hook();}return batch(cmds);};};
    const unhook=()=>{w.DB.batch=batch;};
    const heroExp=()=>JSON.parse(w.DB.raw.prepare("SELECT data FROM characters WHERE user_id=1 AND slot=0").get().data).exp;
    return {w,env,hooked,hookBatch,unhook,heroExp,claim:()=>claimRoomRewards(env,1,0),receiptRow:()=>({...w.DB.raw.prepare("SELECT claimed,payload,exp,zone FROM room_rewards WHERE id='c1'").get()})};
  };
  for(const realm of [false,true]){
    const tag=realm?'realm':'plain';
    // Đối chứng: không đổi gì -> nhận đúng, claimed=1.
    const n=await setup(realm);const resN=await n.claim();assert.ok(resN?.output?.qcKq,tag+': normal claim returns the reward');assert.equal(n.receiptRow().claimed,1);assert.ok(n.heroExp()>0,tag+': character credited');
    // Payload bị sửa thành B giữa lần đọc và batch (kể cả ghim + sửa + gỡ ghim: kết quả cuối chỉ còn B, không quarantine) -> rollback, vẫn claimed=0 đúng B.
    const a=await setup(realm);a.hookBatch(()=>{a.w.DB.raw.prepare("INSERT INTO room_reward_quarantine(id,reason,payload) VALUES('c1','receipt-mismatch','{}')").run();a.w.DB.raw.prepare("UPDATE room_rewards SET payload=? WHERE id='c1'").run(B);a.w.DB.raw.exec("DELETE FROM room_reward_quarantine WHERE id='c1'");});
    await assert.rejects(a.claim(),/xung-dot/,tag+': the batch is rolled back (changes() guard)');a.unhook();assert.equal(a.hooked.length,1,tag+': the hook ran');
    assert.deepEqual(a.receiptRow(),{claimed:0,payload:B,exp:7,zone:319},tag+': receipt untouched, still B');assert.equal(a.heroExp(),0,tag+': nothing credited');
    // Chỉ exp hoặc chỉ zone đổi (payload giữ nguyên) -> cũng rollback.
    for(const [col,val] of [['exp',9],['zone',318]]){
      const x=await setup(realm);x.hookBatch(()=>x.w.DB.raw.prepare(`UPDATE room_rewards SET ${col}=? WHERE id='c1'`).run(val));
      await assert.rejects(x.claim(),/xung-dot/,tag+': '+col+' changed');x.unhook();assert.equal(x.hooked.length,1);assert.equal(x.receiptRow().claimed,0);assert.equal(x.heroExp(),0);assert.equal(x.receiptRow()[col],val);
    }
    // Hook chạy nhưng không đổi gì (đối chứng cho hook): vẫn nhận đúng.
    const k=await setup(realm);k.hookBatch(()=>{});const resK=await k.claim();k.unhook();assert.equal(k.hooked.length,1);assert.ok(resK?.output?.qcKq);assert.equal(k.receiptRow().claimed,1);
  }
});
await test('(ledger row integrity) a ledger row whose grant_hash is NOT the hash recomputed from its own `grant` column (key of A, content B; or unreadable) is ledger-row-corrupt: b-verify-manual, apply refused, nothing written',async()=>{
  const mk=async()=>{const w=world();await matchingPinned(w);return w;};
  const B=(w)=>JSON.stringify(w.grant('a-match',8));
  // Khóa hash của A, nội dung grant B (quarantine vẫn chứa A): trước đây có thể gỡ ghim A rồi đóng hàng chứa B.
  const a=await mk();const okEntry=(await dryRunId(a.DB,'a-match')).entries[0];assert.equal(okEntry.class,'a-unpin');assert.deepEqual(okEntry.versions.map(v=>v.hashOk),[true]);
  a.DB.raw.prepare("UPDATE room_reward_conflicts SET grant=? WHERE id='a-match'").run(B(a));
  const eA=(await dryRunId(a.DB,'a-match')).entries[0];assert.equal(eA.class,'b-verify-manual');assert.equal(eA.action,'verify-manual');assert.equal(eA.reason,'ledger-row-corrupt');assert.match(eA.note,/^ledger-row-corrupt:/);assert.deepEqual(eA.versions.map(v=>v.hashOk),[false]);
  const dumpA=a.dump(),linesA=[];await assert.rejects(()=>applyUnpinStrict(a.DB,'a-match',{audit:auditTo(linesA),confirmOutboxChecked:true,expectedGrantHash:eA.grantHash,expectedReceiptHash:eA.receiptHash,expectedQuarantineHash:eA.quarantineHash}),/thuộc loại b-verify-manual/);assert.equal(a.dump(),dumpA,'nothing written');assert.equal(linesA.length,0,'no audit line');
  assert.equal(await main(['--apply','--id','a-match','--audit','x.jsonl'],{db:a.DB,err(){},log(){},append(){}}),2);assert.equal(a.dump(),dumpA);
  // Toàn bộ dry-run (không --id) cũng báo b-verify-manual cho id đó.
  assert.equal((await dryRun(a.DB)).entries.find(e=>e.id==='a-match').reason,'ledger-row-corrupt');
  // Cột grant không đọc được -> cũng hỏng.
  const b=await mk();b.DB.raw.prepare("UPDATE room_reward_conflicts SET grant='not json' WHERE id='a-match'").run();
  const eB=(await dryRunId(b.DB,'a-match')).entries[0];assert.equal(eB.class,'b-verify-manual');assert.equal(eB.reason,'ledger-row-corrupt','the quarantine is readable but the ledger row is not');assert.notEqual(eB.action,'unpin');
  const dumpB=b.dump();await assert.rejects(()=>applyUnpinStrict(b.DB,'a-match',{audit:auditTo([]),confirmOutboxChecked:true,expectedGrantHash:eB.grantHash??'0'.repeat(64),expectedReceiptHash:eB.receiptHash??'none',expectedQuarantineHash:eB.quarantineHash??'none'}),/refuse/);assert.equal(b.dump(),dumpB);
  // Hàng hỏng ở phiên bản KHÁC (không phải hàng cùng khóa): vẫn không tin sổ của id.
  const c=await mk();c.DB.raw.prepare("INSERT INTO room_reward_conflicts(id,grant_hash,reason,grant,first_seen,last_seen,resolved) VALUES('a-match','f'||substr(hex(randomblob(32)),1,63),'x',?,1,1,0)").run(B(c));
  const eC=(await dryRunId(c.DB,'a-match')).entries[0];assert.equal(eC.class,'b-verify-manual');assert.equal(eC.reason,'ledger-row-corrupt');
  // Hàng đã resolved không được xét; đối chứng không hỏng -> applied.
  const d=await mk();d.DB.raw.prepare("INSERT INTO room_reward_conflicts(id,grant_hash,reason,grant,first_seen,last_seen,resolved) VALUES('a-match','old','x','{}',1,1,1)").run();
  assert.equal((await applyUnpin(d.DB,'a-match',{audit:auditTo([])})).status,'applied');
});
await test('(audit phases) read phases are told apart from write phases: a rejected SELECT before S3 never says "S3 rejected", and a rejected final SELECT after writes is unknown-result ("written, not verified"), never a plain error',async()=>{
  const rejected=()=>Object.assign(new Error('D1 rejected the SELECT'),{definite:true});
  const mk=async()=>{const w=world();await matchingPinned(w);return w;};
  const toLedgerResume=w=>w.DB.raw.exec("UPDATE room_rewards SET claimed=0 WHERE id='a-match'; DELETE FROM room_reward_quarantine WHERE id='a-match'");
  const run=async(w,lines)=>{const h=await hashesOf(w.DB,'a-match');return applyUnpinStrict(w.DB,'a-match',{audit:auditTo(lines),confirmOutboxChecked:true,confirmClaimCasDeployed:true,expectedGrantHash:h.grantHash,expectedReceiptHash:h.receiptHash,expectedQuarantineHash:h.quarantineHash}).then(()=>null,e=>e);};
  // (a) a-unpin: S1, S2 đã chạy, SELECT đọc lại trước S3 bị từ chối -> S3 chưa gửi, unknown-result.
  const a=await mk();let armA=false;const u1=a.after(/^DELETE FROM room_reward_quarantine/,()=>{armA=true;});
  const u2=a.beforeRead(/AS rid/,sql=>{if(armA&&!/ledger_table_present/.test(sql)){armA=false;throw rejected();}});
  const linesA=[];const eA=await run(a,linesA);u2();u1();
  assert.ok(eA,'the read failure stops the chain');assert.equal(eA.auditStatus,'unknown-result');assert.match(eA.cleanup,/S3 CHƯA được gửi/);assert.match(eA.cleanup,/CHƯA xác minh/);assert.doesNotMatch(eA.cleanup,/S3 bị D1 từ chối/);
  assert.equal(linesA.at(-1).status,'unknown-result');assert.deepEqual(linesA.at(-1).changes,{receipt:1,quarantine:1,ledger:null});assert.equal(a.ledger('a-match')[0].resolved,0,'S3 was not sent');
  // (b) a-unpin: S3 đã resolve, SELECT cuối bị từ chối -> đã ghi, chưa xác minh (không `error`, không `applied`).
  const b=await mk();let armB=false;const u3=b.after(/^UPDATE room_reward_conflicts SET resolved=1/,()=>{armB=true;});
  const u4=b.beforeRead(/ledger_table_present/,()=>{if(armB){armB=false;throw rejected();}});
  const linesB=[];const eB=await run(b,linesB);u4();u3();
  assert.equal(eB.auditStatus,'unknown-result');assert.match(eB.cleanup,/đã ghi, CHƯA xác minh/);assert.equal(linesB.at(-1).status,'unknown-result');assert.deepEqual(linesB.at(-1).changes,{receipt:1,quarantine:1,ledger:1});assert.equal(b.ledger('a-match')[0].resolved,1,'S3 committed');
  // (c) ledger-resume (không có S1/S2; trước đây changes.receipt=null làm lỗi SELECT cuối bị ghi `error` dù S3 đã commit).
  const c=await mk();toLedgerResume(c);let armC=false;const u5=c.after(/^UPDATE room_reward_conflicts SET resolved=1/,()=>{armC=true;});
  const u6=c.beforeRead(/ledger_table_present/,()=>{if(armC){armC=false;throw rejected();}});
  const linesC=[];const eC=await run(c,linesC);u6();u5();
  assert.equal(eC.auditStatus,'unknown-result');assert.notEqual(linesC.at(-1).status,'error');assert.deepEqual(linesC.at(-1).changes,{receipt:null,quarantine:null,ledger:1});assert.match(eC.cleanup,/đã gửi S3/);
  // (d) ledger-resume: SELECT đọc lại trước S3 bị từ chối TRƯỚC mọi lệnh ghi (settlement thứ 3: 1 = dry-run lấy hash, 2 = inspect của apply) -> `error`, không có gì đổi.
  const d=await mk();toLedgerResume(d);let nRead=0;const u7=d.beforeRead(/AS rid/,sql=>{if(/ledger_table_present/.test(sql))return;if(++nRead===3)throw rejected();});
  const linesD=[];const dumpD=d.dump();const eD=await run(d,linesD);u7();
  assert.equal(eD.auditStatus,'error');assert.match(eD.cleanup,/TRƯỚC khi gửi bất kỳ lệnh ghi nào/);assert.deepEqual(linesD.at(-1).changes,{receipt:null,quarantine:null,ledger:null});assert.equal(d.dump(),dumpD,'nothing was written');
  // (e) S3 là lệnh ghi bị D1 từ chối xác định: vẫn báo đúng "bước S3 bị D1 từ chối" (applied-ledger-pending).
  const e=await mk();const u8=e.before(/^UPDATE room_reward_conflicts SET resolved=1/,()=>{throw rejected();});
  const linesE=[];const eE=await run(e,linesE);u8();
  assert.equal(eE.auditStatus,'applied-ledger-pending');assert.match(eE.cleanup,/bước S3 bị D1 từ chối/);assert.equal(linesE.at(-1).status,'applied-ledger-pending');assert.deepEqual(linesE.at(-1).changes,{receipt:1,quarantine:1,ledger:null});
});
await test('(final snapshot, one SELECT) the final check for a grant WITHOUT uid/characterId matches the receipt from the data INSIDE the snapshot: exactly ONE SELECT after the last write, no owner lookup outside it; the same outcomes as the product predicate',async()=>{
  const SHAPES=[['no uid, no characterId',{uid:undefined,characterId:undefined}],['no uid, characterId present',{uid:undefined}],['uid present, no characterId',{characterId:undefined}],['uid and characterId present',{}]];
  for(const [label,over] of SHAPES){
    // (1) Không có hàng sổ cùng hash (không có S3): SAU S2 chỉ còn ĐÚNG MỘT câu SELECT (snapshot); đếm MỌI câu SELECT, không chỉ câu chứa ledger_table_present.
    const a=world();await matchingPinned(a,'a-match',BAD,over);a.DB.raw.exec("DELETE FROM room_reward_conflicts WHERE id='a-match'");
    let armed=false,n=0;const sqls=[];const u1=a.after(/^DELETE FROM room_reward_quarantine/,()=>{armed=true;});const u2=a.beforeRead(/^SELECT/,sql=>{if(armed){n++;sqls.push(sql.slice(0,40));}});
    const resA=await applyUnpin(a.DB,'a-match',{audit:auditTo([])});u2();u1();
    assert.equal(resA.status,'applied',label);assert.equal(n,1,label+': exactly one SELECT after S2 ('+sqls.join(' | ')+')');assert.match(sqls[0],/AS rid/);
    // (2) Có S3: sau lệnh ghi CUỐI (S3) chỉ còn đúng một SELECT.
    const b=world();await matchingPinned(b,'a-match',BAD,over);let armB=false,nB=0;const u3=b.after(/^UPDATE room_reward_conflicts SET resolved=1/,()=>{armB=true;});const u4=b.beforeRead(/^SELECT/,()=>{if(armB)nB++;});
    const resB=await applyUnpin(b.DB,'a-match',{audit:auditTo([])});u4();u3();assert.equal(resB.status,'applied',label);assert.equal(nB,1,label+': exactly one SELECT after S3');
  }
  // Kết quả giống vị từ sản phẩm khi trạng thái lệch SAU S2 (grant không uid): receipt bị thay payload -> partial; receipt chuyển cho user khác kèm tên tài khoản chuyển theo -> partial; tên đổi không kèm receipt -> partial có lý do về tên.
  const NOUID={uid:undefined,characterId:undefined};
  const mkU=async()=>{const w=world();w.DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(2,'other','fixture','fixture'); INSERT INTO characters(user_id,slot,data) VALUES(2,0,'{\"name\":\"hero2\",\"lvl\":30,\"exp\":0}')");await matchingPinned(w,'a-match',BAD,NOUID);w.DB.raw.exec("DELETE FROM room_reward_conflicts WHERE id='a-match'");return w;};
  for(const [label,sql,re] of [['payload changed',"UPDATE room_rewards SET payload='{\"kind\":\"qcKq\",\"tin\":[],\"x\":2}' WHERE id='a-match'",/receipt không còn khớp grant/],['account renamed',"UPDATE users SET ten='someone' WHERE id=1",/tên tài khoản của grant không còn ánh xạ/],['receipt handed to another user together with the account name',"UPDATE users SET ten='old' WHERE id=1; UPDATE users SET ten='ledger' WHERE id=2; UPDATE room_rewards SET user_id=2,character_id=(SELECT id FROM characters WHERE user_id=2) WHERE id='a-match'",/chủ sở hữu/],['owner character deleted',"DELETE FROM characters WHERE user_id=1",/chủ sở hữu|receipt không còn khớp/]]){
    const w=await mkU();const u=w.after(/^DELETE FROM room_reward_quarantine/,()=>w.DB.raw.exec(sql));const res=await applyUnpin(w.DB,'a-match',{audit:auditTo([])});u();
    assert.equal(res.status,'partial',label);assert.match(res.cleanup,re,label);
  }
});
await test('(precheck refused) the config re-read before a write refuses it BEFORE it is sent: the audit says that write was NOT sent (precheck-refused), never "rejected by D1"; the ledger row stays unresolved',async()=>{
  const run=async(config,w)=>{
    const calls=[],errs=[],audit=[],spawn=fakeWrangler(w,calls),readCalls=[];
    const code=await main(['--config','wr.toml','--db','d1','--remote','--apply','--id','a-match','--audit','a.jsonl','--target','remote:'+STG],{err:s=>errs.push(s),log(){},spawn,platform:'linux',append:l=>audit.push(l),hashDb:w.DB,readConfig:()=>{readCalls.push(1);return config(readCalls.length);}});
    return {code,calls,errs,audit,readCalls};
  };
  const writes=calls=>calls.filter(c=>!/^SELECT/i.test(c.args[c.args.indexOf('--command')+1]));
  // UUID đổi ngay trước S3 (lần đọc config thứ 1 = khóa đích, 2 = trước S1, 3 = trước S2, 4 = trước S3).
  const w=world();await matchingPinned(w);const r=await run(n=>n<=3?cfgFor('d1',STG):cfgFor('d1',PRD),w);
  assert.equal(r.code,2);assert.equal(r.readCalls.length,4,'the config was re-read before each of S1, S2, S3');
  assert.equal(writes(r.calls).length,2,'only S1 and S2 reached wrangler');
  const last=r.audit.at(-1);assert.equal(last.status,'partial');assert.equal(last.precheckRefused,'S3');assert.deepEqual(last.changes,{receipt:1,quarantine:1,ledger:null});
  assert.match(last.cleanup,/precheck-refused: S3 CHƯA được gửi/);assert.match(last.cleanup,/đã gửi S1, S2/);assert.doesNotMatch(last.cleanup,/bị D1 từ chối/);assert.doesNotMatch(last.cleanup,/applied-ledger-pending/);
  assert.equal(w.ledger('a-match')[0].resolved,0,'the ledger row is not resolved');assert.match(r.errs.join('\n'),/precheck-refused: S3 CHƯA được gửi/);
  // Trước S1: chưa gửi lệnh ghi nào -> error, precheckRefused S1.
  const w1=world();await matchingPinned(w1);const dump1=w1.dump();const r1=await run(n=>n===1?cfgFor('d1',STG):cfgFor('d1',PRD),w1);
  assert.equal(r1.code,2);assert.equal(writes(r1.calls).length,0);assert.equal(w1.dump(),dump1);const l1=r1.audit.at(-1);assert.equal(l1.status,'error');assert.equal(l1.precheckRefused,'S1');assert.match(l1.cleanup,/precheck-refused: S1 CHƯA được gửi/);
  // Trước S2: S1 đã gửi, S2 chưa.
  const w2=world();await matchingPinned(w2);const r2=await run(n=>n<=2?cfgFor('d1',STG):cfgFor('d1',PRD),w2);
  assert.equal(writes(r2.calls).length,1);const l2=r2.audit.at(-1);assert.equal(l2.status,'partial');assert.equal(l2.precheckRefused,'S2');assert.deepEqual(l2.changes,{receipt:1,quarantine:null,ledger:null});assert.match(l2.cleanup,/precheck-refused: S2 CHƯA được gửi/);
  // Đối chứng: phản hồi D1 từ chối xác định S3 (lệnh ĐÃ gửi) vẫn là "bị D1 từ chối" và KHÔNG có precheckRefused (xem test '(audit phases)' (e)).
});
await test('(claim CAS prerequisite) every --apply needs --confirm-claim-cas-deployed (operator attestation): without it nothing is written, no audit line, exit 2; the audit stores the flag',async()=>{
  const w=world();await matchingPinned(w);const before=w.dump(),errs=[],audit=[];
  assert.equal(await main(['--apply','--id','a-match','--audit','x.jsonl'],{db:w.DB,noClaimCas:true,err:s=>errs.push(s),log(){},append:l=>audit.push(l)}),2);
  assert.match(errs.join('\n'),/--confirm-claim-cas-deployed/);assert.match(errs.join('\n'),/KHÔNG kiểm chứng được bằng máy/);assert.match(errs.join('\n'),/wrangler deployments list/);assert.match(errs.join('\n'),/bản trước T09 hoặc T09 trước CAS/);
  assert.equal(w.dump(),before,'nothing written');assert.deepEqual(audit,[],'no audit line');
  // Mọi lớp apply: ledger-resume cũng bị chặn khi thiếu cờ.
  const r=world();await matchingPinned(r);r.DB.raw.exec("UPDATE room_rewards SET claimed=0 WHERE id='a-match'; DELETE FROM room_reward_quarantine WHERE id='a-match'");const hr=await hashesOf(r.DB,'a-match'),dumpR=r.dump();
  await assert.rejects(()=>applyUnpinStrict(r.DB,'a-match',{audit:auditTo([]),confirmOutboxChecked:true,expectedGrantHash:hr.grantHash,expectedReceiptHash:hr.receiptHash,expectedQuarantineHash:hr.quarantineHash}),/--confirm-claim-cas-deployed/);assert.equal(r.dump(),dumpR);
  // Có cờ: applied và audit (intent + kết quả) lưu cờ.
  const ok=world();await matchingPinned(ok);const okAudit=[];assert.equal(await main(['--apply','--id','a-match','--audit','x.jsonl'],{db:ok.DB,err(){},log(){},append:l=>okAudit.push(l)}),0);
  assert.ok(okAudit.length>=2&&okAudit.every(l=>l.confirmClaimCasDeployed===true));
});
await test('adapter: literals round-trip quotes and NUL; inlining rejects arity mismatches; batch is not offered',async()=>{
  assert.equal(inlineSql("SELECT ? AS a,'?' AS b,?",['x',null]),"SELECT CAST(x'78' AS TEXT) AS a,'?' AS b,NULL");
  assert.throws(()=>inlineSql('SELECT ?',[]),/thiếu/);assert.throws(()=>inlineSql('SELECT 1',[1]),/thừa/);
  const w=world(),db=wranglerDb(async text=>[{results:w.DB.raw.prepare(text).all().map(r=>({...r}))}]);
  assert.equal((await db.prepare('SELECT length(CAST(? AS BLOB)) AS n').bind('a\u0000b\'c').first()).n,5,'raw NUL and quote survive inlining');
  await assert.rejects(()=>db.batch([]),/batch không được hỗ trợ/);
});
await test('(T09-B13 c1) receiptHash covers the position row: a row that appears after the approved dry-run makes apply refuse with the old hash',async()=>{
  const g={producer:PRODUCER,sequence:3};
  const w=world();await matchingPinned(w,'p-late',BAD,g);   // grant có position, receipt chưa có hàng position
  const old=await hashesOf(w.DB,'p-late');
  w.DB.raw.prepare('INSERT INTO room_reward_positions(receipt_id,producer,sequence,published_at) VALUES(?,?,?,1)').run('p-late',g.producer,g.sequence);
  const cur=await hashesOf(w.DB,'p-late');assert.notEqual(cur.receiptHash,old.receiptHash,'position row is part of receiptHash');
  const before=w.dump(),lines=[];
  await assert.rejects(()=>applyUnpinStrict(w.DB,'p-late',{audit:auditTo(lines),confirmOutboxChecked:true,confirmClaimCasDeployed:true,expectedGrantHash:old.grantHash,expectedReceiptHash:old.receiptHash,expectedQuarantineHash:old.quarantineHash}),/--receipt-hash .*KHÔNG khớp/);
  assert.equal(w.dump(),before,'nothing written');assert.equal(lines.length,0);
  assert.equal((await applyUnpinStrict(w.DB,'p-late',{audit:auditTo([]),confirmOutboxChecked:true,confirmClaimCasDeployed:true,expectedGrantHash:cur.grantHash,expectedReceiptHash:cur.receiptHash,expectedQuarantineHash:cur.quarantineHash})).status,'applied');
});
await test('(T09-B13 c3) a --local target token carries the persist-to state store; another store or an untagged token is refused',async()=>{
  const a=await localStateTag('one/wr.toml'),b=await localStateTag('two/wr.toml');
  assert.match(a,/^[0-9a-f]{12}$/);assert.notEqual(a,b,'different state stores give different tags');
  assert.equal(parseArgs(['--target','local:'+STG+'@'+a]).target,'local:'+STG+'@'+a);
  assert.throws(()=>parseArgs(['--target','remote:'+STG+'@'+a]),/--target cần dạng/,'remote has no state store');
  const w=world();await matchingPinned(w);const out=[],errs=[],audit=[];
  const deps={err:e=>errs.push(e),log:x=>out.push(x),spawn:fakeWrangler(w,[]),platform:'linux',hashDb:w.DB,readConfig:()=>cfgFor('d1',STG),append:l=>audit.push(l)};
  assert.equal(await main(['--config','wr.toml','--db','d1','--local','--id','a-match'],deps),0);
  const token=JSON.parse(out[0]).target.token;assert.equal(token,'local:'+STG+'@'+await localStateTag('wr.toml'));
  const before=w.dump();
  for(const bad of ['local:'+STG,'local:'+STG+'@'+b]){errs.length=0;assert.equal(await main(['--config','wr.toml','--db','d1','--local','--apply','--id','a-match','--audit','a.jsonl','--target',bad],deps),2,bad);assert.match(errs.join('\n'),/KHÔNG khớp đích thực tế/);}
  assert.equal(w.dump(),before);assert.equal(audit.length,0);
});
await test('(T09-B13 c4) an unreadable ledger row with no pin is exported by --evidence with the raw column text',async()=>{
  const w=world();await roomRewardSchema(w.DB);
  w.DB.raw.prepare("INSERT INTO room_reward_conflicts(id,grant_hash,reason,grant,first_seen,last_seen,resolved) VALUES('bad-json',?,?,?,1,1,0)").run('0'.repeat(64),'room-reward-receipt-mismatch','{not json');
  const report=await dryRunId(w.DB,'bad-json'),e=report.entries[0];
  assert.equal(e.class,'grant-unreadable');
  const lines=evidenceLines(report);assert.equal(lines.length,1,'the unreadable id is not dropped from --evidence');
  const rec=JSON.parse(lines[0]);assert.equal(rec.id,'bad-json');assert.equal(rec.versions[0].raw,'{not json');
  const recQ=JSON.parse(evidenceLines({entries:[{class:'grant-unreadable',id:'q-cut',quarantine:{reason:'room-reward-receipt-mismatch',payload:'{cut'}}]})[0]);
  assert.equal(recQ.quarantine.reason,'room-reward-receipt-mismatch','concern 4 must also export the raw quarantine payload');
  assert.equal(recQ.quarantine.payload,'{cut');
});
await test('(T09-B13 c5) a failing post-operation audit does not mask the D1 outcome',async()=>{
  const w=world();await matchingPinned(w);const h=await hashesOf(w.DB,'a-match');
  const flaky=line=>{if(line.status!=='intent')throw new Error('disk full');};
  const res=await applyUnpinStrict(w.DB,'a-match',{audit:flaky,confirmOutboxChecked:true,confirmClaimCasDeployed:true,expectedGrantHash:h.grantHash,expectedReceiptHash:h.receiptHash,expectedQuarantineHash:h.quarantineHash});
  assert.equal(res.status,'applied');assert.equal(res.applied,true);assert.equal(res.auditError,'disk full');assert.equal(w.row('a-match').claimed,0,'the write really happened');
  const x=world();await matchingPinned(x);const hx=await hashesOf(x.DB,'a-match');
  const undo=x.after(/^DELETE FROM room_reward_quarantine/,()=>{throw new Error('connection lost');});
  const err=await applyUnpinStrict(x.DB,'a-match',{audit:flaky,confirmOutboxChecked:true,confirmClaimCasDeployed:true,expectedGrantHash:hx.grantHash,expectedReceiptHash:hx.receiptHash,expectedQuarantineHash:hx.quarantineHash}).then(()=>null,e=>e);undo();
  assert.ok(err);assert.equal(err.auditStatus,'unknown-result','the audit failure does not change the classification');assert.equal(err.auditError,'disk full');assert.match(err.cleanup,/ghi audit kết quả thất bại/);
  const y2=world();await matchingPinned(y2);const hy=await hashesOf(y2.DB,'a-match');
  const code=await main(['--apply','--id','a-match','--audit','a.jsonl'],{db:y2.DB,hashDb:y2.DB,append:flaky,err(){},log(){}});
  assert.equal(code,3,'exit code 3 when the D1 write applied but the post-operation audit failed');
  assert.equal(y2.row('a-match').claimed,0,'the write really happened');
  const xb=world();await matchingPinned(xb);const undob=xb.after(/^DELETE FROM room_reward_quarantine/,()=>{throw new Error('connection lost');});
  const codeb=await main(['--apply','--id','a-match','--audit','a.jsonl'],{db:xb.DB,hashDb:xb.DB,append:flaky,err(){},log(){}});undob();
  assert.equal(codeb,3,'a throw path (unknown-result) that already sent a write plus an audit failure is also 3, never 2');
  const z=world();await matchingPinned(z);const hz=await hashesOf(z.DB,'a-match');
  const res2=await applyUnpinStrict(z.DB,'a-match',{audit:line=>{if(line.status!=='intent')throw 'boom';},confirmOutboxChecked:true,confirmClaimCasDeployed:true,expectedGrantHash:hz.grantHash,expectedReceiptHash:hz.receiptHash,expectedQuarantineHash:hz.quarantineHash});
  assert.equal(res2.auditError,'boom','a non-Error thrown by the audit callback still surfaces as auditError');
});
await test('(T09-B13 c5c) exit code 3 covers every branch that wrote D1, not only applied (paid-cleanup, applied-ledger-pending)',async()=>{
  assert.equal(exitCodeFor({applied:true,changes:{}}),0,'applied without audit failure is 0');
  assert.equal(exitCodeFor({applied:true,changes:{},auditError:'x'}),3);
  assert.equal(exitCodeFor({applied:false,changes:{receipt:1,quarantine:1,ledger:null},auditError:'x'}),3,'D1 was written -> 3, never 2');
  assert.equal(exitCodeFor({applied:false,changes:{receipt:null,quarantine:null,ledger:null},auditError:'x'}),2,'nothing written -> 2');
  assert.equal(exitCodeFor({applied:false,changes:{receipt:1,quarantine:null,ledger:null}}),2,'no audit failure -> existing 2');
});
console.log(`room-reward-reconcile: ${passed} passed, ${failed} failed`);
if(failed)process.exit(1);
