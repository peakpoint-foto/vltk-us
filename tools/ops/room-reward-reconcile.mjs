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
//                      Hàng room_reward_positions của receipt LUÔN được đọc (mọi nhánh apply). Grant KHÔNG mang producer/sequence mà receipt đã có hàng
//                      position (nguồn khác, grant không chứng minh được) -> b-verify-manual; vắng thì phải còn vắng (guard NOT EXISTS ở S1/S2/S3 và p_present ở snapshot cuối).
//                      Grant KHÔNG mang uid: chủ sở hữu suy từ users.ten=grant.account nên ánh xạ đó cũng được guard (S1/S2/S3) và kiểm ở snapshot cuối (owner_account_matches).
//   paid-cleanup       receipt đã claimed=1, khớp grant đã ghim, quarantine receipt-mismatch còn (một claim của bản cũ bỏ qua quarantine, hoặc
//                      claim chen giữa lúc gỡ ghim): chỉ dọn quarantine + resolve sổ, KHÔNG động vào receipt, không cấp lần hai.
//                      GIẢ ĐỊNH (không chặn apply khi còn bản cũ phục vụ): nếu bản claim cũ trả receipt claimed=0 giữa S1 và S2 thì phần
//                      thưởng được cấp là đúng ý định vì unpin chỉ áp cho lớp (a) (receipt KHỚP grant); phần tool làm là dọn hệ quả.
//   c-claimed          receipt đã claimed=1 (không có quarantine receipt-mismatch khớp, hoặc KHÁC grant): không bao giờ thu hồi, chỉ ghi nhận
//   b-verify-manual cũng áp dụng khi sổ còn >1 phiên bản grant chưa resolved cùng id (grant_hash khác grant đang xét): không tự gỡ/dọn;
//                      điều kiện này được kiểm lại TRONG câu lệnh ghi nên phiên bản mới xuất hiện sau khi đọc cũng chặn apply.
//   ledger-resume      một lần gỡ ghim đã xong S1/S2 (KHÔNG còn quarantine nào) nhưng S3 chưa resolve sổ; receipt (claimed 0/1) khớp grant, đúng MỘT
//                      phiên bản grant chưa resolved: chỉ resolve sổ (S3 với đủ guard). Receipt khớp mà còn quarantine lý do khác -> b-verify-manual
//                      (chỉ báo cáo). Đây là đường duy nhất hoàn tất S3: công cụ KHÔNG in lệnh SQL bỏ guard.
//   Chủ sở hữu: nhân vật (character_id) của receipt phải còn tồn tại và thuộc đúng (user_id, slot) (room_rewards không có FK tới characters).
//                      Mất -> b-verify-manual "owner mất", từ chối apply; S1/S2/S3 đều guard điều này trong chính câu lệnh ghi (xóa giữa inspect và
//                      S1 -> noop-guard). Trước khi báo applied công cụ đọc lại sổ theo id: còn hàng chưa resolved mà S3 không xử lý ->
//                      applied-ledger-pending (conflict vẫn mở; chạy lại bằng lớp ledger-resume), không báo applied sạch.
// Các trạng thái khác (không có receipt, loại grant không phải room, bằng chứng claim...) chỉ báo cáo.
//
// Dùng (D1 luôn phải nêu rõ, không có giá trị mặc định):
//   node tools/ops/room-reward-reconcile.mjs --config backend/wrangler.toml --db <tên D1> --remote|--local [--evidence <file>]
//   ... --apply --id <id> --audit <file.jsonl> --confirm-outbox-checked --confirm-claim-cas-deployed --grant-hash <hash> --receipt-hash <hash|none> --quarantine-hash <hash|none> --target <token>
//       (từng hàng một, bắt buộc có --audit; không có apply hàng loạt)
//       --confirm-outbox-checked, --confirm-claim-cas-deployed, --grant-hash, --receipt-hash VÀ --quarantine-hash BẮT BUỘC cho mọi lớp apply (a-unpin, a-unpin-resume, paid-cleanup, ledger-resume);
//       --confirm-claim-cas-deployed là LỜI XÁC NHẬN CỦA NGƯỜI VẬN HÀNH (máy không kiểm chứng được): MỌI Worker/DO đang phục vụ đều là bản có claim CAS theo nội dung (vòng 15) và mọi
//       request claim của bản cũ (T09 trước CAS, hoặc bản trước T09) đã kết thúc (`wrangler deployments list`: 100% một version có CAS, đã quá thời gian tối đa của một request/DO invocation).
//       Claim cũ chỉ kiểm danh tính + claimed=0 (+ không quarantine từ #104): request đã đọc B từ trước khi publisher ghim vẫn trả B sau khi công cụ gỡ ghim.
//       --receipt-hash/--quarantine-hash nhận 64 hex hoặc `none` (khi vắng, đúng như dry-run in ra); receipt hay quarantine đổi sau dry-run (ví dụ claimed 2->1) -> TỪ CHỐI.
//       Chủ sở hữu (user_id, slot, character_id) đã đối soát lúc inspect được giữ nguyên ở lần đọc lại trước S3, trong chính câu S3 và ở snapshot cuối; guard hàng sổ gồm cả cột `grant`.
//       Dry-run in grantHash (cùng quarantineHash/receiptHash) cho từng id; công cụ đọc lại và TỪ CHỐI (không ghi, không audit) nếu hash hiện
//       tại khác --grant-hash (đổi sang phiên bản B sau dry-run, hoặc đối chiếu nhầm); audit lưu hash. Đây là LỜI XÁC NHẬN CỦA NGƯỜI VẬN HÀNH,
//       công cụ không kiểm chứng được bằng máy (không thấy outbox của Durable Object). Log room-reward-conflict-pending / ledger-deferred /
//       ledger-error chỉ có id, không phân biệt phiên bản grant nên KHÔNG chứng minh outbox không đổi A->B. Chỉ dùng khi có bằng chứng độc
//       lập (dump/storage của DO, hồ sơ sự kiện sinh grant) cho đúng phiên bản có hash đó; không có thì đi đường thủ công b-verify-manual.
//       Dry-run `--id <id>` đọc TRỰC TIẾP receipt, quarantine, position và mọi hàng sổ (kể cả đã resolved) của id đó, kể cả khi id không còn
//       thuộc tập conflict/quarantine (ví dụ sau khi S2 đã commit mà chưa có hàng sổ).
//       `--apply --id` chỉ đọc ĐÚNG id đích (không tải toàn bộ quarantine/sổ). Phản hồi wrangler sai cấu trúc là `unreadable-response`
//       (không phải "không có hàng"/"ghi thành công"): trước S1 -> dừng không ghi gì; sau khi đã gửi ghi -> unknown-result. Trước applied đọc lại
//       receipt+quarantine cho MỌI nhánh; lệch -> partial. Công cụ KHÔNG kiểm tra hai người duyệt: đó là điều kiện quy trình (runbook GATE mục 4).
//       Mọi lệnh ghi phải trả success===true + meta.changes nguyên (thiếu success -> unknown-result và DỪNG chuỗi). Kiểm tra cuối trước applied là MỘT
//       snapshot (receipt, quarantine, position, chủ sở hữu, hàng sổ chưa resolved); lệch -> partial / applied-ledger-pending. Dry-run (`target`) và mọi
//       dòng audit (`target`) mang định danh đích D1: db, config, mode, databaseIds (database_id lấy từ config) để phân biệt staging với production.
//       KHÓA ĐÍCH D1: dry-run in `target.token` = `<remote>:<database_id>` hoặc `local:<database_id>@<12 hex sha256 đường dẫn kho trạng thái>` (database_id DUY NHẤT của --db trong khối [[d1_databases]] cấp cao nhất của --config; không xác định được
//       duy nhất -> từ chối cả dry-run lẫn apply). Apply BẮT BUỘC `--target <token>` khớp CẢ chế độ lẫn uuid của đích thực tế (lấy từ dry-run đã duyệt; đổi remote<->local với cùng uuid -> từ chối trước mọi lệnh); mọi lệnh wrangler của một
//       lần chạy dùng MỘT bản config đóng băng trong thư mục tạm (không đọc lại --config theo tên), và trước mỗi lệnh ghi config gốc được đọc lại để từ chối nếu database_id đã
//       đổi (S1/S2/S3 CHƯA gửi: audit `precheckRefused`). Audit (target.token, target.databaseId) lưu đích.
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
//      S3 UPDATE room_reward_conflicts resolved=1  chỉ ghi sổ, guard ĐÚNG hàng sổ đã đọc (id + grant_hash + resolved=0 + last_seen đã đọc),
//         không còn quarantine, receipt claimed IN (0,1), vị trí còn khớp. Không khớp -> status partial (KHÔNG báo applied) + lệnh dọn.
//    Không dùng shell: Windows chạy `node <wrangler.js>` (tìm trong cache npx) bằng mảng đối số; mọi đối số động (--config/--db/--audit/
//    --evidence) bị từ chối nếu chứa ký tự ngoài danh sách an toàn hoặc bắt đầu bằng '-'.
//    Kết quả lấy từ meta.changes của CHÍNH các lệnh ghi (applied | noop-guard | partial), không đọc lại rồi suy đoán.
import {register} from 'node:module';
import {appendFileSync,writeFileSync,readdirSync,readFileSync,existsSync,mkdtempSync,rmSync,realpathSync} from 'node:fs';
import {join,resolve,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
// Chạy trực tiếp bằng node thường: nạp loader JSON của backend (giống backend/test/register.mjs) trước khi import mã sản phẩm.
if(process.argv[1]&&import.meta.url===pathToFileURL(realpathSync(process.argv[1])).href)register('../../backend/test/loader.mjs',import.meta.url);
const {roomGrantReceiptMatches,grantReceiptMatchesOwner,roomRewardPayload,grantHash,ROOM_GRANT_KINDS}=await import('../../backend/src/room-rewards.js');
const {receiptPosition}=await import('../../backend/src/phong/receipt-sequence.js');
const {settlementStatement,settlementOf,RECEIPT_MISMATCH,sameJson}=await import('../../backend/src/receipt-claim-state.js');
// Điều kiện TIÊN QUYẾT của mọi --apply: không còn claimer thiếu CAS theo nội dung (vòng 15). Claim cũ chỉ kiểm danh tính + claimed=0 (+ không quarantine từ #104): một request đã đọc receipt B
// từ trước khi publisher ghim vẫn trả B sau khi công cụ gỡ ghim. Lời xác nhận của người vận hành, công cụ KHÔNG kiểm chứng được bằng máy.
const CLAIM_CAS_NOTE='--confirm-claim-cas-deployed là lời xác nhận của người vận hành (công cụ KHÔNG kiểm chứng được bằng máy): MỌI Worker/DO đang phục vụ đều là bản có claim CAS theo nội dung (vòng 15 của PR #110) và mọi request claim của bản cũ (T09 trước CAS, hoặc bản trước T09) đã kết thúc: `wrangler deployments list` cho thấy 100% traffic ở một version chứa CAS và đã quá thời gian tối đa của một request/DO invocation. Cấm dùng công cụ khi production còn bản trước T09 hoặc T09 trước CAS. Audit ghi cờ';

export const ACTION=Object.freeze({unpin:'unpin',verify:'verify-manual',claimed:'claimed-report-only',report:'report-only'});
const plain=text=>{try{const value=JSON.parse(text);return value&&typeof value==='object'&&!Array.isArray(value)?value:null;}catch{return null;}};
const withoutSealed=grant=>{const {_sealed,...rest}=grant;return rest;};
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Kho trạng thái --local nằm cạnh config GỐC; token --local mang 12 hex đầu của sha256(đường dẫn kho) để phê duyệt gắn với CẢ kho (T09-B13 concern 3).
export const localStatePath=config=>resolve(dirname(resolve(config)),'.wrangler/state');
export const localStateTag=async config=>(await sha256Hex(localStatePath(config))).slice(0,12);
const sha256Hex=async text=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(String(text))))].map(b=>b.toString(16).padStart(2,'0')).join('');
const OUTBOX_NOTE='--confirm-outbox-checked và --grant-hash là lời xác nhận của người vận hành, công cụ KHÔNG kiểm chứng được bằng máy (không thấy outbox của Durable Object). --grant-hash gắn xác nhận với ĐÚNG phiên bản grant đã đối chiếu: công cụ đọc lại và từ chối (không ghi) nếu hash hiện tại khác hash được cung cấp, và audit lưu hash. Log room-reward-conflict-pending / room-reward-ledger-deferred / room-reward-ledger-error chỉ có id, không phân biệt phiên bản grant nên KHÔNG chứng minh outbox không đổi từ A sang B. Chỉ dùng hai tham số này khi có bằng chứng độc lập từ nguồn có thẩm quyền: nội dung/phiên bản outbox lấy từ dump/storage của Durable Object, hoặc hồ sơ sự kiện sinh grant, cho thấy chỉ có đúng phiên bản grant có grantHash đó. Không có bằng chứng đó thì KHÔNG dùng: xử lý theo đường thủ công b-verify-manual (runbook mục 4)';
const REDO=id=>`KHÔNG có lệnh SQL thủ công bỏ guard. Chạy lại dry-run --id ${id}, đọc lại receipt/quarantine/sổ/phiên bản cạnh tranh (và grantHash); nếu vẫn đúng (và đã có bằng chứng độc lập về outbox, xem --confirm-outbox-checked/--grant-hash) thì chạy lại cùng lệnh --apply --id ${id}: S3 áp lại đúng các guard`;

