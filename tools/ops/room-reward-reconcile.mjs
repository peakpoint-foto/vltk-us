#!/usr/bin/env node
// T09 Mức 2: đối soát và gỡ ghim `receipt-mismatch` của room-reward. Thao tác thủ công, KHÔNG bao giờ chạy tự động.
//
// Mặc định DRY-RUN: chỉ đọc `room_reward_quarantine` (reason receipt-mismatch) và `room_reward_conflicts` chưa resolved,
// so receipt hiện có (và hàng room_reward_positions) với grant đã lưu bằng đúng vị từ của publisher, in báo cáo JSON.
//   a-unpin            receipt khớp grant, vị trí khớp, claimed=2 do receipt-mismatch ghim -> có thể gỡ ghim (--apply --id <id>)
//   a-unpin-resume     như trên nhưng một lần gỡ trước đó dừng giữa chừng (claimed=0, quarantine còn) -> chạy lại để hoàn tất
//   b-verify-manual    receipt hiện có KHÁC grant đã lưu: KHÔNG tự gỡ ghim, KHÔNG mặc định cấp bù. In bằng chứng (receipt hiện
//                      có vs grant, các trường lệch); ca B7 (receipt A đúng, quarantine/sổ chứa bản outbox bị ghi đè B) phải được
//                      người xác minh thủ công theo claude/T09-ROLLBACK-GATE-20261126.md mục 4. `--evidence <file>` ghi JSONL.
//   position-mismatch  payload (khớp hay không) nhưng hàng room_reward_positions lệch grant: sửa payload là không đủ, không gỡ ghim
//   c-claimed          receipt đã claimed=1: không bao giờ thu hồi, chỉ ghi nhận
// Các trạng thái khác (không có receipt, loại grant không phải room, bằng chứng claim...) chỉ báo cáo.
//
// Dùng (D1 luôn phải nêu rõ, không có giá trị mặc định):
//   node tools/ops/room-reward-reconcile.mjs --config backend/wrangler.toml --db <tên D1> --remote|--local [--evidence <file>]
//   ... --apply --id <id> --audit <file.jsonl>      (từng hàng một, bắt buộc có --audit; không có apply hàng loạt)
//
// LỰA CHỌN KỸ THUẬT (đã đối chiếu mã wrangler@4.162.0, cli.js executeSql/executeRemotely):
//  * `d1 execute --remote --file` đi đường IMPORT của D1: chỉ trả thống kê ("Total queries executed"), KHÔNG trả hàng SELECT, và
//    DB không phục vụ truy vấn trong lúc import. Vì vậy MỌI lệnh (đọc và ghi) chạy bằng `--command "<một câu lệnh>" --json`
//    (POST /query, trả hàng và meta.changes). Không dùng --file.
//  * Chưa chứng minh được một `--command` nhiều câu lệnh là một giao dịch D1 (tài liệu D1 chỉ bảo đảm cho batch() của Worker
//    binding). Chọn (b): mỗi lệnh ghi tự chứa guard, chạy TUẦN TỰ từng lệnh, và MỌI tiền tố của chuỗi đều là trạng thái an toàn:
//      S1 UPDATE room_rewards claimed 2->0  guard: receipt đúng payload đã đọc + quarantine đúng payload đã đọc + vị trí khớp
//         tiền tố sau S1: claimed=0 còn quarantine -> claim bị chặn bởi quarantine, publisher chỉ ghim lại (claimed=2).
//      S2 DELETE quarantine                  guard: quarantine đúng payload + receipt claimed=0 đúng payload + vị trí khớp
//         tiền tố sau S2: receipt claimed=0, không quarantine = trạng thái đích.
//      S3 UPDATE room_reward_conflicts resolved=1  (chỉ ghi sổ; guard: không còn quarantine, receipt claimed IN (0,1))
//    Kết quả lấy từ meta.changes của CHÍNH các lệnh ghi (applied | noop-guard | partial), không đọc lại rồi suy đoán.
import {register} from 'node:module';
import {appendFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
// Chạy trực tiếp bằng node thường: nạp loader JSON của backend (giống backend/test/register.mjs) trước khi import mã sản phẩm.
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)register('../../backend/test/loader.mjs',import.meta.url);
const {roomGrantReceiptMatches,roomRewardPayload,grantHash,ROOM_GRANT_KINDS}=await import('../../backend/src/room-rewards.js');
const {receiptPosition}=await import('../../backend/src/phong/receipt-sequence.js');
const {settlementStatement,settlementOf,RECEIPT_MISMATCH,sameJson}=await import('../../backend/src/receipt-claim-state.js');

