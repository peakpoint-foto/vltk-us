#!/usr/bin/env node
// T09 Mức 2: đối soát và gỡ ghim `receipt-mismatch` của room-reward. Thao tác thủ công, KHÔNG bao giờ chạy tự động.
//
// Mặc định DRY-RUN: chỉ đọc `room_reward_quarantine` (reason receipt-mismatch) và `room_reward_conflicts` chưa resolved,
// so receipt hiện có với grant đã lưu bằng đúng vị từ của publisher (roomGrantReceiptMatches), in báo cáo JSON.
//   (a) unpin     receipt khớp grant, claimed=2 do receipt-mismatch ghim  -> có thể gỡ ghim (--apply --id <id>)
//   (b) compensate receipt không khớp grant, chưa claim                   -> giữ ghim, xuất grant để cấp bù thủ công
//   (c) claimed   receipt đã claimed=1                                    -> không bao giờ thu hồi, chỉ ghi nhận
// Các trạng thái khác (không có receipt, loại grant không phải room, bằng chứng claim...) chỉ báo cáo.
//
// Dùng (D1 luôn phải nêu rõ, không có giá trị mặc định):
//   node tools/ops/room-reward-reconcile.mjs --config backend/wrangler.toml --db <tên D1> --remote|--local
//   ... --apply --id <id> --audit <file.jsonl>      (từng hàng một, bắt buộc có --audit; không có apply hàng loạt)
// Atomic: gỡ ghim là MỘT batch D1 guard bằng đúng payload đã đọc; receipt hoặc quarantine đổi giữa lúc đọc và ghi thì
// batch là no-op (kiểm bằng đọc lại, ghi dòng audit status noop-guard).
import {register} from 'node:module';
import {appendFileSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
// Chạy trực tiếp bằng node thường: nạp loader JSON của backend (giống backend/test/register.mjs) trước khi import mã sản phẩm.
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)register('../../backend/test/loader.mjs',import.meta.url);
const {roomGrantReceiptMatches,ROOM_GRANT_KINDS}=await import('../../backend/src/room-rewards.js');
const {settlementStatement,settlementOf,RECEIPT_MISMATCH,sameJson}=await import('../../backend/src/receipt-claim-state.js');

export const ACTION=Object.freeze({unpin:'unpin',compensate:'compensate',claimed:'claimed-report-only',report:'report-only'});
const plain=text=>{try{const value=JSON.parse(text);return value&&typeof value==='object'&&!Array.isArray(value)?value:null;}catch{return null;}};
const withoutSealed=grant=>{const {_sealed,...rest}=grant;return rest;};