// P2: MỌI phản hồi đọc được xác thực cấu trúc trước khi dùng: hàng phải là object, mọi cột bắt buộc của truy vấn đó phải có mặt và đúng kiểu
// ('s' chuỗi, 'n' số hữu hạn, hậu tố '?' cho phép null). Sai -> `unreadable-response` (lúc đọc trước S1 thì dừng, không ghi gì; sau khi đã gửi
// ghi thì unknown-result). Adapter wrangler còn đòi `results` là mảng mà MỌI phần tử là object (xem rowsOf).
const KIND={s:v=>typeof v==='string',n:v=>typeof v==='number'&&Number.isFinite(v)};
function checkedRow(row,shape,what){
  if(!row||typeof row!=='object'||Array.isArray(row))throw unreadable(what+': hàng không phải object',row);
  for(const [key,type] of Object.entries(shape)){
    if(!Object.hasOwn(row,key))throw unreadable(`${what}: thiếu cột ${key}`,row);
    const value=row[key];
    if(value===null){if(!type.endsWith('?'))throw unreadable(`${what}: cột ${key} không được null`,row);}
    else if(!KIND[type[0]](value))throw unreadable(`${what}: cột ${key} sai kiểu (cần ${type})`,row);
  }
  return row;
}
async function readOne(statement,shape,what,{required=false}={}){
  const row=await statement.first();
  if(row===null||row===undefined){if(required)throw unreadable(what+': thiếu hàng bắt buộc',row);return null;}
  return checkedRow(row,shape,what);
}
async function readMany(statement,shape,what){
  const out=await statement.all();
  if(!out||!Array.isArray(out.results))throw unreadable(what+': results không phải mảng',out);
  return out.results.map(row=>checkedRow(row,shape,what));
}
const SETTLEMENT_SHAPE={rid:'s?',user_id:'n?',slot:'n?',character_id:'n?',zone:'n?',exp:'n?',exp_sql:'s?',payload:'s?',bytes:'n?',claimed:'n?',qid:'s?',q_reason:'s?',q_payload:'s?',q_bytes:'n?'};
const SNAPSHOT_SHAPE={...SETTLEMENT_SHAPE,p_present:'n',p_producer:'s?',p_sequence:'n?',owner_ok:'n',owner_account_matches:'n',ledger_table_present:'n'};
const SNAPSHOT_LEDGER_SHAPE={open_rows:'n',open_hashes:'s?'};
const LEDGER_ROW_SHAPE={id:'s',grant_hash:'s',reason:'s',grant:'s',first_seen:'n',last_seen:'n',resolved:'n'};
const POSITION_SHAPE={producer:'s',sequence:'n'};
async function ledgerExists(db){
  return !!await readOne(db.prepare("SELECT 1 AS present FROM sqlite_master WHERE type='table' AND name='room_reward_conflicts'"),{present:'n'},'ledgerExists');
}
// Mỗi id được xét một lần: hợp của quarantine receipt-mismatch và sổ conflict chưa resolved (mỗi id có thể có nhiều phiên bản grant).
// Phân trang theo khóa (id; id+grant_hash) với LIMIT `pageSize` (mặc định PAGE_SIZE): một truy vấn không giới hạn có thể vượt giới hạn kích thước
// kết quả D1 khi backlog lớn.
export const PAGE_SIZE=200;
export async function collectIds(db,{pageSize=PAGE_SIZE}={}){
  if(!Number.isInteger(pageSize)||pageSize<1)throw new Error('pageSize không hợp lệ: '+pageSize);
  const ids=new Set();
  for(let after=null;;){
    const page=await readMany(after===null
      ?db.prepare('SELECT id FROM room_reward_quarantine WHERE reason=? ORDER BY id LIMIT ?').bind(RECEIPT_MISMATCH,pageSize)
      :db.prepare('SELECT id FROM room_reward_quarantine WHERE reason=? AND id>? ORDER BY id LIMIT ?').bind(RECEIPT_MISMATCH,after,pageSize),{id:'s'},'quarantine');
    for(const row of page)ids.add(row.id);
    if(page.length<pageSize)break;
    after=page[page.length-1].id;
  }
  const ledger=await ledgerExists(db);
  const conflicts=new Map();
  if(ledger)for(let after=null;;){
    const page=await readMany(after===null
      ?db.prepare('SELECT id,grant_hash,reason,grant,first_seen,last_seen FROM room_reward_conflicts WHERE resolved=0 ORDER BY id,grant_hash LIMIT ?').bind(pageSize)
      :db.prepare('SELECT id,grant_hash,reason,grant,first_seen,last_seen FROM room_reward_conflicts WHERE resolved=0 AND (id>? OR (id=? AND grant_hash>?)) ORDER BY id,grant_hash LIMIT ?').bind(after.id,after.id,after.grant_hash,pageSize),
      (({resolved,...rest})=>rest)(LEDGER_ROW_SHAPE),'ledger');
    for(const row of page){ids.add(row.id);(conflicts.get(row.id)||conflicts.set(row.id,[]).get(row.id)).push(row);}
    if(page.length<pageSize)break;
    after=page[page.length-1];
  }
  for(const rows of conflicts.values())rows.sort((a,b)=>a.first_seen-b.first_seen||(a.grant_hash<b.grant_hash?-1:a.grant_hash>b.grant_hash?1:0));
  return {ids:[...ids].sort(),conflicts,ledger};
}
const FIELD_DIFFS=(receipt,grant,expectedPayload)=>[
  ['payload',receipt.payload,expectedPayload],['exp',receipt.exp_sql,String(grant.kn)],['zone',receipt.zone,grant.zone],['slot',receipt.slot,grant.slot],
  ['user_id',receipt.user_id,grant.uid??null],['character_id',receipt.character_id,grant.characterId??null]
].filter(([,a,b])=>a!==b).map(([field,receiptValue,grantValue])=>({field,receipt:receiptValue,grant:grantValue}));
// Đọc lại trạng thái hiện tại của một id và phân loại. Không ghi gì.
export async function inspect(db,id,versions=[]){
  const state=settlementOf(await readOne(settlementStatement(db,id),SETTLEMENT_SHAPE,'settlement',{required:true}));
  const {receipt,quarantine}=state;
  const pin=quarantine?.reason===RECEIPT_MISMATCH?quarantine:null;
  const entry={id,class:'report',action:ACTION.report,claimed:receipt?.claimed??null,
    receipt:receipt&&{user_id:receipt.user_id,slot:receipt.slot,character_id:receipt.character_id,zone:receipt.zone,exp:receipt.exp_sql,claimed:receipt.claimed,payload:receipt.payload},
    quarantine:quarantine&&{reason:quarantine.reason,payload:quarantine.payload},grant:null,versions:[],note:''};
  const plan={state,pin};
  // Hash để người vận hành đối chiếu từ dry-run với bằng chứng outbox: --apply phải truyền lại đúng grantHash (xem applyUnpin).
  entry.quarantineHash=quarantine?await sha256Hex(quarantine.payload):null;entry.receiptHash=receipt?await sha256Hex(JSON.stringify(entry.receipt)):null;entry.grantHash=null;
  const note=(cls,text,action=ACTION.report)=>{entry.class=cls;entry.action=action;entry.note=(entry.note+text).trim();return {entry,state,plan};};
  // Grant đã lưu: bản đã ghim (quarantine) là bằng chứng gốc; sổ conflict (nhiều phiên bản) là dự phòng khi chưa ghim.
  const parsed=[];
  // Hàng sổ chỉ đáng tin khi khóa `grant_hash` đúng bằng hash TÍNH LẠI từ cột `grant` (cùng hàm grantHash của sản phẩm): hàng sổ bị sửa/hỏng
  // (khóa của A nhưng nội dung B) có thể làm ta gỡ ghim A rồi đóng hàng chứa B.
  for(const v of versions){const g=plain(v.grant);let computed=null;try{computed=g?await grantHash(g):null;}catch{computed=null;}parsed.push({hash:v.grant_hash,reason:v.reason,first_seen:v.first_seen,last_seen:v.last_seen,grant:g,raw:v.grant,computed});}
  entry.versions=parsed.map(v=>({hash:v.hash,reason:v.reason,first_seen:v.first_seen,last_seen:v.last_seen,grant:v.grant,raw:v.grant?undefined:String(v.raw??'').slice(0,4000),hashOk:v.computed===v.hash}));
  const pinned=pin&&pin.whole?plain(pin.payload):null;
  const fallback=[...parsed].filter(v=>v.grant).sort((a,b)=>b.last_seen-a.last_seen)[0]?.grant??null;
  const grant=pin?pinned:fallback;
  if(!grant||grant.id!==id)return note('grant-unreadable','không đọc được grant đầy đủ khớp id (quarantine bị cắt, JSON hỏng, hoặc sổ conflict trống)');
  entry.grant=withoutSealed(grant);
  plan.grant=entry.grant;plan.hash=await grantHash(grant);entry.grantHash=plan.hash;
  // Hàng sổ chưa resolved có grant_hash KHÁC hash tính lại từ chính cột `grant` của nó (hoặc grant không đọc được): sổ hỏng/bị sửa. Hàng sổ cùng khóa
  // với grant đã ghim phải chứa đúng grant đó (so với quarantine qua hash). Không tin hàng nào của id: b-verify-manual, từ chối apply.
  const corrupt=parsed.filter(v=>v.computed!==v.hash);
  if(corrupt.length){entry.reason='ledger-row-corrupt';return note('b-verify-manual',`ledger-row-corrupt: ${corrupt.length} hàng sổ conflict chưa resolved của id có grant_hash (${corrupt.map(v=>v.hash).join(', ')}) KHÔNG bằng hash tính lại từ cột grant của chính hàng đó (hàng sổ hỏng hoặc bị sửa): không tự gỡ ghim/dọn/resolve, xác minh thủ công theo runbook mục 4`,ACTION.verify);}
  // Mọi hàng sổ chưa resolved của id này có grant_hash khác grant đang xét = một phiên bản grant khác của cùng id (outbox bị ghi
  // đè): không có bản nào được tự gỡ ghim/dọn khi còn phiên bản khác chưa được người xác minh (b-verify-manual).
  const others=parsed.filter(v=>v.hash!==plan.hash);
  const own=parsed.find(v=>v.hash===plan.hash);
  plan.lastSeen=own?own.last_seen:null;plan.ownGrant=own?own.raw:null;   // nội dung cột `grant` đã đọc: cũng được guard (cùng khóa/resolved/last_seen)
  const manualVersions=()=>note('b-verify-manual',`sổ conflict còn ${others.length} phiên bản grant khác chưa resolved cùng id (xem versions): không tự gỡ ghim/dọn, xác minh thủ công theo runbook mục 4`,ACTION.verify);
  const applyNote=()=>` --apply cần --confirm-outbox-checked, --confirm-claim-cas-deployed, --grant-hash ${plan.hash}, --receipt-hash <hash|none>, --quarantine-hash <hash|none> VÀ --target <token> (hash và target.token lấy từ dry-run). ${OUTBOX_NOTE} ${CLAIM_CAS_NOTE}`;
  const otherQuarantine=()=>note('b-verify-manual',`receipt khớp grant và sổ còn phiên bản chưa resolved, nhưng còn quarantine lý do ${quarantine.reason} (không phải receipt-mismatch): chỉ báo cáo, không gỡ/dọn; xác minh thủ công theo runbook mục 4`,ACTION.verify);
  if(!receipt)return note('no-receipt','không có receipt: grant chưa được publish hoặc đã bị xóa; không có gì để gỡ');
  if(!receipt.whole)return note('receipt-unreadable','payload receipt đọc không trọn vẹn');
  const supported=ROOM_GRANT_KINDS.includes(grant.kind);
  // claimed=1 không bao giờ bị thu hồi. Chỉ khi còn quarantine receipt-mismatch của chính grant này mới xét dọn (paid-cleanup, bên dưới).
  if(receipt.claimed===1&&!((pin||parsed.length)&&supported))return note('c-claimed','receipt đã claimed=1: không thu hồi, chỉ ghi nhận',ACTION.claimed);
  if(!supported)return note('unsupported-kind','loại grant không phải room-reward ('+grant.kind+'): đối soát thủ công');
  // Vị trí: LUÔN đọc hàng room_reward_positions của receipt (mọi nhánh apply) vì nó cũng quyết định "receipt này thuộc đích nào".
  // Grant mang producer/sequence: hàng khác producer/sequence của grant là mâu thuẫn, thiếu hàng thì không (cùng luật publishGrants).
  // Grant KHÔNG mang producer/sequence: receipt đã có hàng position là nguồn khác mà grant không chứng minh được -> b-verify-manual;
  // vắng thì phải còn vắng (guard NOT EXISTS trong S1/S2/S3 và p_present trong snapshot cuối).
  let position;
  try{position=receiptPosition(grant);}catch{return note('position-mismatch','grant mang producer/sequence không hợp lệ: không gỡ ghim');}
  plan.position=position;
  const row=await readOne(db.prepare('SELECT producer,sequence FROM room_reward_positions WHERE receipt_id=?').bind(id),POSITION_SHAPE,'position');
  entry.position={grant:position,row:row?{producer:row.producer,sequence:row.sequence}:null};
  // receiptHash phủ CẢ hàng position đã đọc (T09-B13 concern 1): apply chỉ chạy khi position vẫn đúng như dry-run đã duyệt, không chỉ như lúc inspect của chính lần apply.
  entry.receiptHash=await sha256Hex(JSON.stringify({receipt:entry.receipt,position:entry.position.row}));
  if(position){
    if(row&&!(row.producer===position.producer&&row.sequence===position.sequence))return note('position-mismatch','hàng room_reward_positions của receipt lệch producer/sequence của grant: sửa payload là không đủ, không gỡ ghim; xác minh thủ công');
  }else if(row)return note('b-verify-manual',`receipt đã có hàng room_reward_positions (${row.producer}#${row.sequence}) nhưng grant đã lưu KHÔNG mang producer/sequence: vị trí đến từ nguồn khác mà grant không chứng minh được; không gỡ ghim/dọn, xác minh thủ công theo runbook mục 4`,ACTION.verify);
  // Ánh xạ chủ sở hữu khi grant không mang uid: roomGrantReceiptMatches suy uid từ users.ten=grant.account. Ánh xạ đó phải còn đúng trong từng lệnh ghi và ở snapshot cuối.
  plan.account=!Number.isSafeInteger(grant.uid)&&typeof grant.account==='string'?grant.account:null;
  // Chủ sở hữu: room_rewards không có FK tới characters và API xóa nhân vật vẫn cho phép khi receipt claimed=2. Nhân vật (character_id) của
  // receipt phải còn tồn tại và thuộc đúng (user_id, slot) cùng user còn tồn tại; không thì không gỡ ghim/dọn (owner mất: xác minh thủ công).
  const owner=await readOne(db.prepare('SELECT 1 AS ok FROM characters c JOIN users u ON u.id=c.user_id WHERE c.id=? AND c.user_id=? AND c.slot=?').bind(receipt.character_id,receipt.user_id,receipt.slot),{ok:'n'},'owner');
  entry.owner={present:!!owner,character_id:receipt.character_id,user_id:receipt.user_id,slot:receipt.slot};
  if(!owner)return note('b-verify-manual',`owner mất: nhân vật ${receipt.character_id} (user ${receipt.user_id}, slot ${receipt.slot}) của receipt không còn tồn tại hoặc không còn thuộc đúng user/slot: không gỡ ghim/dọn, xác minh thủ công theo runbook mục 4`,ACTION.verify);
  const matches=await roomGrantReceiptMatches(db,grant,receipt);
  entry.matches=matches;
  if(receipt.claimed===1){
    // Receipt đã được trả (claim của bản cũ bỏ qua quarantine, hoặc claim chen giữa lúc gỡ ghim) nhưng quarantine receipt-mismatch còn.
    if(!matches)return note('c-claimed','receipt đã claimed=1 và KHÁC grant đã lưu: không thu hồi, chỉ ghi nhận (quarantine giữ nguyên nếu còn)',ACTION.claimed);
    if(others.length)return manualVersions();
    if(!pin&&quarantine)return otherQuarantine();
    if(!pin)return note('ledger-resume','receipt claimed=1 khớp grant, không còn quarantine nào, sổ conflict còn đúng một phiên bản chưa resolved (một lần gỡ ghim dừng ở S3): chỉ resolve sổ, không động vào receipt.'+applyNote(),ACTION.unpin);
    return note('paid-cleanup','receipt đã claimed=1, khớp grant đã ghim, quarantine receipt-mismatch còn: dọn quarantine + resolve sổ, không động vào receipt.'+applyNote(),ACTION.unpin);
  }
  if(!matches){
    entry.evidence={receiptNow:entry.receipt,grantStored:entry.grant,expectedReceiptPayload:roomRewardPayload(grant),diff:FIELD_DIFFS(receipt,grant,roomRewardPayload(grant))};
    return note('b-verify-manual','receipt hiện có KHÁC grant đã lưu. Không tự gỡ ghim, không mặc định cấp bù: ca B7 là receipt đúng (A) còn grant lưu là bản outbox bị ghi đè (B) và cấp bù B sẽ trả sai. Xác minh thủ công bằng evidence.diff rồi quyết định theo runbook',ACTION.verify);
  }
  if(receipt.claimed===2){
    if(!pin)return note('claim-isolated','claimed=2 không do receipt-mismatch ghim (cô lập khi claim hoặc thiếu bằng chứng): không gỡ');
    if(others.length)return manualVersions();
    return note('a-unpin','receipt và vị trí khớp grant: có thể gỡ ghim.'+applyNote(),ACTION.unpin);
  }
  if(receipt.claimed===0){
    if(pin){
      if(others.length)return manualVersions();
      return note('a-unpin-resume','một lần gỡ ghim trước đó dừng giữa chừng (claimed=0 còn quarantine receipt-mismatch), receipt khớp grant: chạy lại --apply để xóa quarantine.'+applyNote(),ACTION.unpin);
    }
    if(parsed.length){
      if(others.length)return manualVersions();
      if(quarantine)return otherQuarantine();
      return note('ledger-resume','receipt claimed=0 khớp grant, không còn quarantine nào, sổ conflict còn đúng một phiên bản chưa resolved (một lần gỡ ghim dừng ở S3 hoặc receipt đã được sửa khớp): chỉ resolve sổ.'+applyNote(),ACTION.unpin);
    }
    return note('matches-unpinned','receipt khớp grant, chưa ghim: publisher sẽ ACK ở lần flush sau');
  }
  return note('unknown-claimed','giá trị claimed lạ: '+receipt.claimed);
}
export async function dryRun(db,{pageSize}={}){
  const {ids,conflicts,ledger}=await collectIds(db,{pageSize});
  const entries=[];
  for(const id of ids)entries.push((await inspect(db,id,conflicts.get(id))).entry);
  return {mode:'dry-run',ledger,count:entries.length,entries};
}
// Dry-run `--id`: đọc TRỰC TIẾP trạng thái của một id (receipt, quarantine, position và MỌI hàng sổ, kể cả đã resolved), không phụ thuộc id có
// còn nằm trong tập conflict/quarantine hay không (sau S2 đã commit mà chưa có hàng sổ thì id không còn trong collectIds).
// Đọc ĐÚNG một id: bảng sổ có tồn tại không và MỌI hàng sổ của id (kể cả đã resolved). Dùng chung cho dry-run --id và --apply.
async function readTarget(db,id){
  const ledger=await ledgerExists(db);
  const rows=ledger?await readMany(db.prepare('SELECT id,grant_hash,reason,grant,first_seen,last_seen,resolved FROM room_reward_conflicts WHERE id=? ORDER BY first_seen,grant_hash').bind(id),LEDGER_ROW_SHAPE,'ledger của id'):[];
  return {ledger,rows};
}
export async function dryRunId(db,id){
  const {ledger,rows}=await readTarget(db,id);
  const {entry}=await inspect(db,id,rows.filter(r=>!r.resolved));
  const position=await readOne(db.prepare('SELECT producer,sequence FROM room_reward_positions WHERE receipt_id=?').bind(id),POSITION_SHAPE,'position');
  return {mode:'dry-run-id',ledger,id,count:1,entries:[entry],position:position?{producer:position.producer,sequence:position.sequence}:null,
    ledgerRows:rows.map(r=>({hash:r.grant_hash,reason:r.reason,first_seen:r.first_seen,last_seen:r.last_seen,resolved:!!r.resolved,grant:plain(r.grant)}))};
}
// Các ca cần người xác minh (không tự sửa): ghi JSONL bằng chứng để đính vào hồ sơ duyệt.
export const evidenceLines=report=>report.entries.filter(e=>e.class==='b-verify-manual'||e.class==='position-mismatch'||e.class==='grant-unreadable').map(e=>JSON.stringify({target:report.target??null,id:e.id,class:e.class,note:e.note,receiptNow:e.receipt,grantStored:e.grant,quarantine:e.quarantine?{reason:e.quarantine.reason,payload:String(e.quarantine.payload??'').slice(0,4000)}:null,evidence:e.evidence??null,position:e.position??null,versions:e.versions}));
// Định danh đích D1: mỗi dòng audit và đầu ra dry-run mang {db, config, mode, databaseIds}, để đối chiếu với hồ sơ duyệt và phân biệt staging
// với production có cùng grantHash. databaseIds lấy từ khối [[...d1_databases]] của config khớp --db (theo database_name hoặc binding): có thể
// có nhiều khối (top-level và [env.*]); không đọc được/không khớp thì mảng rỗng (khi đó chỉ có tên --db và --config).
export function d1Identity(configText,db){
  const blocks=[];let cur=null;
  for(const line of String(configText).split(/\r?\n/)){
    const header=line.match(/^\s*(\[\[?)\s*([^\]]+?)\s*\]\]?\s*(#.*)?$/);
    if(header){cur=header[1]==='[['&&/d1_databases$/.test(header[2])?{section:header[2]}:null;if(cur)blocks.push(cur);continue;}
    const kv=cur&&line.match(/^\s*(binding|database_name|database_id)\s*=\s*"([^"]*)"/);
    if(kv)cur[kv[1]]=kv[2];
  }
  return blocks.filter(b=>b.database_name===db||b.binding===db).map(b=>({section:b.section,database_name:b.database_name??null,binding:b.binding??null,database_id:b.database_id??null}));
}