export const ACTION=Object.freeze({unpin:'unpin',verify:'verify-manual',claimed:'claimed-report-only',report:'report-only'});
const plain=text=>{try{const value=JSON.parse(text);return value&&typeof value==='object'&&!Array.isArray(value)?value:null;}catch{return null;}};
const withoutSealed=grant=>{const {_sealed,...rest}=grant;return rest;};

async function ledgerExists(db){
  return !!await db.prepare("SELECT 1 AS present FROM sqlite_master WHERE type='table' AND name='room_reward_conflicts'").first();
}
// Mỗi id được xét một lần: hợp của quarantine receipt-mismatch và sổ conflict chưa resolved (mỗi id có thể có nhiều phiên bản grant).
export async function collectIds(db){
  const ids=new Set();
  for(const row of (await db.prepare('SELECT id FROM room_reward_quarantine WHERE reason=? ORDER BY id').bind(RECEIPT_MISMATCH).all()).results)ids.add(row.id);
  const ledger=await ledgerExists(db);
  const conflicts=new Map();
  if(ledger)for(const row of (await db.prepare('SELECT id,grant_hash,reason,grant,first_seen,last_seen FROM room_reward_conflicts WHERE resolved=0 ORDER BY id,first_seen,grant_hash').all()).results){
    ids.add(row.id);(conflicts.get(row.id)||conflicts.set(row.id,[]).get(row.id)).push(row);
  }
  return {ids:[...ids].sort(),conflicts,ledger};
}
const FIELD_DIFFS=(receipt,grant,expectedPayload)=>[
  ['payload',receipt.payload,expectedPayload],['exp',receipt.exp_sql,String(grant.kn)],['zone',receipt.zone,grant.zone],['slot',receipt.slot,grant.slot],
  ['user_id',receipt.user_id,grant.uid??null],['character_id',receipt.character_id,grant.characterId??null]
].filter(([,a,b])=>a!==b).map(([field,receiptValue,grantValue])=>({field,receipt:receiptValue,grant:grantValue}));
// Đọc lại trạng thái hiện tại của một id và phân loại. Không ghi gì.
export async function inspect(db,id,versions=[]){
  const state=settlementOf(await settlementStatement(db,id).first());
  const {receipt,quarantine}=state;
  const pin=quarantine?.reason===RECEIPT_MISMATCH?quarantine:null;
  const entry={id,class:'report',action:ACTION.report,claimed:receipt?.claimed??null,
    receipt:receipt&&{user_id:receipt.user_id,slot:receipt.slot,character_id:receipt.character_id,zone:receipt.zone,exp:receipt.exp_sql,claimed:receipt.claimed,payload:receipt.payload},
    quarantine:quarantine&&{reason:quarantine.reason,payload:quarantine.payload},grant:null,versions:[],note:''};
  const plan={state,pin};
  const note=(cls,text,action=ACTION.report)=>{entry.class=cls;entry.action=action;entry.note=(entry.note+text).trim();return {entry,state,plan};};
  // Grant đã lưu: bản đã ghim (quarantine) là bằng chứng gốc; sổ conflict (nhiều phiên bản) là dự phòng khi chưa ghim.
  const parsed=[];
  for(const v of versions)parsed.push({hash:v.grant_hash,reason:v.reason,first_seen:v.first_seen,last_seen:v.last_seen,grant:plain(v.grant)});
  entry.versions=parsed.map(v=>({hash:v.hash,reason:v.reason,first_seen:v.first_seen,last_seen:v.last_seen,grant:v.grant}));
  const pinned=pin&&pin.whole?plain(pin.payload):null;
  const fallback=[...parsed].filter(v=>v.grant).sort((a,b)=>b.last_seen-a.last_seen)[0]?.grant??null;
  const grant=pin?pinned:fallback;
  if(!grant||grant.id!==id)return note('grant-unreadable','không đọc được grant đầy đủ khớp id (quarantine bị cắt, JSON hỏng, hoặc sổ conflict trống)');
  entry.grant=withoutSealed(grant);
  plan.grant=entry.grant;plan.hash=await grantHash(grant);
  const others=parsed.filter(v=>v.grant&&v.hash!==plan.hash);
  if(others.length)entry.note+=`sổ conflict còn ${others.length} phiên bản grant khác cùng id (xem versions); `;
  if(!receipt)return note('no-receipt','không có receipt: grant chưa được publish hoặc đã bị xóa; không có gì để gỡ');
  if(!receipt.whole)return note('receipt-unreadable','payload receipt đọc không trọn vẹn');
  if(receipt.claimed===1)return note('c-claimed','receipt đã claimed=1: không thu hồi, chỉ ghi nhận',ACTION.claimed);
  if(!ROOM_GRANT_KINDS.includes(grant.kind))return note('unsupported-kind','loại grant không phải room-reward ('+grant.kind+'): đối soát thủ công');
  // Vị trí: cùng luật publishGrants (hàng position khác producer/sequence của grant là mâu thuẫn; thiếu hàng thì không).
  let position;
  try{position=receiptPosition(grant);}catch{return note('position-mismatch','grant mang producer/sequence không hợp lệ: không gỡ ghim');}
  plan.position=position;
  if(position){
    const row=await db.prepare('SELECT producer,sequence FROM room_reward_positions WHERE receipt_id=?').bind(id).first();
    entry.position={grant:position,row:row?{producer:row.producer,sequence:row.sequence}:null};
    if(row&&!(row.producer===position.producer&&row.sequence===position.sequence))return note('position-mismatch','hàng room_reward_positions của receipt lệch producer/sequence của grant: sửa payload là không đủ, không gỡ ghim; xác minh thủ công');
  }
  const matches=await roomGrantReceiptMatches(db,grant,receipt);
  entry.matches=matches;
  if(!matches){
    entry.evidence={receiptNow:entry.receipt,grantStored:entry.grant,expectedReceiptPayload:roomRewardPayload(grant),diff:FIELD_DIFFS(receipt,grant,roomRewardPayload(grant))};
    return note('b-verify-manual','receipt hiện có KHÁC grant đã lưu. Không tự gỡ ghim, không mặc định cấp bù: ca B7 là receipt đúng (A) còn grant lưu là bản outbox bị ghi đè (B) và cấp bù B sẽ trả sai. Xác minh thủ công bằng evidence.diff rồi quyết định theo runbook',ACTION.verify);
  }
  if(receipt.claimed===2){
    if(!pin)return note('claim-isolated','claimed=2 không do receipt-mismatch ghim (cô lập khi claim hoặc thiếu bằng chứng): không gỡ');
    return note('a-unpin','receipt và vị trí khớp grant: có thể gỡ ghim',ACTION.unpin);
  }
  if(receipt.claimed===0){
    if(pin)return note('a-unpin-resume','một lần gỡ ghim trước đó dừng giữa chừng (claimed=0 còn quarantine receipt-mismatch), receipt khớp grant: chạy lại --apply để xóa quarantine',ACTION.unpin);
    return note('matches-unpinned','receipt khớp grant, chưa ghim: publisher sẽ ACK ở lần flush sau');
  }
  return note('unknown-claimed','giá trị claimed lạ: '+receipt.claimed);
}
export async function dryRun(db){
  const {ids,conflicts,ledger}=await collectIds(db);
  const entries=[];
  for(const id of ids)entries.push((await inspect(db,id,conflicts.get(id))).entry);
  return {mode:'dry-run',ledger,count:entries.length,entries};
}
// Các ca cần người xác minh (không tự sửa): ghi JSONL bằng chứng để đính vào hồ sơ duyệt.
export const evidenceLines=report=>report.entries.filter(e=>e.class==='b-verify-manual'||e.class==='position-mismatch').map(e=>JSON.stringify({id:e.id,class:e.class,note:e.note,receiptNow:e.receipt,grantStored:e.grant,evidence:e.evidence??null,position:e.position??null,versions:e.versions}));