async function ledgerExists(db){
  return !!await db.prepare("SELECT 1 AS present FROM sqlite_master WHERE type='table' AND name='room_reward_conflicts'").first();
}
// Mỗi id được xét một lần: hợp của quarantine receipt-mismatch và sổ conflict chưa resolved.
export async function collectIds(db){
  const ids=new Set();
  for(const row of (await db.prepare('SELECT id FROM room_reward_quarantine WHERE reason=? ORDER BY id').bind(RECEIPT_MISMATCH).all()).results)ids.add(row.id);
  const ledger=await ledgerExists(db);
  const conflicts=new Map();
  if(ledger)for(const row of (await db.prepare('SELECT id,reason,grant,first_seen,last_seen FROM room_reward_conflicts WHERE resolved=0 ORDER BY id').all()).results){ids.add(row.id);conflicts.set(row.id,row);}
  return {ids:[...ids].sort(),conflicts,ledger};
}
// Đọc lại trạng thái hiện tại của một id và phân loại. Không ghi gì.
export async function inspect(db,id,conflict=null){
  const state=settlementOf(await settlementStatement(db,id).first());
  const {receipt,quarantine}=state;
  const pin=quarantine?.reason===RECEIPT_MISMATCH?quarantine:null;
  const entry={id,class:'report',action:ACTION.report,conflictReason:conflict?.reason??null,claimed:receipt?.claimed??null,
    receipt:receipt&&{user_id:receipt.user_id,slot:receipt.slot,character_id:receipt.character_id,zone:receipt.zone,exp:receipt.exp_sql,claimed:receipt.claimed,payload:receipt.payload},
    quarantine:quarantine&&{reason:quarantine.reason,payload:quarantine.payload},grant:null,note:''};
  const note=(cls,text,action=ACTION.report)=>{entry.class=cls;entry.action=action;entry.note=text;return {entry,state};};
  // Grant đã lưu: bản đã ghim (quarantine) là bằng chứng gốc; sổ conflict là bản dự phòng khi chưa ghim.
  const source=pin?(pin.whole?pin.payload:null):conflict?.grant??null;
  const grant=source==null?null:plain(source);
  if(!grant||grant.id!==id)return note('grant-unreadable','không đọc được grant đầy đủ khớp id (quarantine bị cắt, JSON hỏng, hoặc sổ conflict trống)');
  entry.grant=withoutSealed(grant);
  if(pin&&conflict){const other=plain(conflict.grant);if(!other||!sameJson(withoutSealed(other),entry.grant))entry.note='grant trong sổ conflict khác bản đã ghim; dùng bản đã ghim. ';}
  if(!receipt)return note('no-receipt',(entry.note+'không có receipt: grant chưa được publish hoặc đã bị xóa; không có gì để gỡ').trim());
  if(!receipt.whole)return note('receipt-unreadable','payload receipt đọc không trọn vẹn');
  if(receipt.claimed===1)return note('c-claimed',(entry.note+'receipt đã claimed=1: không thu hồi, chỉ ghi nhận').trim(),ACTION.claimed);
  if(!ROOM_GRANT_KINDS.includes(grant.kind))return note('unsupported-kind','loại grant không phải room-reward ('+grant.kind+'): đối soát thủ công');
  const matches=await roomGrantReceiptMatches(db,grant,receipt);
  entry.matches=matches;
  if(receipt.claimed===2){
    if(!pin)return note('claim-isolated',(entry.note+'claimed=2 không do receipt-mismatch ghim (cô lập khi claim hoặc thiếu bằng chứng): không gỡ').trim());
    if(matches)return note('a-unpin',(entry.note+'receipt khớp grant: có thể gỡ ghim').trim(),ACTION.unpin);
    return note('b-compensate',(entry.note+'receipt không khớp grant: giữ ghim, chủ dự án quyết cấp bù thủ công từ grant này').trim(),ACTION.compensate);
  }
  if(receipt.claimed===0)return matches?note('matches-unpinned',(entry.note+'receipt khớp grant, chưa ghim: publisher sẽ ACK ở lần flush sau').trim()):note('b-compensate',(entry.note+'receipt không khớp grant, chưa ghim: cần cấp bù thủ công').trim(),ACTION.compensate);
  return note('unknown-claimed','giá trị claimed lạ: '+receipt.claimed);
}
export async function dryRun(db){
  const {ids,conflicts,ledger}=await collectIds(db);
  const entries=[];
  for(const id of ids)entries.push((await inspect(db,id,conflicts.get(id))).entry);
  return {mode:'dry-run',ledger,count:entries.length,entries};
}
const guard='id=? AND claimed=2 AND user_id=? AND slot=? AND character_id IS ? AND zone=? AND CAST(exp AS TEXT)=? AND payload=?';
const guardArgs=(id,r)=>[id,r.user_id,r.slot,r.character_id,r.zone,r.exp_sql,r.payload];
// MỘT batch nguyên tử; mọi lệnh guard bằng đúng nội dung đã đọc nên hàng đổi giữa chừng làm cả batch thành no-op.
// Thứ tự fail-closed: xóa quarantine chỉ khi receipt còn đúng; claimed=0 chỉ khi quarantine đã biến mất.
export function unpinStatements(db,id,{receipt,quarantine},ledger){
  const statements=[
    db.prepare(`DELETE FROM room_reward_quarantine WHERE id=? AND reason=? AND payload=? AND EXISTS(SELECT 1 FROM room_rewards WHERE ${guard})`).bind(id,RECEIPT_MISMATCH,quarantine.payload,...guardArgs(id,receipt)),
    db.prepare(`UPDATE room_rewards SET claimed=0 WHERE ${guard} AND NOT EXISTS(SELECT 1 FROM room_reward_quarantine WHERE id=?)`).bind(...guardArgs(id,receipt),id)
  ];
  if(ledger)statements.push(db.prepare('UPDATE room_reward_conflicts SET resolved=1 WHERE id=? AND resolved=0 AND EXISTS(SELECT 1 FROM room_rewards WHERE id=? AND claimed=0 AND payload=?) AND NOT EXISTS(SELECT 1 FROM room_reward_quarantine WHERE id=?)').bind(id,id,receipt.payload,id));
  return statements;
}
// `audit(line)` nối một dòng JSON vào file audit; được gọi TRƯỚC khi ghi (intent) và SAU khi ghi (kết quả). Lỗi audit chặn việc ghi.
export async function applyUnpin(db,id,{audit,now=()=>new Date().toISOString(),operator=null}){
  if(typeof audit!=='function')throw new Error('refuse: --apply cần --audit');
  if(!id)throw new Error('refuse: --apply cần --id');
  const {ids,conflicts,ledger}=await collectIds(db);
  if(!ids.includes(id))throw new Error('refuse: id không có trong quarantine receipt-mismatch hay sổ conflict chưa resolved: '+id);
  const {entry,state}=await inspect(db,id,conflicts.get(id));
  if(entry.action!==ACTION.unpin)throw new Error('refuse: '+id+' thuộc loại '+entry.class+', không gỡ ghim ('+entry.note+')');
  const before={receipt:entry.receipt,quarantine:entry.quarantine,grant:entry.grant};
  audit({at:now(),operator,id,action:'unpin',status:'intent',before});
  await db.batch(unpinStatements(db,id,state,ledger));
  const after=settlementOf(await settlementStatement(db,id).first());
  const applied=after.receipt?.claimed===0&&after.receipt.payload===state.receipt.payload&&!after.quarantine;
  audit({at:now(),operator,id,action:'unpin',status:applied?'applied':'noop-guard',after:{claimed:after.receipt?.claimed??null,quarantine:after.quarantine&&{reason:after.quarantine.reason}}});
  return {id,applied,status:applied?'applied':'noop-guard'};
}
// ---- Adapter wrangler d1 execute ----
// Chuỗi được nhúng dạng CAST(x'hex' AS TEXT): giữ nguyên mọi byte (dấu nháy, NUL) và so sánh bằng đúng giá trị đã đọc.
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
// `run(sqlText)` thực thi một hay nhiều câu lệnh và trả mảng kết quả wrangler ({results}); tiêm được để test offline.
export function wranglerDb(run){
  const statement=(sql,args=[])=>{
    const exec=async()=>run(inlineSql(sql,args)+';\n');
    return {_sql:sql,_args:args,bind:(...next)=>statement(sql,next),
      first:async column=>{const row=(await exec())[0]?.results?.[0]??null;return column&&row?row[column]:row;},
      all:async()=>({results:(await exec())[0]?.results||[]}),
      run:async()=>exec()};
  };
  return {prepare:sql=>statement(sql),batch:async list=>run(list.map(s=>inlineSql(s._sql,s._args)).join(';\n')+';\n')};
}
export function wranglerRunner({config,db,mode,spawn=spawnSync}){
  return async sqlText=>{
    const dir=mkdtempSync(join(tmpdir(),'room-reward-reconcile-')),file=join(dir,'q.sql');
    try{
      writeFileSync(file,sqlText);
      // Windows chỉ chạy npx qua shell: bọc đường dẫn có dấu cách trong ngoặc kép.
      const win=process.platform==='win32',q=s=>win&&/[\s]/.test(s)?'"'+s+'"':s;
      const r=spawn('npx',['--yes','wrangler@4.162.0','d1','execute',db,'--config',config,mode==='remote'?'--remote':'--local','--json','--file',file].map(q),{encoding:'utf8',maxBuffer:64<<20,shell:win});
      if(r.status!==0)throw new Error('wrangler exit '+r.status+': '+((r.stderr||'')+(r.stdout||'')).slice(-2000));
      const lines=(r.stdout||'').split(/\r?\n/),start=lines.findIndex(l=>l.trimStart().startsWith('['));
      if(start<0)throw new Error('không thấy JSON từ wrangler d1 execute');
      return JSON.parse(lines.slice(start).join('\n'));
    }finally{rmSync(dir,{recursive:true,force:true});}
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
    else if(['config','db','id','audit'].includes(key)){const v=argv[++i];if(!v||v.startsWith('--'))throw new Error('--'+key+' thiếu giá trị');args[key]=v;}
    else throw new Error('tham số lạ: '+a);
  }
  return args;
}
// Trả mã thoát (0 ok, 2 từ chối/lỗi dùng). `deps.db` tiêm D1 (test); `deps.append(line)` thay appendFileSync.
export async function main(argv,deps={}){
  const log=deps.log||console.log,err=deps.err||console.error;
  let args;
  try{args=parseArgs(argv);}catch(e){err('STOP: '+e.message);return 2;}
  if(args.apply&&!args.audit){err('STOP: --apply bắt buộc có --audit <file.jsonl>');return 2;}
  if(args.apply&&!args.id){err('STOP: --apply bắt buộc có --id <id> (không có apply hàng loạt)');return 2;}
  if(!args.apply&&(args.audit||args.id))err('lưu ý: --id/--audit chỉ dùng với --apply; đang chạy dry-run (không ghi gì)');
  let db=deps.db;
  if(!db){
    if(!args.config||!args.db||(!!args.remote===!!args.local)){err('STOP: cần đủ --config <wrangler.toml> --db <tên D1> và đúng một trong --remote/--local (không có mặc định)');return 2;}
    db=wranglerDb((deps.runner||wranglerRunner)({config:args.config,db:args.db,mode:args.remote?'remote':'local'}));
  }
  try{
    if(!args.apply){log(JSON.stringify(await dryRun(db),null,2));return 0;}
    const audit=deps.append||(line=>appendFileSync(args.audit,JSON.stringify(line)+'\n'));
    const result=await applyUnpin(db,args.id,{audit,operator:deps.operator??process.env.USERNAME??process.env.USER??null});
    log(JSON.stringify(result));
    return result.applied?0:2;
  }catch(e){err('STOP: '+e.message);return 2;}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)process.exitCode=await main(process.argv.slice(2));