const receiptGuard='id=? AND claimed=? AND user_id=? AND slot=? AND character_id IS ? AND zone=? AND CAST(exp AS TEXT)=? AND payload=?';
const receiptArgs=(id,claimed,r)=>[id,claimed,r.user_id,r.slot,r.character_id,r.zone,r.exp_sql,r.payload];
// P1: mọi hàng/field đọc lúc inspect được guard lại trong từng lệnh ghi theo kiểu "đúng như đã đọc": có thì phải còn đúng, vắng thì phải còn vắng.
// Vị trí (mọi nhánh apply): lúc inspect có hàng thì hàng đó phải còn và còn đúng producer/sequence; vắng thì phải còn vắng (kể cả grant không mang position).
const positionGuard=row=>row?' AND EXISTS(SELECT 1 FROM room_reward_positions WHERE receipt_id=? AND producer=? AND sequence=?)':' AND NOT EXISTS(SELECT 1 FROM room_reward_positions WHERE receipt_id=?)';
const positionArgs=(id,row)=>row?[id,row.producer,row.sequence]:[id];
// Phiên bản grant khác chưa resolved xuất hiện sau inspect chặn việc ghi (kiểm lại TRONG câu lệnh ghi).
// Bảng sổ: có thì không được có phiên bản grant KHÁC chưa resolved; vắng lúc inspect thì phải còn vắng.
const versionsGuard=ledger=>ledger?' AND NOT EXISTS(SELECT 1 FROM room_reward_conflicts WHERE id=? AND resolved=0 AND grant_hash<>?)':" AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND name='room_reward_conflicts')";
const versionsArgs=(id,hash,ledger)=>ledger?[id,hash]:[];
// P1 cho CHÍNH hàng sổ cùng hash: lúc inspect có hàng chưa resolved (id, grant_hash) thì nó phải còn, còn resolved=0 và còn đúng last_seen
// (publisher cập nhật last_seen giữa S1 và S2 làm S2 không xóa quarantine); lúc inspect không có thì phải còn không có. Chỉ khi bảng sổ có mặt.
const ownRowGuard=(ledger,lastSeen)=>!ledger?'':lastSeen!=null?' AND EXISTS(SELECT 1 FROM room_reward_conflicts WHERE id=? AND grant_hash=? AND resolved=0 AND last_seen=? AND grant=?)':' AND NOT EXISTS(SELECT 1 FROM room_reward_conflicts WHERE id=? AND grant_hash=? AND resolved=0)';
const ownRowArgs=(id,hash,ledger,lastSeen,ownGrant)=>!ledger?[]:lastSeen!=null?[id,hash,lastSeen,ownGrant]:[id,hash];
// Chủ sở hữu còn tồn tại (nhân vật của receipt thuộc đúng user/slot, user còn): kiểm lại TRONG mọi câu lệnh ghi, nên nhân vật bị xóa giữa
// inspect và S1 làm S1 thành no-op (noop-guard). character_id NULL cũng không qua guard.
const ownerGuard=' AND EXISTS(SELECT 1 FROM characters c JOIN users u ON u.id=c.user_id WHERE c.id=? AND c.user_id=? AND c.slot=?)';
const ownerArgs=r=>[r.character_id,r.user_id,r.slot];
// Ánh xạ tên tài khoản -> user của receipt (chỉ khi grant không mang uid và chủ sở hữu được suy từ users.ten=grant.account): user_id của receipt phải còn mang đúng tên đó.
const accountGuard=account=>account==null?'':' AND EXISTS(SELECT 1 FROM users WHERE id=? AND ten=?)';
const accountArgs=(r,account)=>account==null?[]:[r.user_id,account];
// Thứ tự fail-closed (xem đầu file). Mọi lệnh guard bằng đúng nội dung đã đọc nên hàng đổi giữa chừng làm lệnh thành no-op.
// opts: position (grant), hash (grant_hash), ledger (bảng sổ tồn tại), lastSeen (last_seen của hàng sổ đã đọc, null nếu không có hàng),
// paid (receipt đã claimed=1: chỉ dọn quarantine + sổ, không có S1).
export function unpinStatements(db,id,{receipt,quarantine},{positionRow=null,hash=null,ledger=false,lastSeen=null,ownGrant=null,account=null,paid=false}={}){
  const vg=versionsGuard(ledger)+ownRowGuard(ledger,lastSeen),va=[...versionsArgs(id,hash,ledger),...ownRowArgs(id,hash,ledger,lastSeen,ownGrant)];
  const s1=paid||!quarantine?null:db.prepare(`UPDATE room_rewards SET claimed=0 WHERE ${receiptGuard}${positionGuard(positionRow)} AND EXISTS(SELECT 1 FROM room_reward_quarantine WHERE id=? AND reason=? AND payload=?)${vg}${ownerGuard}${accountGuard(account)}`)
    .bind(...receiptArgs(id,2,receipt),...positionArgs(id,positionRow),id,RECEIPT_MISMATCH,quarantine.payload,...va,...ownerArgs(receipt),...accountArgs(receipt,account));
  return {unpin:s1,...unpinTail(db,id,{receipt,quarantine},{positionRow,hash,ledger,lastSeen,ownGrant,account,paid})};
}
export function unpinTail(db,id,{receipt,quarantine},{positionRow=null,hash=null,ledger=false,lastSeen=null,ownGrant=null,account=null,paid=false}={}){
  const vg=versionsGuard(ledger)+ownRowGuard(ledger,lastSeen),va=[...versionsArgs(id,hash,ledger),...ownRowArgs(id,hash,ledger,lastSeen,ownGrant)];
  if(!quarantine)return {remove:null};   // lớp ledger-resume: quarantine đã gỡ ở lần trước, chỉ còn S3
  const s2=db.prepare(`DELETE FROM room_reward_quarantine WHERE id=? AND reason=? AND payload=? AND EXISTS(SELECT 1 FROM room_rewards WHERE ${receiptGuard}${positionGuard(positionRow)})${vg}${ownerGuard}${accountGuard(account)}`)
    .bind(id,RECEIPT_MISMATCH,quarantine.payload,...receiptArgs(id,paid?1:0,receipt),...positionArgs(id,positionRow),...va,...ownerArgs(receipt),...accountArgs(receipt,account));
  return {remove:s2};
}
// S3 chỉ resolve ĐÚNG hàng sổ đã đọc (id + grant_hash + resolved=0 + last_seen + nội dung `grant` đã đọc) khi quarantine đã mất, và receipt (đọc lại
// ngay trước S3, đã được kiểm khớp grant) vẫn khớp ở claimed hiện tại. CHỦ SỞ HỮU (user_id, slot, character_id) lấy từ `owner` = receipt ĐÃ ĐỐI SOÁT lúc
// inspect, KHÔNG từ receipt đọc lại: receipt bị thay bằng receipt của người khác trước S3 làm S3 thành 0 hàng. Vị trí còn khớp, và (như S1/S2) không có
// hàng sổ chưa resolved của phiên bản grant KHÁC cho cùng id.
export function resolveStatement(db,id,{receipt,owner=receipt,hash,lastSeen,ownGrant,positionRow=null,account=null}){
  const pinnedReceipt={...receipt,user_id:owner.user_id,slot:owner.slot,character_id:owner.character_id};
  return db.prepare(`UPDATE room_reward_conflicts SET resolved=1 WHERE id=? AND grant_hash=? AND resolved=0 AND last_seen=? AND grant=? AND EXISTS(SELECT 1 FROM room_rewards WHERE ${receiptGuard}${positionGuard(positionRow)}) AND NOT EXISTS(SELECT 1 FROM room_reward_quarantine WHERE id=?)${versionsGuard(true)}${ownerGuard}${accountGuard(account)}`)
    .bind(id,hash,lastSeen,ownGrant,...receiptArgs(id,receipt.claimed,pinnedReceipt),...positionArgs(id,positionRow),id,...versionsArgs(id,hash,true),...ownerArgs(owner),...accountArgs(owner,account));
}
// Mọi đường ghi (S1/S2/S3, paid-cleanup, ledger-resume) đều đi qua changesOf: phản hồi ghi phải có `success === true` VÀ meta.changes là số nguyên.
// Thiếu `success` (ví dụ [{"meta":{"changes":1}}]) là KHÔNG XÁC ĐỊNH (lệnh đã gửi): ném unknown, chuỗi ghi DỪNG ngay (không ghi tiếp).
const changesOf=result=>{
  if(result?.success!==true)throw Object.assign(new Error('phản hồi lệnh ghi không có success=true: không biết lệnh có tác dụng hay không; chạy lại dry-run --id để xem trạng thái'),{unknown:true});
  const n=result.meta?.changes;if(!Number.isInteger(n))throw Object.assign(new Error('không đọc được meta.changes của lệnh ghi: không biết lệnh có tác dụng hay không; chạy lại dry-run để xem trạng thái'),{unknown:true});return n;
};
// Kiểm tra cuối = MỘT câu SELECT duy nhất, một snapshot nhất quán của receipt, quarantine, position, chủ sở hữu (nhân vật + user), sự tồn tại
// của bảng sổ (`ledger_table_present` từ sqlite_master, KHÔNG dùng cờ lúc inspect) và — khi bảng sổ ĐÃ có lúc inspect — số hàng sổ chưa resolved
// của id (subquery, hợp lệ vì bảng đã tồn tại lúc inspect). Bảng biến mất giữa chừng làm câu SELECT lỗi "no such table": đó là lỗi đọc (không
// bao giờ `applied`, báo unknown-result). Bảng VẮNG lúc inspect: câu SELECT không tham chiếu bảng sổ (SQLite không cho tham chiếu bảng vắng);
// nếu `ledger_table_present`=1 thì bảng vừa xuất hiện → partial (không cần đọc hàng sổ), nếu =0 thì không có gì để đọc. Không còn khe giữa hai câu.
const finalSnapshotStatement=(db,id,ledger,account=null)=>db.prepare(`SELECT r.id AS rid,r.user_id,r.slot,r.character_id,r.zone,r.exp,CAST(r.exp AS TEXT) AS exp_sql,r.payload,length(CAST(r.payload AS BLOB)) AS bytes,r.claimed,q.id AS qid,q.reason AS q_reason,q.payload AS q_payload,length(CAST(q.payload AS BLOB)) AS q_bytes,p.receipt_id IS NOT NULL AS p_present,p.producer AS p_producer,p.sequence AS p_sequence,EXISTS(SELECT 1 FROM characters c JOIN users u ON u.id=c.user_id WHERE c.id=r.character_id AND c.user_id=r.user_id AND c.slot=r.slot) AS owner_ok,EXISTS(SELECT 1 FROM users WHERE id=r.user_id AND ten=?) AS owner_account_matches,(SELECT count(*) FROM sqlite_master WHERE type='table' AND name='room_reward_conflicts') AS ledger_table_present${ledger?',(SELECT count(*) FROM room_reward_conflicts WHERE id=? AND resolved=0) AS open_rows,(SELECT group_concat(grant_hash) FROM room_reward_conflicts WHERE id=? AND resolved=0) AS open_hashes':''} FROM (SELECT 1) LEFT JOIN room_rewards r ON r.id=? LEFT JOIN room_reward_quarantine q ON q.id=? LEFT JOIN room_reward_positions p ON p.receipt_id=?`)
  .bind(account,...(ledger?[id,id]:[]),id,id,id);