const receiptGuard='id=? AND claimed=? AND user_id=? AND slot=? AND character_id IS ? AND zone=? AND CAST(exp AS TEXT)=? AND payload=?';
const receiptArgs=(id,claimed,r)=>[id,claimed,r.user_id,r.slot,r.character_id,r.zone,r.exp_sql,r.payload];
const positionGuard=position=>position?' AND NOT EXISTS(SELECT 1 FROM room_reward_positions WHERE receipt_id=? AND NOT (producer=? AND sequence=?))':'';
const positionArgs=(id,position)=>position?[id,position.producer,position.sequence]:[];
// Thứ tự fail-closed (xem đầu file). Mọi lệnh guard bằng đúng nội dung đã đọc nên hàng đổi giữa chừng làm lệnh thành no-op.
export function unpinStatements(db,id,{receipt,quarantine},{position=null,hash=null,ledger=false}={}){
  const s1=db.prepare(`UPDATE room_rewards SET claimed=0 WHERE ${receiptGuard}${positionGuard(position)} AND EXISTS(SELECT 1 FROM room_reward_quarantine WHERE id=? AND reason=? AND payload=?)`)
    .bind(...receiptArgs(id,2,receipt),...positionArgs(id,position),id,RECEIPT_MISMATCH,quarantine.payload);
  return {unpin:s1,...unpinTail(db,id,{receipt,quarantine},{position,hash,ledger})};
}
export function unpinTail(db,id,{receipt,quarantine},{position=null,hash=null,ledger=false}={}){
  const s2=db.prepare(`DELETE FROM room_reward_quarantine WHERE id=? AND reason=? AND payload=? AND EXISTS(SELECT 1 FROM room_rewards WHERE ${receiptGuard}${positionGuard(position)})`)
    .bind(id,RECEIPT_MISMATCH,quarantine.payload,...receiptArgs(id,0,receipt),...positionArgs(id,position));
  const s3=ledger&&hash?db.prepare('UPDATE room_reward_conflicts SET resolved=1 WHERE id=? AND grant_hash=? AND resolved=0 AND EXISTS(SELECT 1 FROM room_rewards WHERE id=? AND claimed IN (0,1)) AND NOT EXISTS(SELECT 1 FROM room_reward_quarantine WHERE id=?)').bind(id,hash,id,id):null;
  return {remove:s2,resolve:s3};
}
const changesOf=result=>{const n=result?.meta?.changes;if(!Number.isInteger(n))throw Object.assign(new Error('không đọc được meta.changes của lệnh ghi: không biết lệnh có tác dụng hay không; chạy lại dry-run để xem trạng thái'),{unknown:true});return n;};
// `audit(line)` nối một dòng JSON vào file audit; được gọi TRƯỚC khi ghi (intent) và SAU khi ghi (kết quả). Lỗi audit TRƯỚC chặn việc ghi.
// Trả {status}: applied | noop-guard | partial. partial = lệnh đầu đã chạy nhưng chuỗi chưa xong; trạng thái đó vẫn an toàn
// (receipt claimed=0 còn quarantine thì claim bị chặn), `cleanup` nói cách hoàn tất.
export async function applyUnpin(db,id,{audit,now=()=>new Date().toISOString(),operator=null}){
  if(typeof audit!=='function')throw new Error('refuse: --apply cần --audit');
  if(!id)throw new Error('refuse: --apply cần --id');
  const {ids,conflicts,ledger}=await collectIds(db);
  if(!ids.includes(id))throw new Error('refuse: id không có trong quarantine receipt-mismatch hay sổ conflict chưa resolved: '+id);
  const {entry,plan}=await inspect(db,id,conflicts.get(id));
  if(entry.action!==ACTION.unpin)throw new Error('refuse: '+id+' thuộc loại '+entry.class+', không gỡ ghim ('+entry.note+')');
  const resume=entry.class==='a-unpin-resume';
  const set=unpinStatements(db,id,plan.state,{position:plan.position,hash:plan.hash,ledger});
  if(db.maxSqlLength){
    for(const s of [set.unpin,set.remove,set.resolve].filter(Boolean))if(inlineSql(s._sql,s._args).length>db.maxSqlLength)throw new Error('refuse: câu lệnh ghi dài quá giới hạn dòng lệnh ('+db.maxSqlLength+' ký tự) của môi trường này; chạy công cụ từ shell không giới hạn hoặc xử lý thủ công theo runbook');
  }
  const changes={receipt:null,quarantine:null,ledger:null};
  const before={receipt:entry.receipt,quarantine:entry.quarantine,grant:entry.grant,position:entry.position??null};
  audit({at:now(),operator,id,action:resume?'unpin-resume':'unpin',status:'intent',before});
  const finish=(status,extra={})=>{
    const line={at:now(),operator,id,action:resume?'unpin-resume':'unpin',status,changes:{...changes},...extra};audit(line);
    return {id,applied:status==='applied',status,changes:{...changes},...extra};
  };
  let step='receipt';
  try{
    if(!resume){
      changes.receipt=changesOf(await set.unpin.run());
      if(changes.receipt===0)return finish('noop-guard');   // không có gì đổi: guard chặn (receipt/quarantine/vị trí đã đổi)
    }
    step='quarantine';
    changes.quarantine=changesOf(await set.remove.run());
    if(changes.quarantine===0)return finish(resume?'noop-guard':'partial',resume?{}:{cleanup:`receipt ${id} đã claimed=0 nhưng quarantine còn (claim vẫn bị chặn, publisher chỉ ghim lại). Chạy lại cùng lệnh --apply --id ${id} để xóa quarantine (lớp a-unpin-resume), hoặc để publisher ghim lại.`});
    if(set.resolve){step='ledger';changes.ledger=changesOf(await set.resolve.run());}
    return finish('applied');
  }catch(error){
    // Lệnh S3 (chỉ ghi sổ) lỗi sau khi S1/S2 đã xong: gỡ ghim đã đạt đích, chỉ sổ chưa resolved.
    const status=error.unknown?'unknown-result':step==='ledger'?'applied-ledger-pending':changes.receipt===1?'partial':'error';
    const cleanup=step==='ledger'?`quarantine đã gỡ nhưng sổ conflict chưa resolved: UPDATE room_reward_conflicts SET resolved=1 WHERE id='${id.replaceAll("'","''")}' AND grant_hash='${plan.hash}' AND resolved=0`
      :changes.receipt===1?`receipt ${id} claimed=0 còn quarantine: chạy lại --apply --id ${id} (a-unpin-resume)`:'chạy lại dry-run để xem trạng thái';
    audit({at:now(),operator,id,action:resume?'unpin-resume':'unpin',status,changes:{...changes},error:error.message,cleanup});
    throw Object.assign(error,{auditStatus:status,cleanup});
  }
}
// ---- Adapter wrangler d1 execute ----
// Chuỗi được nhúng dạng CAST(x'hex' AS TEXT): giữ nguyên mọi byte (dấu nháy, NUL) và không chứa ký tự nào cmd.exe diễn giải.
export function sqlLiteral(value){
  if(value===null||value===undefined)return 'NULL';
  if(typeof value==='number'){if(!Number.isFinite(value))throw new Error('số không hợp lệ');return String(value);}
  if(typeof value==='bigint')return String(value);
  if(typeof value==='string')return `CAST(x'${Buffer.from(value,'utf8').toString('hex')}' AS TEXT)`;
  throw new Error('kiểu bind không hỗ trợ: '+typeof value);
}
export function inlineSql(sql,args){
  let i=0,out='',quote=false;
  for(const ch of sql){
    if(ch==="'")quote=!quote;
    if(ch==='?'&&!quote){if(i>=args.length)throw new Error('thiếu tham số bind');out+=sqlLiteral(args[i++]);}
    else out+=ch;
  }
  if(i!==args.length)throw new Error('thừa tham số bind');
  return out;
}
// `run(sqlText)` thực thi MỘT câu lệnh và trả mảng kết quả wrangler ({results,meta}); tiêm được để test offline.
// `changesViaSelect`: wrangler --local không trả meta.changes; lệnh ghi được nối thêm `SELECT changes()` trong cùng lệnh.
export function wranglerDb(run,{maxSqlLength=0,changesViaSelect=false}={}){
  const statement=(sql,args=[])=>{
    const exec=async()=>run(inlineSql(sql,args));
    return {_sql:sql,_args:args,bind:(...next)=>statement(sql,next),
      first:async column=>{const row=(await exec())[0]?.results?.[0]??null;return column&&row?row[column]:row;},
      all:async()=>({results:(await exec())[0]?.results||[]}),
      run:async()=>{
        if(!changesViaSelect)return (await exec())[0];
        const out=await run(inlineSql(sql,args)+';SELECT changes() AS changes');
        return {...out[0],meta:{...out[0]?.meta,changes:out[1]?.results?.[0]?.changes}};
      }};
  };
  return {maxSqlLength,prepare:sql=>statement(sql),batch:async()=>{throw new Error('batch không được hỗ trợ qua wrangler: dùng từng câu lệnh tự guard');}};
}
export function wranglerRunner({config,db,mode,spawn=spawnSync,platform=process.platform}){
  return async sqlText=>{
    const win=platform==='win32';
    // Windows chỉ chạy npx qua cmd.exe: SQL chỉ được chứa ký tự an toàn (hex literal bảo đảm điều này) và đường dẫn có dấu cách được bọc ngoặc.
    if(win&&/["%^&|<>!\r\n]/.test(sqlText))throw new Error('SQL chứa ký tự cmd.exe diễn giải: từ chối chạy');
    const q=s=>win&&/\s|[()]/.test(s)?'"'+s+'"':s;
    const r=spawn('npx',['--yes','wrangler@4.162.0','d1','execute',db,'--config',config,mode==='remote'?'--remote':'--local','--json','--command',sqlText].map(q),{encoding:'utf8',maxBuffer:64<<20,shell:win});
    if(r.status!==0)throw new Error('wrangler exit '+r.status+': '+((r.stderr||'')+(r.stdout||'')).slice(-2000));
    const lines=(r.stdout||'').split(/\r?\n/),start=lines.findIndex(l=>l.trimStart().startsWith('['));
    if(start<0)throw new Error('không thấy JSON từ wrangler d1 execute');
    const out=JSON.parse(lines.slice(start).join('\n'));
    if(!Array.isArray(out)||out.some(x=>x?.success===false))throw new Error('wrangler d1 execute báo lỗi: '+JSON.stringify(out).slice(0,500));
    return out;
  };
}
// ---- CLI ----
export function parseArgs(argv){
  const flags=new Set(['apply','remote','local']),args={};
  for(let i=0;i<argv.length;i++){
    const a=argv[i];
    if(!a.startsWith('--'))throw new Error('token lạ: '+a);
    const key=a.slice(2);
    if(flags.has(key))args[key]=true;
    else if(['config','db','id','audit','evidence'].includes(key)){const v=argv[++i];if(!v||v.startsWith('--'))throw new Error('--'+key+' thiếu giá trị');args[key]=v;}
    else throw new Error('tham số lạ: '+a);
  }
  return args;
}
// Trả mã thoát (0 ok, 2 từ chối/lỗi dùng). `deps.db` tiêm D1 (test); `deps.append(line)` thay appendFileSync; `deps.spawn` thay spawnSync.
export async function main(argv,deps={}){
  const log=deps.log||console.log,err=deps.err||console.error;
  let args;
  try{args=parseArgs(argv);}catch(e){err('STOP: '+e.message);return 2;}
  if(args.apply&&!args.audit){err('STOP: --apply bắt buộc có --audit <file.jsonl>');return 2;}
  if(args.apply&&!args.id){err('STOP: --apply bắt buộc có --id <id> (không có apply hàng loạt)');return 2;}
  if(args.apply&&args.evidence){err('STOP: --evidence chỉ dùng ở dry-run');return 2;}
  if(!args.apply&&(args.audit||args.id))err('lưu ý: --id/--audit chỉ dùng với --apply; đang chạy dry-run (không ghi gì vào D1)');
  let db=deps.db;
  if(!db){
    if(!args.config||!args.db||(!!args.remote===!!args.local)){err('STOP: cần đủ --config <wrangler.toml> --db <tên D1> và đúng một trong --remote/--local (không có mặc định)');return 2;}
    const platform=deps.platform||process.platform;
    db=wranglerDb((deps.runner||wranglerRunner)({config:args.config,db:args.db,mode:args.remote?'remote':'local',spawn:deps.spawn,platform}),{maxSqlLength:platform==='win32'?7000:0,changesViaSelect:!!args.local});
  }
  try{
    if(!args.apply){
      const report=await dryRun(db);
      log(JSON.stringify(report,null,2));
      if(args.evidence){const lines=evidenceLines(report);(deps.writeEvidence||(text=>writeFileSync(args.evidence,text)))(lines.map(l=>l+'\n').join(''));log(`đã ghi ${lines.length} dòng bằng chứng cần xác minh thủ công vào ${args.evidence}`);}
      return 0;
    }
    const audit=deps.append||(line=>appendFileSync(args.audit,JSON.stringify(line)+'\n'));
    const result=await applyUnpin(db,args.id,{audit,operator:deps.operator??process.env.USERNAME??process.env.USER??null});
    log(JSON.stringify(result));
    return result.applied?0:2;
  }catch(e){err('STOP: '+e.message);if(e.cleanup)err('CLEANUP: '+e.cleanup);return 2;}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)process.exitCode=await main(process.argv.slice(2));