// `audit(line)` nối một dòng JSON vào file audit; được gọi TRƯỚC khi ghi (intent) và SAU khi ghi (kết quả). Lỗi audit TRƯỚC chặn việc ghi.
// Trả {status}: applied | noop-guard | partial. partial = lệnh đầu đã chạy nhưng chuỗi chưa xong; trạng thái đó vẫn an toàn
// (receipt claimed=0 còn quarantine thì claim bị chặn), `cleanup` nói cách hoàn tất.
export async function applyUnpin(db,id,{audit,now=()=>new Date().toISOString(),operator=null,confirmOutboxChecked=false,confirmClaimCasDeployed=false,expectedGrantHash=null,expectedReceiptHash=null,expectedQuarantineHash=null,target=null}){
  if(typeof audit!=='function')throw new Error('refuse: --apply cần --audit');
  if(!id)throw new Error('refuse: --apply cần --id');
  // Chỉ đọc ĐÚNG id đích (receipt, quarantine, position, owner, mọi hàng sổ của id): backlog không liên quan không được tải về (D1 giới hạn kích thước kết quả).
  const {ledger,rows}=await readTarget(db,id);
  const unresolved=rows.filter(r=>!r.resolved);
  const {entry,plan}=await inspect(db,id,unresolved);
  if(!plan.pin&&!unresolved.length)throw new Error('refuse: id không có trong quarantine receipt-mismatch hay sổ conflict chưa resolved: '+id);
  if(entry.action!==ACTION.unpin)throw new Error('refuse: '+id+' thuộc loại '+entry.class+', không gỡ ghim ('+entry.note+')');
  if(!confirmOutboxChecked)throw new Error('refuse: '+id+' ('+entry.class+') cần --confirm-outbox-checked. '+OUTBOX_NOTE+'. Audit ghi cờ, hash và operator');
  // Điều kiện TIÊN QUYẾT (lời xác nhận của người vận hành, máy không kiểm chứng được): không còn claimer thiếu CAS theo nội dung.
  if(!confirmClaimCasDeployed)throw new Error('refuse: '+id+' ('+entry.class+') cần --confirm-claim-cas-deployed. '+CLAIM_CAS_NOTE);
  if(!expectedGrantHash)throw new Error('refuse: '+id+' ('+entry.class+') cần --grant-hash <hash> (grantHash hiện tại: '+entry.grantHash+'), lấy từ dry-run --id '+id+' và đối chiếu với bằng chứng outbox. '+OUTBOX_NOTE);
  if(expectedGrantHash!==entry.grantHash)throw new Error('refuse: --grant-hash '+expectedGrantHash+' KHÔNG khớp phiên bản grant hiện tại của '+id+' ('+entry.grantHash+'): trạng thái đã đổi sau dry-run hoặc đã đối chiếu nhầm phiên bản. Không ghi gì; chạy lại dry-run --id '+id+' và đối chiếu lại bằng chứng outbox');
  // receiptHash/quarantineHash của dry-run đã duyệt (giá trị `none` khi vắng, đúng như dry-run in ra): receipt hay quarantine đã đổi (ví dụ claimed 2->1) -> từ chối.
  for(const [flag,expected,current] of [['--receipt-hash',expectedReceiptHash,entry.receiptHash],['--quarantine-hash',expectedQuarantineHash,entry.quarantineHash]]){
    if(!expected)throw new Error('refuse: '+id+' ('+entry.class+') cần '+flag+' <hash|none> (hiện tại: '+(current??'none')+'), lấy từ dry-run --id '+id+' (cùng --grant-hash và --target)');
    if(expected!==(current??'none'))throw new Error('refuse: '+flag+' '+expected+' KHÔNG khớp trạng thái hiện tại của '+id+' ('+(current??'none')+'): receipt/quarantine đã đổi sau dry-run đã duyệt. Không ghi gì; chạy lại dry-run --id '+id+' và đối chiếu lại');
  }
  const resume=entry.class==='a-unpin-resume',ledgerResume=entry.class==='ledger-resume',paid=entry.class==='paid-cleanup',action=paid?'paid-cleanup':resume?'unpin-resume':ledgerResume?'ledger-resume':'unpin';
  const positionRow=entry.position?.row??null;   // hàng position ĐÃ đọc lúc inspect (null = vắng): mọi lệnh ghi guard "đúng như đã đọc"
  const set=unpinStatements(db,id,plan.state,{positionRow,hash:plan.hash,ledger,lastSeen:plan.lastSeen,ownGrant:plan.ownGrant,account:plan.account,paid});
  if(resume||ledgerResume)set.unpin=null;   // S1 đã chạy ở lần trước: chỉ làm tiếp S2/S3
  if(ledgerResume)set.remove=null;          // S2 cũng đã xong (không còn quarantine): chỉ còn S3
  const hasLedgerRow=ledger&&plan.hash&&plan.lastSeen!=null;
  if(db.maxSqlLength){
    // S3 được dựng sau khi đọc lại receipt; kích thước ước lượng bằng receipt đã đọc (claimed 0/1 cùng độ dài).
    const probe=hasLedgerRow?[resolveStatement(db,id,{receipt:plan.state.receipt,hash:plan.hash,lastSeen:plan.lastSeen,ownGrant:plan.ownGrant,positionRow,account:plan.account})]:[];
    for(const s of [set.unpin,set.remove,...probe].filter(Boolean))if(inlineSql(s._sql,s._args).length>db.maxSqlLength)throw new Error('refuse: câu lệnh ghi dài quá giới hạn dòng lệnh ('+db.maxSqlLength+' ký tự) của môi trường này; chạy công cụ từ shell không giới hạn hoặc xử lý thủ công theo runbook');
  }
  const changes={receipt:null,quarantine:null,ledger:null};
  const before={receipt:entry.receipt,quarantine:entry.quarantine,grant:entry.grant,position:entry.position??null};
  audit({at:now(),operator,id,action,target,status:'intent',confirmOutboxChecked,confirmClaimCasDeployed,grantHash:entry.grantHash,quarantineHash:entry.quarantineHash,receiptHash:entry.receiptHash,before});
  const finish=(status,extra={})=>{
    const line={at:now(),operator,id,action,target,status,confirmOutboxChecked,confirmClaimCasDeployed,grantHash:entry.grantHash,quarantineHash:entry.quarantineHash,receiptHash:entry.receiptHash,changes:{...changes},...extra};
    // Lỗi ghi audit SAU thao tác không được che kết quả D1 (T09-B13 concern 5): trả kết quả thật kèm auditError.
    try{audit(line);}catch(e){extra={...extra,auditError:String(e?.message??e)};}
    return {id,applied:status==='applied',status,changes:{...changes},...extra};
  };
  // Pha hiện tại (`step`): 'receipt' (S1, ghi) / 'quarantine' (S2, ghi) / 'read-before-S3' (đọc) / 'ledger' (S3, ghi) / 'read-final' (đọc). `sent` = các lệnh ghi ĐÃ GỬI
  // (kể cả khi kết quả không nhận được) để thông điệp và audit nói đúng lệnh nào đã đi và trạng thái nào chưa được xác minh.
  let step='receipt';const sent=[];
  // Chỉ ghi nhận một lệnh là ĐÃ GỬI khi nó thật sự được gửi: kiểm tra trước khi gửi (config gốc đổi) ném lỗi `notSent` và lệnh KHÔNG vào `sent`.
  const send=async(name,statement)=>{try{const r=await statement.run();sent.push(name);return r;}catch(e){if(!e||!e.notSent)sent.push(name);throw e;}};
  try{
    if(set.unpin){
      changes.receipt=changesOf(await send('S1',set.unpin));
      if(changes.receipt===0)return finish('noop-guard');   // không có gì đổi: guard chặn (receipt/quarantine/vị trí/phiên bản grant đã đổi)
    }
    if(set.remove){
      step='quarantine';
      changes.quarantine=changesOf(await send('S2',set.remove));
      if(changes.quarantine===0){
        if(!set.unpin)return finish('noop-guard');
        // meta.changes=0 KHÔNG chứng minh trạng thái: một lần apply khác có thể đã xóa quarantine, hoặc guard đổi giữa hai lệnh.
        return finish('partial',{cleanup:`S2 trả meta.changes=0 cho ${id}: điều này KHÔNG chứng minh quarantine còn hay claim bị chặn (một lần apply khác có thể đã xóa quarantine, hoặc receipt/quarantine/vị trí đã đổi). Chạy dry-run --id ${id} đọc lại trạng thái rồi mới chạy tiếp (lớp hiện tại quyết định lệnh apply kế tiếp).`});
      }
    }
    if(hasLedgerRow){
      step='read-before-S3';
      // Đọc lại receipt SAU S2: nó có thể đã đổi payload/EXP khi vẫn claimed=0 (hoặc bị claim). Chỉ resolve khi vẫn khớp grant theo đúng vị từ của sản phẩm.
      const fresh=settlementOf(await readOne(settlementStatement(db,id),SETTLEMENT_SHAPE,'settlement trước S3',{required:true})).receipt;
      // Receipt đọc lại phải còn đúng CHỦ SỞ HỮU đã đối soát (user_id, slot, character_id như lúc inspect): grant không mang uid suy chủ từ tên tài khoản nên
      // tên đổi A->B kèm receipt cùng id bị thay bằng receipt của B vẫn "khớp" vị từ sản phẩm; tuple lệch -> partial, KHÔNG gửi S3.
      const r0=plan.state.receipt,sameOwner=fresh&&fresh.user_id===r0.user_id&&fresh.slot===r0.slot&&fresh.character_id===r0.character_id;
      const sound=sameOwner&&fresh.whole&&(fresh.claimed===0||fresh.claimed===1)&&await roomGrantReceiptMatches(db,plan.grant,fresh);
      if(!sound)return finish('partial',{cleanup:`quarantine đã gỡ nhưng receipt ${id} không còn khớp grant đã lưu hoặc không còn đúng chủ sở hữu đã đối soát (đã đổi sau khi đọc): KHÔNG gửi S3. Không khẳng định trạng thái hiện tại của sổ. ${REDO(id)}`});
      step='ledger';
      changes.ledger=changesOf(await send('S3',resolveStatement(db,id,{receipt:fresh,owner:r0,hash:plan.hash,lastSeen:plan.lastSeen,ownGrant:plan.ownGrant,positionRow,account:plan.account})));
      // Hàng sổ/receipt/vị trí không còn khớp guard (conflict mới, receipt đổi lần nữa, vị trí đổi): KHÔNG báo applied.
      if(changes.ledger===0)return finish('partial',{cleanup:`guard của S3 không khớp cho ${id} (meta.changes=0). Điều này chỉ cho biết lệnh S3 này không cập nhật hàng nào; KHÔNG khẳng định trạng thái hiện tại của sổ (hàng sổ/receipt/vị trí/chủ sở hữu/phiên bản cạnh tranh có thể đã đổi sau khi đọc, hoặc một lần apply đồng thời có thể đã resolve hay xóa hàng). ${REDO(id)}`});
    }
    // Kiểm tra cuối cho MỌI nhánh (kể cả khi lúc inspect chưa có hàng sổ nên không có bước đọc lại trước S3), bằng MỘT snapshot đầy đủ:
    // receipt khớp grant (claimed 0/1, nguyên vẹn), không còn quarantine nào, position khớp grant (hoặc vắng đúng như lúc inspect), chủ sở hữu
    // còn đúng (cùng user_id/slot/character_id như lúc inspect và nhân vật+user còn tồn tại). Lệch bất kỳ -> partial, không báo applied.
    step='read-final';
    const snap=await readOne(finalSnapshotStatement(db,id,ledger,plan.account),ledger?{...SNAPSHOT_SHAPE,...SNAPSHOT_LEDGER_SHAPE}:SNAPSHOT_SHAPE,'snapshot cuối',{required:true});
    const tablePresent=snap.ledger_table_present>0;   // đọc TRONG snapshot, không dùng cờ lúc inspect
    const last=settlementOf(snap),r0=plan.state.receipt,pos0=entry.position?.row??null;
    const reasons=[];
    // Khớp receipt<->grant TRONG snapshot, không truy vấn lại chủ sở hữu ngoài snapshot: owner_ok (nhân vật của receipt thuộc đúng (user_id, slot)) và owner_account_matches
    // (users.ten của user_id của receipt là grant.account) đã nằm trong cùng MỘT câu SELECT. Cùng vị từ với sản phẩm (grantReceiptMatchesOwner), chủ sở hữu suy từ snapshot.
    const safe=Number.isSafeInteger,g=plan.grant,rc=last.receipt;
    let matchesNow=false;
    if(rc&&rc.whole&&(rc.claimed===0||rc.claimed===1)){
      const charOfReceipt=snap.owner_ok&&rc.slot===g.slot?rc.character_id:undefined;
      let ownerUid=g.uid,ownerCharacter=g.characterId;
      if(!safe(ownerUid)||!safe(ownerCharacter)){
        if(safe(ownerUid))ownerCharacter=rc.user_id===ownerUid?charOfReceipt:undefined;
        else{ownerUid=snap.owner_account_matches?rc.user_id:undefined;ownerCharacter=safe(ownerCharacter)?ownerCharacter:snap.owner_account_matches?charOfReceipt:undefined;}
      }
      matchesNow=grantReceiptMatchesOwner(g,rc,ownerUid,ownerCharacter);
    }
    if(!matchesNow)reasons.push('receipt không còn khớp grant ở claimed 0/1 (đã đổi payload/EXP/claimed hoặc bị xóa)');
    if(last.quarantine)reasons.push('còn/đã thêm quarantine lý do '+last.quarantine.reason);
    // Position (mọi nhánh): có hàng lúc inspect thì phải còn đúng hàng đó; vắng lúc inspect thì phải còn vắng (cùng nguyên tắc với guard trong lệnh ghi).
    if(!(snap.p_present?pos0!==null&&snap.p_producer===pos0.producer&&snap.p_sequence===pos0.sequence:pos0===null))reasons.push('hàng room_reward_positions không còn đúng như lúc đọc (đổi producer/sequence, mới xuất hiện hoặc đã mất)');
    if(!last.receipt||!r0||last.receipt.user_id!==r0.user_id||last.receipt.slot!==r0.slot||last.receipt.character_id!==r0.character_id||!snap.owner_ok)reasons.push('chủ sở hữu (nhân vật/user theo user_id, slot, character_id) không còn đúng hoặc đã bị xóa');
    if(plan.account!==null&&!snap.owner_account_matches)reasons.push('tên tài khoản của grant không còn ánh xạ tới user_id của receipt (grant không mang uid: chủ sở hữu suy từ users.ten)');
    // Bảng sổ: có lúc inspect thì phải còn có; vắng lúc inspect thì phải còn vắng (bảng xuất hiện giữa chừng nghĩa là có thể đã có conflict ghi vào).
    if(tablePresent!==ledger)reasons.push(ledger?'bảng sổ conflict không còn tồn tại':'bảng sổ conflict vừa xuất hiện sau khi đọc (lúc inspect chưa có): có thể đã có conflict ghi vào, dry-run lại');
    if(reasons.length)return finish('partial',{cleanup:`các lệnh ghi đã chạy nhưng kiểm tra cuối (một snapshot) cho thấy trạng thái của ${id} lệch: ${reasons.join('; ')}. KHÔNG báo applied. ${REDO(id)}`});
    // Không còn hàng sổ chưa resolved nào (S3 đã resolve đúng hàng đã đọc): hàng mới (publisher ghi sau khi đọc) hoặc phiên bản khác nghĩa là conflict VẪN MỞ.
    // Số hàng đến từ CHÍNH snapshot ở trên (bảng có lúc inspect); bảng vắng lúc inspect và vắng ở snapshot thì không có hàng nào.
    const open=ledger?snap:{open_rows:0,open_hashes:null};
    if(open.open_rows>0){
      return finish('applied-ledger-pending',{ledgerUnresolved:String(open.open_hashes).split(','),cleanup:`receipt/quarantine của ${id} đã xử lý nhưng sổ conflict còn ${open.open_rows} hàng chưa resolved mà bước S3 không xử lý (hàng mới sau khi đọc, hoặc phiên bản khác): conflict VẪN MỞ. Chạy dry-run --id ${id}: nếu là lớp ledger-resume (một phiên bản, receipt khớp) chạy lại cùng lệnh --apply với --confirm-outbox-checked và --grant-hash hiện tại; nếu là b-verify-manual (nhiều phiên bản) xử lý thủ công theo runbook mục 4`});
    }
    return finish('applied');
  }catch(error){
    // Một lệnh ghi đã GỬI mà lỗi/mất phản hồi/JSON không đọc được là KHÔNG XÁC ĐỊNH: lệnh có thể đã commit. Chỉ lỗi xác định
    // (D1 từ chối câu lệnh: `error.definite`) mới được coi là lệnh chưa có tác dụng. unknown-result không khẳng định gì về trạng thái.
    const definite=error.definite===true&&!error.unknown;
    let status,cleanup,precheckRefused=null;
    if(error.notSent){
      // Kiểm tra TRƯỚC KHI GỬI (config gốc đổi) chặn lệnh ghi: lệnh CHƯA được gửi tới wrangler, không phải phản hồi của D1.
      precheckRefused={receipt:'S1',quarantine:'S2',ledger:'S3'}[step]??step;
      if(!sent.length){status='error';cleanup=`precheck-refused: ${precheckRefused} CHƯA được gửi (${error.message}); chưa gửi lệnh ghi nào, không có gì đổi. Chạy lại dry-run --id ${id}.`;}
      else{status='partial';cleanup=`precheck-refused: ${precheckRefused} CHƯA được gửi (${error.message}); đã gửi ${sent.join(', ')} (kết quả nhận được: ${JSON.stringify(changes)}). Không khẳng định trạng thái hiện tại của quarantine/sổ: chạy dry-run --id ${id} đọc lại rồi mới chạy tiếp.`;}
    }else if(step==='read-before-S3'||step==='read-final'){
      // Lỗi ở pha ĐỌC (SELECT bị từ chối hay không đọc được): không có lệnh ghi nào mới được gửi trong pha này. Nếu trước đó đã gửi lệnh ghi thì chúng CÓ THỂ
      // đã commit và trạng thái chưa được xác minh: unknown-result (KHÔNG phải `error` thuần, KHÔNG nói S3 bị từ chối).
      const what=step==='read-before-S3'?'đọc lại receipt trước S3':'kiểm tra cuối (snapshot)';
      if(!sent.length){status='error';cleanup=`${what} thất bại (${error.message}) TRƯỚC khi gửi bất kỳ lệnh ghi nào: không có gì đổi. Chạy lại dry-run --id ${id}.`;}
      else{status='unknown-result';cleanup=`KẾT QUẢ KHÔNG XÁC ĐỊNH (đã ghi, CHƯA xác minh): đã gửi ${sent.join(', ')} (kết quả nhận được: ${JSON.stringify(changes)}) nhưng bước ${what} thất bại (${error.message}): ${step==='read-before-S3'?'S3 CHƯA được gửi; ':''}không báo applied, không khẳng định quarantine/sổ đang ở trạng thái nào. Đọc lại bằng dry-run --id ${id} trước khi làm gì.`;}
    }else{
      status=!definite?'unknown-result':step==='ledger'?'applied-ledger-pending':changes.receipt===1?'partial':'error';
      cleanup=!definite?`KẾT QUẢ KHÔNG XÁC ĐỊNH ở bước ${step}: lệnh có thể đã commit hoặc chưa. Đọc lại trạng thái (dry-run, --id ${id}) trước khi làm bất cứ điều gì; không giả định quarantine còn hay claim bị chặn.`
        :step==='ledger'?`quarantine đã gỡ nhưng sổ conflict chưa resolved (bước S3 bị D1 từ chối). ${REDO(id)}`
        :changes.receipt===1?`receipt ${id} đã claimed=0 (S1 xong) và câu lệnh bước ${step} bị D1 từ chối. Không khẳng định trạng thái hiện tại: chạy dry-run --id ${id} đọc lại rồi mới chạy tiếp`:'chạy lại dry-run --id '+id+' để xem trạng thái';
    }
    let auditError=null;
    try{audit({at:now(),operator,id,action,target,status,confirmOutboxChecked,confirmClaimCasDeployed,grantHash:entry.grantHash,quarantineHash:entry.quarantineHash,receiptHash:entry.receiptHash,changes:{...changes},...(precheckRefused?{precheckRefused}:{}),error:error.message,cleanup});}catch(e){auditError=String(e?.message??e);}
    throw Object.assign(error,{auditStatus:status,changes:{...changes},cleanup:auditError?cleanup+' (LƯU Ý: ghi audit kết quả thất bại: '+auditError+'; ghi tay trạng thái này vào audit)':cleanup,...(auditError?{auditError}:{})});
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
// JSON hợp lệ nhưng sai cấu trúc (`[]`, `[{}]`, `{"results":null}`...) KHÔNG được hiểu là "SELECT rỗng" hay "ghi thành công": đọc cần
// [{results:[…]}]; ghi cần phần tử đầu là object và, nếu wrangler trả `success`, phải đúng `true`. Sai cấu trúc -> lỗi `unreadable-response`:
// ở lúc ĐỌC trước khi ghi thì dừng (không ghi gì); sau khi đã gửi lệnh ghi thì không xác định (`unknown-result`, vì lỗi không phải `definite`).
const unreadable=(what,out)=>Object.assign(new Error('unreadable-response: wrangler trả JSON hợp lệ nhưng sai cấu trúc ('+what+'): '+String(JSON.stringify(out)).slice(0,200)),{unreadable:true});
const isRow=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const rowsOf=out=>{
  if(!Array.isArray(out)||!isRow(out[0])||!Array.isArray(out[0].results)||!out[0].results.every(isRow))throw unreadable('lệnh đọc cần [{"results":[{…},…]}] với mọi phần tử là object',out);
  return out[0].results;
};
const writeOf=out=>{
  if(!Array.isArray(out)||!isRow(out[0])||out[0].success!==true)throw unreadable('lệnh ghi cần [{"success":true,…}]',out);
  return out[0];
};
export function wranglerDb(run,{maxSqlLength=0,changesViaSelect=false,beforeWrite=null}={}){
  const statement=(sql,args=[])=>{
    const exec=async()=>run(inlineSql(sql,args));
    return {_sql:sql,_args:args,bind:(...next)=>statement(sql,next),
      first:async column=>{const row=rowsOf(await exec())[0]??null;return column&&row?row[column]:row;},
      all:async()=>({results:rowsOf(await exec())}),
      run:async()=>{
        if(beforeWrite)await beforeWrite();   // kiểm lại đích D1 TRƯỚC MỖI lệnh ghi (lỗi ở đây là xác định: lệnh chưa được gửi)
        if(!changesViaSelect)return writeOf(await exec());
        const out=await run(inlineSql(sql,args)+';SELECT changes() AS changes');
        const write=writeOf(out);
        return {...write,meta:{...write.meta,changes:Array.isArray(out[1]?.results)?out[1].results[0]?.changes:undefined}};
      }};
  };
  return {maxSqlLength,prepare:sql=>statement(sql),batch:async()=>{throw new Error('batch không được hỗ trợ qua wrangler: dùng từng câu lệnh tự guard');}};
}
export const WRANGLER_VERSION='4.162.0';
// Đối số động (--config, --db, ...) chỉ được chứa ký tự an toàn và không được bắt đầu bằng '-' (không thành cờ của wrangler).
const SAFE_ARG=/^[\w .:\\/@+=,()[\]~-]+$/;
export const safeArg=(name,value)=>{
  if(typeof value!=='string'||!SAFE_ARG.test(value)||value.startsWith('-'))throw new Error(`--${name}: giá trị chứa ký tự không được phép (chỉ chữ, số, _ . : / \\ @ + = , ( ) [ ] ~ - và dấu cách; không bắt đầu bằng '-')`);
  return value;
};
// Windows: không gọi npx.cmd qua cmd.exe với đối số động. Tìm wrangler@4.162.0 trong cache npx rồi chạy `node <wrangler.js>` bằng mảng đối
// số (không shell). Chưa có trong cache thì nạp bằng một lệnh TĨNH (`npx --yes wrangler@4.162.0 --version`, không đối số động).
export function findWranglerCli({platform=process.platform,spawn=spawnSync,env=process.env,fs={readdirSync,readFileSync,existsSync}}={}){
  const cache=env.npm_config_cache||(platform==='win32'?join(env.LOCALAPPDATA||'','npm-cache'):join(env.HOME||'','.npm'));
  const scan=()=>{
    const root=join(cache,'_npx');if(!fs.existsSync(root))return null;
    for(const dir of fs.readdirSync(root)){
      try{
        const pkgPath=join(root,dir,'node_modules','wrangler','package.json'),pkg=JSON.parse(fs.readFileSync(pkgPath,'utf8'));
        if(pkg.version===WRANGLER_VERSION)return join(root,dir,'node_modules','wrangler',typeof pkg.bin==='string'?pkg.bin:pkg.bin.wrangler);
      }catch{/* thư mục npx khác */}
    }
    return null;
  };
  let cli=scan();
  if(!cli){spawn('npx',['--yes','wrangler@'+WRANGLER_VERSION,'--version'],{encoding:'utf8',shell:platform==='win32'});cli=scan();}
  if(!cli)throw new Error('không tìm thấy wrangler@'+WRANGLER_VERSION+' trong cache npx; chạy `npx --yes wrangler@'+WRANGLER_VERSION+' --version` một lần rồi thử lại');
  return cli;
}
export function wranglerRunner({config,db,mode,spawn=spawnSync,platform=process.platform,wranglerCli=null,persistTo=null}){
  safeArg('config',config);safeArg('db',db);
  return async sqlText=>{
    const base=['d1','execute',db,'--config',config,mode==='remote'?'--remote':'--local',...(mode!=='remote'&&persistTo?['--persist-to',persistTo]:[]),'--json','--command',sqlText];
    // Không bao giờ shell. Windows: node + wrangler.js; nơi khác: npx với mảng đối số.
    const r=platform==='win32'
      ?spawn(process.execPath,[wranglerCli||findWranglerCli({platform,spawn}),...base],{encoding:'utf8',maxBuffer:64<<20,shell:false})
      :spawn('npx',['--yes','wrangler@'+WRANGLER_VERSION,...base],{encoding:'utf8',maxBuffer:64<<20,shell:false});
    if(r.error)throw new Error('không chạy được wrangler: '+r.error.message);
    if(r.status!==0)throw new Error('wrangler exit '+r.status+': '+((r.stderr||'')+(r.stdout||'')).slice(-2000));
    const lines=(r.stdout||'').split(/\r?\n/),start=lines.findIndex(l=>l.trimStart().startsWith('['));
    if(start<0)throw new Error('không thấy JSON từ wrangler d1 execute');
    const out=JSON.parse(lines.slice(start).join('\n'));
    // Chỉ phản hồi JSON hợp lệ có success=false (D1 từ chối câu lệnh) là lỗi XÁC ĐỊNH (lệnh không có tác dụng). Mọi lỗi khác (exit code,
    // mất phản hồi, JSON hỏng) sau khi lệnh đã gửi là không xác định.
    if(!Array.isArray(out)||out.some(x=>x?.success===false))throw Object.assign(new Error('wrangler d1 execute báo lỗi: '+JSON.stringify(out).slice(0,500)),{definite:Array.isArray(out)&&out.some(x=>x?.success===false)});
    return out;
  };
}
// ---- CLI ----
export function parseArgs(argv){
  const flags=new Set(['apply','remote','local','confirm-outbox-checked','confirm-claim-cas-deployed']),args={};
  for(let i=0;i<argv.length;i++){
    const a=argv[i];
    if(!a.startsWith('--'))throw new Error('token lạ: '+a);
    const key=a.slice(2);
    if(flags.has(key))args[key]=true;
    else if(key==='grant-hash'){const v=argv[++i];if(!v||!/^[0-9a-f]{64}$/.test(v))throw new Error('--grant-hash cần đúng 64 ký tự hex (grantHash lấy từ dry-run --id)');args[key]=v;}
    else if(key==='receipt-hash'||key==='quarantine-hash'){const v=argv[++i];if(!v||!/^([0-9a-f]{64}|none)$/.test(v))throw new Error('--'+key+' cần 64 ký tự hex hoặc `none` (đúng như '+(key==='receipt-hash'?'receiptHash':'quarantineHash')+' dry-run --id in ra; `none` khi vắng)');args[key]=v;}
    else if(key==='target'){const v=argv[++i],m=/^(remote|local):([^@]+)(@[0-9a-f]{12})?$/i.exec(v||'');if(!m||!UUID.test(m[2])||(m[1]==='remote'&&m[3]))throw new Error('--target cần dạng <remote|local>:<uuid> (local: <uuid>@<12 hex kho trạng thái>) đúng như target.token in ở dry-run đã được duyệt');args[key]=m[1]+':'+m[2].toLowerCase()+(m[3]?m[3].toLowerCase():'');}
    else if(key==='database-id')throw new Error('--database-id đã được thay bằng --target <remote|local>:<uuid> (target.token in ở dry-run đã được duyệt; gắn phê duyệt với CẢ chế độ lẫn uuid)');
    else if(['config','db','id','audit','evidence'].includes(key)){const v=argv[++i];if(!v||v.startsWith('--'))throw new Error('--'+key+' thiếu giá trị');args[key]=key==='id'?v:safeArg(key,v);}
    else throw new Error('tham số lạ: '+a);
  }
  return args;
}
// KHÓA ĐÍCH D1. `--db` + `--config` chỉ để người dùng chỉ đích; wrangler mỗi lần spawn lại đọc config và phân giải `--db` theo tên, nên config đổi giữa
// hai lệnh có thể đưa lệnh ghi sang DB khác. Vì vậy: (a) xác định MỘT database_id duy nhất từ khối [[d1_databases]] CẤP CAO NHẤT khớp --db
// (không có/nhiều id khác nhau/không phải UUID -> từ chối; khối trong [env.*] không dùng vì `d1 execute` không truyền --env); (b) MỌI lệnh trong
// cùng lần chạy dùng MỘT bản config đóng băng (thư mục tạm, đúng một khối d1_databases mang database_id đã khóa) nên config gốc đổi sau đó không
// ảnh hưởng wrangler (đã đối chiếu wrangler@4.162.0: getDatabaseInfoFromConfig dùng `uuid` của khối khớp tên/binding, không gọi API khi đã có uuid);
// (c) apply bắt buộc `--target <token>` (target.token của dry-run đã duyệt) khớp CẢ chế độ lẫn database_id đã khóa, audit lưu token. Thêm một lưới an toàn: trước MỖI lệnh
// ghi công cụ đọc lại config gốc và từ chối nếu database_id đã đổi. GIỚI HẠN: chống được config đổi, KHÔNG chống được DB bị tráo ở phía Cloudflare
// hay tài khoản đăng nhập sai (database_id vẫn là UUID người vận hành phải đối chiếu với hồ sơ duyệt).
export function lockTarget(configText,db){
  const blocks=d1Identity(configText,db).filter(b=>b.section==='d1_databases');
  if(!blocks.length)throw new Error('không có khối [[d1_databases]] cấp cao nhất khớp --db '+db+' trong config (khối trong [env.*] không được dùng)');
  if(blocks.some(b=>!b.database_id))throw new Error('khối [[d1_databases]] khớp --db '+db+' không có database_id');
  const ids=[...new Set(blocks.map(b=>String(b.database_id).toLowerCase()))];
  if(ids.length!==1)throw new Error('--db '+db+' khớp nhiều database_id khác nhau trong config ('+ids.join(', ')+'): không xác định được duy nhất');
  if(!UUID.test(ids[0]))throw new Error('database_id không phải UUID: '+ids[0]);
  const [b]=blocks;
  for(const v of [b.binding,b.database_name])if(v!=null&&!/^[\w.-]+$/.test(v))throw new Error('tên/binding D1 chứa ký tự không an toàn để đóng băng: '+v);
  return {databaseId:ids[0],databaseName:b.database_name,binding:b.binding};
}
export function freezeConfig(lock,configText){
  let account=null;
  for(const line of String(configText).split(/\r?\n/)){if(/^\s*\[/.test(line))break;const m=line.match(/^\s*account_id\s*=\s*"([\w-]+)"/);if(m){account=m[1];break;}}
  return ['# Bản đóng băng do tools/ops/room-reward-reconcile.mjs tạo cho MỘT lần chạy: đúng một khối d1_databases, database_id đã khóa.','name = "room-reward-reconcile-frozen"',...(account?[`account_id = "${account}"`]:[]),'','[[d1_databases]]',`binding = "${lock.binding??'DB'}"`,...(lock.databaseName?[`database_name = "${lock.databaseName}"`]:[]),`database_id = "${lock.databaseId}"`,''].join('\n');
}
// Mã thoát của CLI. 0 ok; 2 từ chối/lỗi; 3 = ĐÃ gửi lệnh ghi D1 nhưng ghi audit sau thao tác thất bại.
// `applied` chỉ đúng khi toàn bộ chuỗi xong; paid-cleanup/applied-ledger-pending cũng đã ghi D1 nên phải tính theo `changes`.
export const exitCodeFor=result=>result.auditError&&(result.applied||(result.changes&&Object.values(result.changes).some(v=>v!==null)))?3:result.applied?0:2;
// Trả mã thoát (0 ok, 2 từ chối/lỗi dùng, 3 đã ghi D1 nhưng ghi audit sau thao tác thất bại). `deps.db` tiêm D1 (test); `deps.append(line)` thay appendFileSync; `deps.spawn` thay spawnSync.
export async function main(argv,deps={}){
  const log=deps.log||console.log,err=deps.err||console.error;
  let args;
  try{args=parseArgs(argv);}catch(e){err('STOP: '+e.message);return 2;}
  if(args.apply&&!args.audit){err('STOP: --apply bắt buộc có --audit <file.jsonl>');return 2;}
  if(args.apply&&!args.id){err('STOP: --apply bắt buộc có --id <id> (không có apply hàng loạt)');return 2;}
  if(args.apply&&args.evidence){err('STOP: --evidence chỉ dùng ở dry-run');return 2;}
  if(args.apply&&!args.target){err('STOP: --apply bắt buộc có --target <token> (target.token in ở dry-run đã được duyệt; cùng --grant-hash, --receipt-hash, --quarantine-hash, --confirm-outbox-checked và --confirm-claim-cas-deployed)');return 2;}
  if(!args.apply&&args.audit)err('lưu ý: --audit chỉ dùng với --apply; đang chạy dry-run (không ghi gì vào D1)');
  if(!deps.db&&(!args.config||!args.db||(!!args.remote===!!args.local))){err('STOP: cần đủ --config <wrangler.toml> --db <tên D1> và đúng một trong --remote/--local (không có mặc định)');return 2;}
  const readText=deps.readConfig||(p=>readFileSync(p,'utf8'));
  const target={db:args.db??null,config:args.config??null,mode:args.remote?'remote':args.local?'local':null,databaseId:null,token:null,databaseIds:[],injected:!!deps.db};
  let lock=null,configText=null;
  if(args.config&&args.db){
    try{configText=readText(args.config);target.databaseIds=d1Identity(configText,args.db);}
    catch(e){target.configError='không đọc được config để lấy database_id: '+e.message;}
    if(configText!==null){try{lock=lockTarget(configText,args.db);target.databaseId=lock.databaseId;}catch(e){target.lockError=e.message;}}
  }
  target.token=target.mode&&target.databaseId?target.mode+':'+target.databaseId+(target.mode==='local'&&args.config?'@'+await localStateTag(args.config):''):null;   // phê duyệt gắn với CẢ chế độ lẫn uuid
  // Không có D1 tiêm: đích PHẢI là một database_id duy nhất (cả dry-run, vì dry-run in databaseId để người duyệt đối chiếu).
  if(!deps.db&&!lock){err('STOP: không xác định được MỘT database_id duy nhất cho --db '+args.db+' từ --config '+args.config+': '+(target.lockError||target.configError));return 2;}
  if(args.apply){
    if(!target.databaseId||!target.token){err('STOP: --apply cần xác định được database_id duy nhất của --db từ --config và đúng một chế độ --remote/--local ('+(target.lockError||target.configError||'thiếu --config/--db/--remote|--local')+'). Không ghi gì');return 2;}
    if(args.target!==target.token){err('STOP: --target '+args.target+' KHÔNG khớp đích thực tế '+target.token+' (chế độ + database_id của --db trong --config): đích hoặc chế độ khác với dry-run đã duyệt. Không ghi gì; chạy lại dry-run và đối chiếu target.token');return 2;}
  }
  let frozenDir=null,db=deps.db;
  try{
    if(!db){
      const platform=deps.platform||process.platform;
      frozenDir=mkdtempSync(join(tmpdir(),'room-reward-reconcile-'));
      const frozen=join(frozenDir,'wrangler.toml');writeFileSync(frozen,freezeConfig(lock,configText));
      // Trạng thái --local nằm cạnh config (mặc định `<thư mục config>/.wrangler/state`): giữ nguyên thư mục của config GỐC dù đọc bản đóng băng.
      const persistTo=args.local?safeArg('persist-to',localStatePath(args.config)):null;
      // Lưới an toàn trước MỖI lệnh ghi: đọc lại config gốc, từ chối (chưa gửi) nếu database_id của --db đã đổi so với lúc khóa.
      const recheck=()=>{
        let now;
        try{now=lockTarget(readText(args.config),args.db);}
        catch(e){throw Object.assign(new Error('refuse: không đọc lại được database_id từ --config trước lệnh ghi: '+e.message),{definite:true,notSent:true});}
        if(now.databaseId!==lock.databaseId)throw Object.assign(new Error('refuse: database_id của --db trong --config đã đổi ('+lock.databaseId+' -> '+now.databaseId+') sau khi bắt đầu; không ghi'),{definite:true,notSent:true});
      };
      db=wranglerDb((deps.runner||wranglerRunner)({config:frozen,db:args.db,mode:args.remote?'remote':'local',spawn:deps.spawn,platform,persistTo}),{maxSqlLength:platform==='win32'?30000:0,changesViaSelect:!!args.local,beforeWrite:args.apply?recheck:null});
      target.frozen=true;
    }
    if(!args.apply){
      const report=args.id?await dryRunId(db,args.id):await dryRun(db,{pageSize:deps.pageSize});report.target=target;
      log(JSON.stringify(report,null,2));
      if(args.evidence){const lines=evidenceLines(report);(deps.writeEvidence||(text=>writeFileSync(args.evidence,text)))(lines.map(l=>l+'\n').join(''));log(`đã ghi ${lines.length} dòng bằng chứng cần xác minh thủ công vào ${args.evidence}`);}
      return 0;
    }
    const audit=deps.append||(line=>appendFileSync(args.audit,JSON.stringify(line)+'\n'));
    const result=await applyUnpin(db,args.id,{audit,target,operator:deps.operator??process.env.USERNAME??process.env.USER??null,confirmOutboxChecked:!!args['confirm-outbox-checked'],confirmClaimCasDeployed:!!args['confirm-claim-cas-deployed'],expectedGrantHash:args['grant-hash']??null,expectedReceiptHash:args['receipt-hash']??null,expectedQuarantineHash:args['quarantine-hash']??null});
    log(JSON.stringify(result));
    if(result.auditError)err('CẢNH BÁO: kết quả D1 là '+result.status+' nhưng ghi audit thất bại ('+result.auditError+'): ghi tay dòng audit này');
    return exitCodeFor(result);
  }catch(e){err('STOP: '+e.message);if(e.cleanup)err('CLEANUP: '+e.cleanup);return exitCodeFor({applied:false,changes:e.changes,auditError:e.auditError});}
  finally{if(frozenDir)try{rmSync(frozenDir,{recursive:true,force:true});}catch{/* thư mục tạm: bỏ qua */}}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(realpathSync(process.argv[1])).href)process.exitCode=await main(process.argv.slice(2));
