import {congExp} from './thuong.js';
import {realmExpAward} from './reward-policy.js';
import {realmPolicy} from './realm-policy.js';
import {chayNT,chanNT} from './nguyentu.js';
import {queueCharacterWrite} from './character-write-batch.js';
import {queueRoomRewards,rewardLines} from './room-reward-budget.js';
import {receiptPosition,committedReceiptCheckpoint,committedReceiptSource,producerOf,ReceiptCheckpointConflict} from './phong/receipt-sequence.js';
import {TIEU_KY_NHI_REWARD,validRoomRewardExp,applyQuestRoomReward} from './quest-room-reward.js';
import {flushQcLoot,QcLootConflict} from './qc-loot-receipts.js';
import {QC_LOOT,QC_LOOT_STATE} from './qc-loot.js';
import {PRIVATE_DEATH_KIND} from './private-farm-combat.js';
import {preparePrivateDeathClaim,inspectPrivateDeathReceipt} from './private-farm-claim.js';
import {pruneClaimGround,prepareQcLootClaim,inspectQcLootPayload} from './qc-loot-claim.js';
import {groundDB} from './dat-ben.js';
import {GH} from './gioihan.js';
import {claimQuarantineEvidence,claimEvidenceProves,readWholePayload,settledState,sameStoredPayload,sameJson,settlementStatement,settlementOf,batchInChunks,pinsMismatch,pinMismatchStatements,SETTLED} from './receipt-claim-state.js';
export {queueRoomRewards} from './room-reward-budget.js';
const RECEIPT_KINDS=new Set(['qcKq','mcvKq','snThuong',TIEU_KY_NHI_REWARD,QC_LOOT.kind,PRIVATE_DEATH_KIND]);
const initialized=new WeakMap();
export const ROOM_REWARD_KIND_SQL="CASE WHEN json_valid(payload) THEN json_extract(payload,'$.kind') END";
export const ROOM_REWARD_DAY_SQL="CASE WHEN json_valid(payload) THEN json_extract(payload,'$.ngay') END";
export const ROOM_REWARD_ACCOUNT_SQL="CASE WHEN json_valid(payload) THEN json_extract(payload,'$.account') END";
// Valid dated history is deliberately absent from the reconciliation index.
export const ROOM_REWARD_REVIEW_SQL="CASE WHEN json_valid(payload) THEN (json_extract(payload,'$.kind')='snThuong' AND json_type(payload,'$.ngay') IS NOT 'integer') ELSE 1 END";
// Bảng sổ conflict (T09 Mức 1) KHÔNG nằm trong batch khởi tạo bắt buộc ở trên: lỗi riêng của DDL này không được làm hỏng publisher hay claim.
// Migration 0029 là đường chính; đây chỉ là đường dự phòng tạo bảng khi chưa áp migration. Lỗi được bắt, log `room-reward-ledger-schema-error`
// (không throw) và việc ghi sổ bị bỏ qua cho tới khi bảng có mặt (thử lại ở flush sau có conflict).
const ledgerReady=new WeakSet();
async function ledgerSchema(db){
  if(ledgerReady.has(db))return true;
  try{
    await db.prepare("CREATE TABLE IF NOT EXISTS room_reward_conflicts(id TEXT NOT NULL,grant_hash TEXT NOT NULL,reason TEXT NOT NULL,grant TEXT NOT NULL,first_seen INTEGER NOT NULL,last_seen INTEGER NOT NULL,resolved INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(id,grant_hash))").run();
    ledgerReady.add(db);return true;
  }catch(e){
    console.error('room-reward-ledger-schema-error',JSON.stringify({message:String(e?.message||e).slice(0,200)}));return false;
  }
}
export async function roomRewardSchema(db) {
  let ready=initialized.get(db);
  if(!ready) {
    ready=db.batch([
      db.prepare("CREATE TABLE IF NOT EXISTS room_rewards(id TEXT PRIMARY KEY,user_id INTEGER NOT NULL,slot INTEGER NOT NULL,character_id INTEGER,zone INTEGER NOT NULL,exp INTEGER NOT NULL,payload TEXT NOT NULL,claimed INTEGER NOT NULL DEFAULT 0)"),
      db.prepare("CREATE INDEX IF NOT EXISTS room_rewards_pending ON room_rewards(user_id,slot,claimed)"),
      db.prepare("CREATE TABLE IF NOT EXISTS room_reward_quarantine(id TEXT PRIMARY KEY,reason TEXT NOT NULL,payload TEXT NOT NULL)"),
      db.prepare("CREATE TABLE IF NOT EXISTS room_reward_positions(receipt_id TEXT NOT NULL PRIMARY KEY REFERENCES room_rewards(id) ON DELETE CASCADE,producer TEXT NOT NULL,sequence INTEGER NOT NULL CHECK(sequence>0),published_at INTEGER NOT NULL CHECK(published_at>=0),UNIQUE(producer,sequence))"),
      db.prepare("CREATE TABLE IF NOT EXISTS room_reward_checkpoints(producer TEXT NOT NULL PRIMARY KEY,sequence INTEGER NOT NULL CHECK(sequence>=0),updated_at INTEGER NOT NULL CHECK(updated_at>=0))"),
      db.prepare("CREATE INDEX IF NOT EXISTS room_reward_positions_retention ON room_reward_positions(published_at,receipt_id)"),
    ]).then(async()=>{
      const columns=await db.prepare('PRAGMA table_info(room_rewards)').all();
      if(!columns.results.some(c=>c.name==='character_id')) {
        try{await db.prepare('ALTER TABLE room_rewards ADD COLUMN character_id INTEGER').run();}
        catch(e){const again=await db.prepare('PRAGMA table_info(room_rewards)').all();if(!again.results.some(c=>c.name==='character_id'))throw e;}
      }
      await db.prepare(`CREATE INDEX IF NOT EXISTS room_rewards_daily ON room_rewards(user_id,slot,character_id,${ROOM_REWARD_KIND_SQL},${ROOM_REWARD_DAY_SQL})`).run();
      await db.prepare(`CREATE INDEX IF NOT EXISTS room_reward_quarantine_account ON room_reward_quarantine(${ROOM_REWARD_ACCOUNT_SQL})`).run();
      await db.prepare(`CREATE INDEX IF NOT EXISTS room_rewards_sn_review ON room_rewards(user_id,slot,character_id) WHERE ${ROOM_REWARD_REVIEW_SQL}`).run();
    }).catch(e=>{initialized.delete(db);throw e;});initialized.set(db,ready);
  }
  await ready;
}
function parseReceiptPayload(text){
  try{const value=JSON.parse(text);return value&&typeof value==='object'&&!Array.isArray(value)?value:null;}catch{return null;}
}
function checkpointSequence(value){
  if(!Number.isSafeInteger(value)||value<0)throw Error('room-reward-checkpoint-state');
  return value;
}
function observeCheckpoint(ph,producer,sequence){
  const source=committedReceiptSource(ph);
  if(source&&source.producer===producer&&sequence>source.sequence)throw new ReceiptCheckpointConflict(producer,sequence);
}
// One check per authoritative load, including an empty/restored source. An
// inconsistent backup cannot allocate new sequences until it is reconciled.
// D1 may never be ahead of the source: a retired checkpoint and a published position are both written only after the
// source committed the sequence that allocated them. A source that restarts behind either would re-allocate sequences
// D1 already holds (UNIQUE(producer,sequence) then fails every later publication), so it is blocked before any action.
export async function preflightRoomRewardSource(ph){
  const producer=producerOf(ph);if(!producer)return;
  const db=ph.env.DB;await roomRewardSchema(db);
  const committed=ph.qcReceiptState?.sequence||0;
  const row=await db.prepare('SELECT sequence FROM room_reward_checkpoints WHERE producer=?').bind(producer).first();
  if(row&&checkpointSequence(row.sequence)>committed)throw new ReceiptCheckpointConflict(producer,row.sequence);
  const published=await db.prepare('SELECT MAX(sequence) AS sequence FROM room_reward_positions WHERE producer=?').bind(producer).first();
  if(published?.sequence!=null&&checkpointSequence(published.sequence)>committed)throw new ReceiptCheckpointConflict(producer,published.sequence);
}
export async function publishRoomRewardCheckpoint(ph){
  const target=committedReceiptCheckpoint(ph);if(!target)return false;
  const db=ph.env.DB;await roomRewardSchema(db);
  const row=await db.prepare('INSERT INTO room_reward_checkpoints(producer,sequence,updated_at) VALUES(?,?,?) ON CONFLICT(producer) DO UPDATE SET sequence=MAX(room_reward_checkpoints.sequence,excluded.sequence),updated_at=CASE WHEN excluded.sequence>room_reward_checkpoints.sequence THEN excluded.updated_at ELSE room_reward_checkpoints.updated_at END RETURNING sequence')
    .bind(target.producer,target.sequence,Date.now()).first();
  if(!row||checkpointSequence(row.sequence)<target.sequence)throw Error('room-reward-checkpoint-state');
  observeCheckpoint(ph,target.producer,row.sequence);
  ph.qcReceiptState.checkpoint=row.sequence;
  return true;
}
export function queueRoomReward(ph,mapName,account,owner,kind,zone,kn,tin=[],metadata={},objective=null) {
  return queueRoomRewards(ph,mapName,[{account,owner,kind,zone,kn,tin,metadata,objective}]);
}
const settlementRead=(db,id)=>settlementStatement(db,id).first();
// A conflict is a record that must not be acknowledged yet is not a failure of the sound records beside it.
const conflict=(message,id)=>Object.assign(Error(message),{id});
export class RoomRewardConflict extends Error{
  constructor(conflicts){super(conflicts[0].message);this.name='RoomRewardConflict';this.conflicts=conflicts;this.failures=conflicts.flatMap(c=>c.failures||[]);}
}
// A receipt may be acknowledged only while no quarantine row contradicts it (the claim would defer it forever),
// or when a claim isolated it with its exact evidence. A read that is not the whole stored value proves nothing.
function receiptSettled(id,{receipt,quarantine}){
  if(!receipt||(quarantine&&!quarantine.whole)||(receipt.claimed===2&&!receipt.whole))return false;
  return settledState(id,receipt,quarantine,()=>true,()=>false)===SETTLED.receipt;
}
// A grant already quarantined (no receipt) is settled as that quarantine; a receipt must never be added beside it.
// The evidence must be this very grant: every identity field (owner, character, objective, metadata, lines), not a few.
// `_sealed` is a transient heap marker, not part of the grant.
const identity=grant=>{const {_sealed,...rest}=JSON.parse(JSON.stringify(grant));return rest;};
function sameQuarantinedGrant(quarantine,grant,reasons=['owner-not-found','character-changed']){
  if(!quarantine?.whole||!reasons.includes(quarantine.reason))return false;
  const stored=parseReceiptPayload(quarantine.payload);
  return !!stored&&sameJson(identity(stored),identity(grant));
}
const roomRewardPayload=grant=>JSON.stringify({...grant.metadata,kind:grant.kind,tin:grant.tin,...(grant.objective?{weeklyObjective:grant.objective}:{})});
// One predicate for a receipt already stored and for the row re-read after our own write: the whole row must be this
// grant (owner, slot, character, zone, exp, payload). A claim-isolated row (claimed=2) keeps the payload it was published
// with (the claim only flips the flag), so it must still be byte-identical to this grant's payload; its exact claim
// evidence is then checked in receiptSettled. Evidence about a damaged row never proves a different, sound grant.
// Missing expected identity never matches.
function storedReceiptMatches(stored,grant,userId,characterId,payload){
  if(!stored.whole||!Number.isSafeInteger(userId)||!Number.isSafeInteger(characterId))return false;
  if(stored.user_id!==userId||stored.slot!==grant.slot||stored.character_id!==characterId||stored.zone!==grant.zone||stored.exp_sql!==String(grant.kn))return false;
  return sameStoredPayload(stored,payload,true);
}
// Sổ conflict bền vững (T09 Mức 1): bản sao đầy đủ của grant đang conflict, chỉ ghi ở nhánh conflict (đường bình thường không
// thêm query nào). Outbox vẫn là chủ: sổ không bao giờ là bằng chứng ACK. Khóa (id, grant_hash): mỗi PHIÊN BẢN grant khác nhau
// của cùng id (outbox bị ghi đè) là một hàng riêng, nên bản bị ghi đè không bị mất. Cùng phiên bản tái conflict giữ first_seen,
// cập nhật last_seen/reason và mở lại hàng đã resolved=1 (resolved=0).
// SHA-256 hex của CHUỖI JSON.stringify(identity(grant)) đúng thứ tự khóa, KHÔNG sắp xếp khóa: publisher so payload receipt theo BYTE
// (sameStoredPayload), nên hai grant chỉ khác thứ tự khóa metadata cho receipt khác byte = hai phiên bản khác nhau, hai hàng sổ.
export async function grantHash(grant){
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(identity(grant))));
  return [...new Uint8Array(bytes)].map(b=>b.toString(16).padStart(2,'0')).join('');
}
async function conflictLedgerStatement(db,grant,reason,now=Date.now()){
  return db.prepare('INSERT INTO room_reward_conflicts(id,grant_hash,reason,grant,first_seen,last_seen,resolved) VALUES(?,?,?,?,?,?,0) ON CONFLICT(id,grant_hash) DO UPDATE SET reason=excluded.reason,last_seen=excluded.last_seen,resolved=0').bind(grant.id,await grantHash(grant),reason,JSON.stringify(identity(grant)),now,now);
}
// Đối chiếu receipt hiện có với grant đã lưu bằng đúng vị từ của publisher (dùng cho công cụ đối soát, không ghi gì).
// Chủ sở hữu được suy ra như publishGrants: grant mang uid/characterId, nếu thiếu thì tra theo tài khoản và ô.
export {roomRewardPayload};
export const ROOM_GRANT_KINDS=Object.freeze([...RECEIPT_KINDS].filter(kind=>kind!==QC_LOOT.kind&&kind!==PRIVATE_DEATH_KIND));
// Phần thuần (không truy vấn): receipt khớp grant khi đã biết chủ sở hữu (user, nhân vật). Công cụ đối soát dùng riêng nó ở snapshot cuối, nơi
// chủ sở hữu đã nằm sẵn trong MỘT câu SELECT (không truy vấn lại ngoài snapshot).
export function grantReceiptMatchesOwner(grant,receipt,ownerUid,ownerCharacter){
  if(!receipt||!grant||!ROOM_GRANT_KINDS.includes(grant.kind))return false;
  return storedReceiptMatches(receipt,grant,ownerUid,ownerCharacter,roomRewardPayload(grant));
}
export async function roomGrantReceiptMatches(db,grant,receipt){
  if(!receipt||!grant||!ROOM_GRANT_KINDS.includes(grant.kind))return false;
  let ownerUid=grant.uid,ownerCharacter=grant.characterId;
  if(!Number.isSafeInteger(ownerUid)||!Number.isSafeInteger(ownerCharacter)){
    if(Number.isSafeInteger(ownerUid))ownerCharacter=(await db.prepare('SELECT id FROM characters WHERE user_id = ? AND slot = ?').bind(ownerUid,grant.slot).first())?.id;
    else{const owner=await db.prepare('SELECT u.id AS owner_user,c.id AS owner_character FROM users u LEFT JOIN characters c ON c.user_id=u.id AND c.slot=? WHERE u.ten=?').bind(grant.slot,grant.account).first();ownerUid=owner?.owner_user;ownerCharacter=Number.isSafeInteger(ownerCharacter)?ownerCharacter:owner?.owner_character;}
  }
  return grantReceiptMatchesOwner(grant,receipt,ownerUid,ownerCharacter);
}
// Quarantine evidence for a grant that has no receipt. The write is guarded so it never lands beside a receipt, and the
// result is a read of both stores: INSERT OR IGNORE proves nothing about a foreign row or a race, so only evidence that
// is exactly this grant (and the exact reason) settles it.
async function isolate(db,grant,reason){
  await db.prepare('INSERT OR IGNORE INTO room_reward_quarantine(id,reason,payload) SELECT ?,?,? WHERE NOT EXISTS(SELECT 1 FROM room_rewards WHERE id=?)').bind(grant.id,reason,JSON.stringify(grant),grant.id).run();
  const state=settlementOf(await settlementRead(db,grant.id));
  return {...state,ok:settledState(grant.id,state.receipt,state.quarantine,()=>false,q=>sameQuarantinedGrant(q,grant,[reason]))===SETTLED.quarantine};
}
// An unclaimed receipt contradicting its outbox grant is pinned durably (see receipt-claim-state.js).
async function pin(db,grant,{receipt,quarantine}){
  if(pinsMismatch(receipt,quarantine))await db.batch(pinMismatchStatements(db,grant.id,grant));
}
// One read per grant carries every fact its decision needs: both stores, the position row, the checkpoint that may have
// retired it and the current owner. These are the same facts the former per-table reads returned, in one query.
const grantRead=(db,grant,position)=>db.prepare('SELECT r.id AS rid,r.user_id,r.slot,r.character_id,r.zone,r.exp,CAST(r.exp AS TEXT) AS exp_sql,r.payload,length(CAST(r.payload AS BLOB)) AS bytes,r.claimed,q.id AS qid,q.reason AS q_reason,q.payload AS q_payload,length(CAST(q.payload AS BLOB)) AS q_bytes,u.id AS owner_user,c.id AS owner_character,p.producer AS p_producer,p.sequence AS p_sequence,k.producer AS retired_producer,k.sequence AS retired FROM (SELECT 1) LEFT JOIN room_rewards r ON r.id=? LEFT JOIN room_reward_quarantine q ON q.id=? LEFT JOIN users u ON u.ten=? LEFT JOIN characters c ON c.user_id=u.id AND c.slot=? LEFT JOIN room_reward_positions p ON p.receipt_id=? LEFT JOIN room_reward_checkpoints k ON k.producer=?').bind(grant.id,grant.id,grant.account,grant.slot,grant.id,position?.producer??'');
const retiredOf=row=>row.retired_producer==null?0:checkpointSequence(row.retired);
const positionMatches=(row,position)=>row.p_producer===position.producer&&row.p_sequence===position.sequence;
const isolateStatement=(db,grant,reason)=>db.prepare('INSERT OR IGNORE INTO room_reward_quarantine(id,reason,payload) SELECT ?,?,? WHERE NOT EXISTS(SELECT 1 FROM room_rewards WHERE id=?)').bind(grant.id,reason,JSON.stringify(grant),grant.id);
// A receipt and its position row are one atomic group: groups are never split across chunks. A chunk that fails is
// replayed group by group (every group is idempotent), so one failing grant ends the writes exactly where the failure is
// and the groups before it are still verified and acknowledged. Returns how many leading groups are written.
async function writeGroups(db,groups,size=64){
  let written=0;
  for(let i=0;i<groups.length;){
    let end=i,n=0;
    while(end<groups.length&&(end===i||n+groups[end].length<=size)){n+=groups[end].length;end++;}
    try{await db.batch(groups.slice(i,end).flat());written=end;}
    catch(error){
      if(end-i===1)return {written,error};
      for(let j=i;j<end;j++){
        try{await db.batch(groups[j]);written=j+1;}catch(e){return {written,error:e};}
      }
    }
    i=end;
  }
  return {written};
}
// Bounded D1 cost: one read per grant, its writes (one atomic group per grant), one verifying read per written grant.
// Every acknowledgement still rests on a read taken after the writes (or, for an already stored receipt, on the exact
// stored evidence); a failed or lost write acknowledges nothing and is retried idempotently.
// Chi phí cộng thêm của sổ conflict (T09 Mức 1) bị CHẶN CỨNG: mỗi lần flush ghi sổ tối đa LEDGER_PER_FLUSH upsert, bất kể backlog và bất
// kể đường đọc (SELECT tra character, lệnh legacy, statement phát lại... không ảnh hưởng con số này), nên tổng chi phí của một flush
// không vượt chi phí trước PR quá LEDGER_PER_FLUSH statement, CỘNG tối đa 1 statement DDL (`CREATE TABLE IF NOT EXISTS`, `ledgerSchema`) ở flush
// có conflict ĐẦU TIÊN trên mỗi isolate/đối tượng DB, kể cả khi migration 0029 đã tạo bảng. Bất biến: receipt lệch chưa claim LUÔN bị ghim ngay (claimed=2 +
// quarantine) như trước PR này, không có trần ghim; ghim luôn đi trước; grant nào cũng ở lại outbox chưa ACK. Phần sổ chưa kịp ghi
// (backlog > LEDGER_PER_FLUSH) được ghi ở các flush kế theo kiểu CỐ GẮNG, KHÔNG có bảo đảm phủ hết: mỗi flush lấy LEDGER_PER_FLUSH grant bắt đầu
// từ một con trỏ theo CHỈ SỐ trong danh sách ứng viên (lưu tạm trên ph), và danh sách đó không ổn định giữa các flush (queueRoomRewards xóa rồi chèn
// lại khóa tài khoản nên thứ tự đổi; grant được ACK rời danh sách; grant mới vào), nên một chỉ số cũ có thể bỏ sót hoặc lặp grant. Hành vi là
// XOAY VÒNG theo chỉ số (không ưu tiên theo tuổi hay theo grant mới): không có cam kết nào rằng mọi grant
// conflict sẽ vào sổ. MỌI loại conflict (grant, legacy) dùng CHUNG một danh sách + một hạn mức và được ghi SAU các thao tác publish/ghim (không tiêu
// ngân sách trước khi grant tốt publish). Con trỏ được khóa theo phạm vi flush (toàn phòng hoặc một tài khoản; Map, vì tên tài khoản như
// `__proto__` hay `*` là hợp lệ) vì danh sách ứng viên của hai phạm vi khác nhau. GIỚI HẠN: con trỏ chỉ sống trên instance DO (không lưu bền);
// nạp nguội liên tiếp làm nó về 0 nên có thể ghi lại nhóm đầu. Chấp nhận vì sổ chỉ là bản sao phụ (quarantine và outbox vẫn là chủ), không thêm cơ
// chế lưu bền hay đổi thứ tự. "Chi phí" ở đây đếm SỐ STATEMENT — cận trên bảo thủ của quota query D1 (tài liệu D1 tính mỗi `db.batch()` là một query).
export const LEDGER_PER_FLUSH=25;
function pickLedger(ph,entries,budget,scope){
  if(entries.length<=budget)return entries;
  // Xoay vòng theo CHỈ SỐ: lấy đúng `budget` phần tử liên tiếp (vòng quanh) từ con trỏ, không sao chép cả backlog. Không ưu tiên theo tuổi.
  const cursors=ph._ledgerCursors||(ph._ledgerCursors=new Map()),n=entries.length,start=(cursors.get(scope)||0)%n,take=[];
  for(let i=0;i<budget;i++)take.push(entries[(start+i)%n]);
  cursors.set(scope,(start+budget)%n);
  return take;
}
// Ghi sổ tối đa LEDGER_PER_FLUSH conflict; lỗi ghi sổ không bao giờ throw (chỉ log id): grant conflict chưa từng được ACK nên ở lại outbox
// và flush sau ghi lại.
async function writeLedger(ph,db,ledger,scope){
  if(!ledger.length)return;
  if(!await ledgerSchema(db))return;   // bảng sổ chưa có và không tạo được: bỏ qua việc ghi sổ (grant vẫn ở outbox/đã ghim)
  let picked=[];
  try{
    picked=pickLedger(ph,ledger,LEDGER_PER_FLUSH,scope);
    if(picked.length<ledger.length)console.warn('room-reward-ledger-deferred',JSON.stringify({deferred:ledger.length-picked.length,recorded:picked.length}));
    if(picked.length)await batchInChunks(db,await Promise.all(picked.map(({grant,message})=>conflictLedgerStatement(db,grant,message))));
  }catch(e){console.error('room-reward-ledger-error',JSON.stringify({message:String(e?.message||e).slice(0,200),ids:picked.map(({grant})=>grant.id).slice(0,LEDGER_PER_FLUSH)}));}
}
async function publishGrants(ph,db,work,conflicts,ledger){
  if(!work.length)return;
  const reads=await batchInChunks(db,work.map(({grant,position})=>grantRead(db,grant,position)));
  const groups=[],pending=[],late=[];let fatal=null;
  // Mọi conflict được báo; việc ghi sổ bền được dồn vào `ledger` chung và ghi SAU cùng ở flushRoomRewards (writeLedger).
  const report=(grant,message)=>{conflicts.push(conflict(message,grant.id));ledger.push({grant,message});};
  // An unclaimed receipt contradicting its grant is pinned; a claimed one is only reported, never revoked or removed.
  // Lên lịch ghim cho receipt lệch chưa claim (ngoài ra không làm gì).
  const pinLater=(grant,{receipt,quarantine})=>{
    if(!pinsMismatch(receipt,quarantine))return false;
    late.push(...pinMismatchStatements(db,grant.id,grant));return true;
  };
  for(let i=0;i<work.length;i++){
    const {job,grant,position}=work[i],row=reads[i].results[0],settlement=settlementOf(row),existing=settlement.receipt,payload=roomRewardPayload(grant);
    try{
      const retired=position?retiredOf(row):0;
      if(position)observeCheckpoint(ph,position.producer,retired);
      if(existing) {
        let ownerUid=grant.uid,ownerCharacter=grant.characterId;
        // A grant restored from a pre-publication snapshot carries no identity: it is the current owner's, or it is not ours.
        if(!Number.isSafeInteger(ownerUid)||!Number.isSafeInteger(ownerCharacter)){
          if(Number.isSafeInteger(ownerUid))ownerCharacter=(await db.prepare('SELECT id FROM characters WHERE user_id = ? AND slot = ?').bind(ownerUid,grant.slot).first())?.id;
          else{ownerUid=row.owner_user;ownerCharacter=Number.isSafeInteger(ownerCharacter)?ownerCharacter:row.owner_character;}
        }
        if(!storedReceiptMatches(existing,grant,ownerUid,ownerCharacter,payload)){pinLater(grant,settlement);report(grant,'room-reward-receipt-mismatch');continue;}
        // A missing position row is a receipt published before positions existed; a different one is a contradiction.
        if(position&&row.p_producer!=null&&!positionMatches(row,position)){report(grant,'room-reward-receipt-position');continue;}
        if(!receiptSettled(grant.id,settlement)){report(grant,'room-reward-receipt-quarantine-conflict');continue;}
        job.acknowledged.add(grant.id);
        continue;
      }
      if(position&&retired>=position.sequence){job.acknowledged.add(grant.id);continue;}
      if(settlement.quarantine){
        if(sameQuarantinedGrant(settlement.quarantine,grant))job.acknowledged.add(grant.id);
        else report(grant,'room-reward-quarantine-conflict');
        continue;
      }
      const userId=row.owner_user;
      if(userId==null||(grant.uid&&userId!==grant.uid)){groups.push([isolateStatement(db,grant,'owner-not-found')]);pending.push({job,grant,position,payload,ownerless:'owner-not-found'});continue;}
      const characterId=row.owner_character;
      if(characterId==null||(grant.characterId&&characterId!==grant.characterId)){groups.push([isolateStatement(db,grant,'character-changed')]);pending.push({job,grant,position,payload,ownerless:'character-changed'});continue;}
      grant.characterId=characterId;
      const values=[grant.id,userId,grant.slot,grant.characterId,grant.zone,grant.kn,payload];
      const owned='EXISTS(SELECT 1 FROM characters WHERE id=? AND user_id=? AND slot=?) AND EXISTS(SELECT 1 FROM users WHERE id=? AND ten=?)',ownedArgs=[grant.characterId,userId,grant.slot,userId,grant.account];
      if(position){
        // Repeat retirement checks inside the same atomic batch as both writes.
        // A concurrent checkpoint/compaction cannot reopen the read/write gap.
        groups.push([
          db.prepare(`INSERT OR IGNORE INTO room_rewards(id,user_id,slot,character_id,zone,exp,payload) SELECT ?,?,?,?,?,?,? WHERE ${owned} AND NOT EXISTS(SELECT 1 FROM room_reward_checkpoints WHERE producer=? AND sequence>=?)`).bind(...values,...ownedArgs,position.producer,position.sequence),
          db.prepare('INSERT INTO room_reward_positions(receipt_id,producer,sequence,published_at) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM room_rewards WHERE id=?) AND NOT EXISTS(SELECT 1 FROM room_reward_checkpoints WHERE producer=? AND sequence>=?) ON CONFLICT(receipt_id) DO NOTHING').bind(grant.id,position.producer,position.sequence,Date.now(),grant.id,position.producer,position.sequence)
        ]);
      }else groups.push([db.prepare(`INSERT OR IGNORE INTO room_rewards(id,user_id,slot,character_id,zone,exp,payload) SELECT ?,?,?,?,?,?,? WHERE ${owned}`).bind(...values,...ownedArgs)]);
      pending.push({job,grant,position,payload,userId});
    }catch(e){fatal=e;break;}
  }
  const {written,error:writeError}=await writeGroups(db,groups);
  pending.splice(written);
  // The sequential flush stopped at the first failing write; so does this one, after the groups before it are verified.
  if(writeError)fatal=writeError;
  if(pending.length){
    // INSERT OR IGNORE proves nothing about a row that was already there, a quarantine that raced in, or an owner
    // deleted since the read (the insert is guarded on both): acknowledge only what both stores now show.
    // A retired position legitimately leaves no receipt.
    const verified=await batchInChunks(db,pending.map(({grant,position})=>grantRead(db,grant,position)));
    for(let i=0;i<pending.length;i++){
      const {job,grant,position,payload,userId,ownerless}=pending[i],row=verified[i].results[0],published=settlementOf(row),stored=published.receipt;
      try{
        if(ownerless){
          // owner-not-found / character-changed: acknowledged only when the quarantine read back is this grant's own evidence.
          // A receipt that raced in is sound only if it is exactly this grant (the next pass acknowledges it); any other
          // receipt contradicts the grant and is pinned.
          if(settledState(grant.id,published.receipt,published.quarantine,()=>false,q=>sameQuarantinedGrant(q,grant,[ownerless]))===SETTLED.quarantine){job.acknowledged.add(grant.id);continue;}
          if(!(stored&&storedReceiptMatches(stored,grant,grant.uid,grant.characterId,payload)))pinLater(grant,published);
          report(grant,'room-reward-quarantine-not-confirmed');
          continue;
        }
        if(position){
          const retired=retiredOf(row);observeCheckpoint(ph,position.producer,retired);
          if(!(row.p_producer!=null?positionMatches(row,position):retired>=position.sequence)){
            // A stored receipt with a contradicting position is reported, never revoked or removed.
            report(grant,stored?'room-reward-receipt-position':'room-reward-publication-not-confirmed');continue;
          }
        }
        if(stored){
          if(!storedReceiptMatches(stored,grant,userId,grant.characterId,payload)||!receiptSettled(grant.id,published)){pinLater(grant,published);report(grant,'room-reward-publication-not-confirmed');continue;}
        }else if(!position){report(grant,'room-reward-publication-not-confirmed');continue;}
        job.acknowledged.add(grant.id);
      }catch(e){fatal||=e;break;}
    }
  }
  // Lệnh ghim đi trước và lỗi ghim vẫn được ném sau cùng; việc ghi sổ (writeLedger) nằm ở flushRoomRewards, sau mọi thao tác publish/ghim.
  let pinError=null;
  if(late.length)try{await batchInChunks(db,late);}catch(e){pinError=e;}
  if(fatal)throw fatal;
  if(pinError)throw pinError;
}
export async function flushRoomRewards(ph,onlyAccount) {
  const db=ph.env.DB;await roomRewardSchema(db);
  // A conflicting record is never acknowledged, but it must not stop the sound records beside it: it is reported
  // once every source was processed.
  const conflicts=[];
  try{await flushQcLoot(ph,onlyAccount);}catch(e){if(!(e instanceof QcLootConflict))throw e;conflicts.push(e);}
  const sources=['qcCho','snCho','mcvCho'].map(mapName=>({mapName,entries:[...(ph[mapName]||[])].filter(([account])=>!onlyAccount||account===onlyAccount)}));
  // Seal the WHOLE captured snapshot before any publication awaits D1. A new
  // reward must not merge into a later receipt/account held by this snapshot.
  for(const {entries} of sources)for(const [,entry] of entries)for(const grant of entry._grants||[])grant._sealed=true;
  const jobs=[];
  for(const {mapName,entries} of sources)for(const [account,entry] of entries)jobs.push({mapName,account,entry,acknowledged:new Set(),legacy:false});
  let fatal=null;
  const ledger=[],ledgerScope=onlyAccount?'a:'+onlyAccount:'*';   // tiền tố: tài khoản tên '*' không trùng khóa toàn phòng
  try {
    // A legacy aggregate is rare and has no identity to batch on: it keeps its own isolate/verify round trip.
    for(const job of jobs){
      const {mapName,account,entry}=job;
      if(!entry._published&&!entry._grants?.length&&Number(entry.kn)>0&&!entry._legacy) entry._legacy={id:crypto.randomUUID(),account,source:mapName,kn:entry.kn,tin:entry.tin};
      if(entry._legacy) {
        const sealed=await isolate(db,entry._legacy,'legacy-owner-unknown');
        if(sealed.ok)job.legacy=true;
        else{
          await pin(db,entry._legacy,sealed);conflicts.push(conflict('room-reward-legacy-not-confirmed',entry._legacy.id));
          // Ghi sổ nằm cùng danh sách/hạn mức với grant conflict và được ghi sau publish. Legacy chưa bao giờ được ACK ở nhánh này.
          ledger.push({grant:entry._legacy,message:'room-reward-legacy-not-confirmed'});
        }
      }
    }
    // The first invalid grant ends the scan exactly where the sequential flush used to stop: everything before it is
    // still published and acknowledged, the error is raised after that.
    const work=[];
    scan:for(const job of jobs)for(const grant of job.entry._grants||[]) {
      try{
        if(!validRoomRewardExp(grant)||!Number.isInteger(grant.slot)||grant.slot<0||grant.slot>2) throw new Error('invalid-room-reward');
        if(grant.kind===TIEU_KY_NHI_REWARD&&(!Number.isSafeInteger(grant.uid)||grant.uid<=0||!Number.isSafeInteger(grant.characterId)||grant.characterId<=0||Object.keys(grant.metadata||{}).length))throw Error('invalid-room-quest-owner');
        work.push({job,grant,position:receiptPosition(grant)});
      }catch(e){fatal=e;break scan;}
    }
    await publishGrants(ph,db,work,conflicts,ledger);
  } finally {
    // Sổ ghi SAU publish/ghim (kể cả khi publish ném lỗi), tối đa LEDGER_PER_FLUSH cho mọi loại conflict; không bao giờ throw.
    await writeLedger(ph,db,ledger,ledgerScope);
    // Another socket may enqueue while D1 is awaited. Prune acknowledged IDs
    // from the current entry, not the stale entry observed at scan time.
    for(const {mapName,account,entry,acknowledged,legacy} of jobs){
      const current=ph[mapName]?.get(account);
      if(current&&(acknowledged.size||legacy)) {
        const next={...current,tin:rewardLines(current.tin),_grants:(current._grants||[]).filter(g=>!acknowledged.has(g.id)),_published:true};
        if(legacy&&next._legacy?.id===entry._legacy?.id)delete next._legacy;
        ph[mapName].set(account,next);
      }
    }
  }
  if(fatal)throw fatal;
  if(conflicts.length)throw new RoomRewardConflict(conflicts);
}
// Pulse and storage callers: a conflicting record stays in the outbox (never acknowledged, never dropped) and is
// reported, but it must neither block the sound records already published nor the durable save and claim behind them.
// Any other failure (D1 unavailable, invalid grant) still propagates.
export async function publishRoomRewards(ph,onlyAccount) {
  try{await flushRoomRewards(ph,onlyAccount);}
  catch(error){
    if(!(error instanceof RoomRewardConflict))throw error;
    console.error('room-reward-conflict-pending',JSON.stringify(error.conflicts.flatMap(c=>c.failures||[{message:c.message,id:c.id}]).map(c=>({message:c.message,id:c.id??null}))));
  }
}
export const ROOM_CLAIM_LIMITS=Object.freeze({page:100,scan:1000,claims:100});
export async function claimRoomRewards(env,uid,slot,mutation) {
  const raw=env.DB.raw;await roomRewardSchema(raw);
  const row=mutation?.row||await raw.prepare('SELECT id, data, ver FROM characters WHERE user_id = ? AND slot = ?').bind(uid,slot).first();
  if(!row)return null;
  const hero=mutation?.hero||JSON.parse(row.data),ver=Number(row.ver)||0,now=Date.now();
  // Realm deployments scale receipt EXP and record verified weekly kill proofs.
  const realm=env?.REALM_ID?realmPolicy(env):null,awardedExp=base=>realm?realmExpAward(env,base,'room-receipt'):base;
  // One page read carries everything the claim needs, including any quarantine row of the same id (no read per
  // receipt). zone/exp are also read as SQL text + type: D1 rounds integers beyond 2^53 into a JS Number, so only the
  // text identifies the exact stored value for the compare-and-swap below.
  const query=cursor=>raw.prepare('SELECT r.id,r.zone,r.exp,typeof(r.zone) AS zone_type,CAST(r.zone AS TEXT) AS zone_sql,typeof(r.exp) AS exp_type,CAST(r.exp AS TEXT) AS exp_sql,r.payload,length(CAST(r.payload AS BLOB)) AS bytes,q.id IS NOT NULL AS quarantined,q.reason AS q_reason,q.payload AS q_payload,length(CAST(q.payload AS BLOB)) AS q_bytes FROM room_rewards r LEFT JOIN room_reward_quarantine q ON q.id=r.id WHERE r.user_id = ? AND r.slot = ? AND r.character_id = ? AND r.claimed = 0 AND r.id > ? ORDER BY r.id LIMIT 100').bind(uid,slot,row.id,cursor).all();
  let cursor=typeof hero.srv?.roomRewardCursor==='string'?hero.srv.roomRewardCursor:'',page=await query(cursor);
  if(!page.results.length&&cursor){cursor='';page=await query(cursor);}
  if(!page.results.length&&!mutation?.persist)return null;
  const expired=pruneClaimGround(hero,now),commands=[...(mutation?.commands||[])],output=Object.create(null),ground=[];
  let scanned=0,claimed=0,deferred=0,groundReady=false;
  if(expired.length){await groundDB(env);groundReady=true;for(const item of expired)commands.push(raw.prepare('DELETE FROM ground_items WHERE id=? AND item=? AND expires<=?').bind(item.g,JSON.stringify(item),now));}
  outer:while(page.results.length){
    for(const grant of page.results){
      cursor=grant.id;scanned++;
      // A read that is not the whole stored payload (e.g. cut at an embedded NUL) can neither be granted nor have
      // evidence written for it: the receipt stays pending and costs only its scan slot.
      if(!readWholePayload(grant.payload,grant.bytes)){deferred++;if(scanned>=ROOM_CLAIM_LIMITS.scan)break outer;continue;}
      // A receipt whose payload cannot be parsed has no verifiable kind or
      // value. Quarantine it (evidence kept, never granted) instead of throwing:
      // an uncaught parse error would re-run on every pulse and block every
      // later receipt of this character.
      const payload=parseReceiptPayload(grant.payload);
      // Kinds are an allowlist: any other string would otherwise fall through
      // to the generic EXP path. Loot kinds are validated structurally (pure
      // predicates, no exception handling) BEFORE the claim; a full ground or a
      // failing D1 write is not a payload fault and never reaches this branch.
      const reason=!payload||typeof payload.kind!=='string'||!payload.kind?'payload-corrupt':null;
      // A kind this deployment does not know may be produced by a newer one (rolling deploy): it stays claimed=0,
      // is never quarantined or granted, and costs only its scan slot so later receipts are not blocked.
      if(!reason&&!RECEIPT_KINDS.has(payload.kind)){deferred++;if(scanned>=ROOM_CLAIM_LIMITS.scan)break outer;continue;}
      const key=payload?.kind,quest=key===TIEU_KY_NHI_REWARD,privateDeath=key===PRIVATE_DEATH_KIND,loot=key===QC_LOOT.kind||privateDeath;
      const valueOk=!reason&&validRoomRewardExp({kind:key,zone:grant.zone,kn:grant.exp});
      // Only qcLoot/pveDeath rows are producer-checked here: both producers write a fixed exp/zone shape, so a
      // different value is a damaged row, isolated with evidence. Every other kind still fails closed.
      if(!reason&&!valueOk&&!loot)throw Error(quest?'invalid-room-quest-reward':'invalid-room-reward-value');
      // Receipt-value damage is certain. Structure is judged by the three-way inspectors: only 'malformed' is
      // quarantined; 'catalog' (sound receipt naming data this deployment lacks, e.g. a rolling deploy) stays
      // claimed=0 with its evidence in place, is never granted, and is retried once the catalog is current.
      const lootState=reason||!loot?QC_LOOT_STATE.ok:!valueOk?QC_LOOT_STATE.malformed:privateDeath?inspectPrivateDeathReceipt(grant,payload,{uid,slot,characterId:row.id}):inspectQcLootPayload(payload);
      const invalid=reason||(lootState===QC_LOOT_STATE.malformed?(!valueOk?'receipt-value-invalid':'payload-invalid-structure'):null);
      if(!invalid&&lootState===QC_LOOT_STATE.catalog){deferred++;if(scanned>=ROOM_CLAIM_LIMITS.scan)break outer;continue;}
      if(invalid){
        // Terminal claimed=2 exists only together with its exact evidence. A quarantine row already holding this id
        // with other evidence is never overwritten or adopted: the receipt stays pending. A payload longer than the
        // evidence window cannot be proven by that evidence, so it also stays pending (nothing is granted or lost).
        // The claim statement is bound to the whole snapshot read here and to the evidence; if the row changed or a collision
        // appears between this read and the write, the changes() guard rolls the whole batch back.
        const evidence=claimQuarantineEvidence(grant),prior=grant.quarantined?{reason:grant.q_reason,payload:grant.q_payload}:null;
        // A prior row read short of its stored size cannot satisfy the in-batch evidence compare: pending, not a rollback loop.
        if(!claimEvidenceProves(grant.payload)||(prior&&(!readWholePayload(prior.payload,grant.q_bytes)||prior.reason!==invalid||prior.payload!==evidence))){deferred++;if(scanned>=ROOM_CLAIM_LIMITS.scan)break outer;continue;}
        commands.push(raw.prepare('INSERT OR IGNORE INTO room_reward_quarantine(id,reason,payload) VALUES(?,?,?)').bind(grant.id,invalid,evidence));
        commands.push(raw.prepare('UPDATE room_rewards SET claimed = 2 WHERE id = ? AND user_id = ? AND slot = ? AND character_id = ? AND claimed = 0 AND typeof(zone) IS ? AND CAST(zone AS TEXT) IS ? AND typeof(exp) IS ? AND CAST(exp AS TEXT) IS ? AND payload IS ? AND EXISTS(SELECT 1 FROM room_reward_quarantine WHERE id = ? AND reason = ? AND payload = ?)').bind(grant.id,uid,slot,row.id,grant.zone_type,grant.zone_sql,grant.exp_type,grant.exp_sql,grant.payload,grant.id,invalid,evidence));
        commands.push(chanNT(raw));
        if(scanned>=ROOM_CLAIM_LIMITS.scan)break outer;
        continue;
      }
      // A quarantine row for this id contradicts a grant: keep the receipt pending, grant nothing. The claim statement below
      // repeats the check inside the batch, so a row that appears after this read rolls the whole batch back.
      if(grant.quarantined){deferred++;if(scanned>=ROOM_CLAIM_LIMITS.scan)break outer;continue;}
      let tin=Array.isArray(payload.tin)?payload.tin:[],lootResult;
      if(loot){
        lootResult=(privateDeath?preparePrivateDeathClaim:prepareQcLootClaim)(hero,grant,payload,now,{uid,slot,characterId:row.id});
        if(!lootResult){deferred++;if(scanned>=ROOM_CLAIM_LIMITS.scan)break outer;continue;}
        if(lootResult.ground.length&&!groundReady){await groundDB(env);groundReady=true;}
        for(const item of lootResult.ground)commands.push(raw.prepare('INSERT INTO ground_items(id,zone,item,expires) VALUES(?,?,?,?)').bind(item.g,item.z,JSON.stringify(item),now+GH.pve.datPhut*60000));
        ground.push(...lootResult.ground);tin=[];
      }
      let awarded=grant.exp;
      if(quest)tin=applyQuestRoomReward(hero,{kind:key,zone:grant.zone,kn:grant.exp});
      else if(!loot){awarded=awardedExp(grant.exp);congExp(hero,awarded);}
      if(realm&&payload.weeklyObjective){
        const {kills,week}=payload.weeklyObjective;
        if(!['qcKq','mcvKq'].includes(key)||!Number.isSafeInteger(kills)||kills<=0||kills>100000||!/^\d{4}-\d{2}-\d{2}$/.test(week))throw Error('weekly-proof');
        commands.push(raw.prepare('INSERT INTO weekly_kills(realm_id,user_id,week,earned,spent) VALUES(?,?,?,?,0) ON CONFLICT(realm_id,user_id,week) DO UPDATE SET earned=MIN(400,weekly_kills.earned+excluded.earned)').bind(realm.realmId,uid,week,Math.min(400,kills)));
      }
      const noQuarantine='AND NOT EXISTS(SELECT 1 FROM room_reward_quarantine WHERE id = ?)';
      // CAS theo NỘI DUNG đã đọc (cùng mẫu với nhánh claimed=2): receipt bị sửa (payload/zone/exp) hay ghim/gỡ ghim giữa lần đọc và batch này thì
      // UPDATE không khớp hàng nào, changes() guard rollback cả batch và người chơi không nhận phần thưởng của nội dung cũ.
      const cas='AND typeof(zone) IS ? AND CAST(zone AS TEXT) IS ? AND typeof(exp) IS ? AND CAST(exp AS TEXT) IS ? AND payload IS ?',casArgs=[grant.zone_type,grant.zone_sql,grant.exp_type,grant.exp_sql,grant.payload];
      if(realm)commands.push(raw.prepare(`UPDATE room_rewards SET claimed = 1, payload = json_set(payload,'$.baseExp',?,'$.awardedExp',?,'$.policyVersion',?) WHERE id = ? AND user_id = ? AND slot = ? AND character_id = ? AND claimed = 0 ${cas} ${noQuarantine}`).bind(grant.exp,awarded,realm.version,grant.id,uid,slot,row.id,...casArgs,grant.id));
      else commands.push(raw.prepare(`UPDATE room_rewards SET claimed = 1 WHERE id = ? AND user_id = ? AND slot = ? AND character_id = ? AND claimed = 0 ${cas} ${noQuarantine}`).bind(grant.id,uid,slot,row.id,...casArgs,grant.id));
      commands.push(chanNT(raw));claimed++;
      if(tin!==null){
        const result=output[key]||(output[key]={kn:0,tin:[],events:[]});result.kn+=awarded;
        if(loot){result.items=(result.items||0)+lootResult.ground.length;result.money=(result.money||0)+lootResult.money;result.tin=[privateDeath?`Bãi riêng: nhận ${result.kn} EXP, rơi ${result.items} vật phẩm và ${result.money} lượng.`:`Quái chung: rơi ${result.items} vật phẩm, nhận ${result.money} lượng.`];}
        else{result.tin.push(...tin);result.events.push({...payload,tin,...(realm?{baseExp:grant.exp,awardedExp:awarded,policyVersion:realm.version}:{}),kn:awarded});}
      }
      if(scanned>=ROOM_CLAIM_LIMITS.scan||claimed>=ROOM_CLAIM_LIMITS.claims)break outer;
    }
    if(page.results.length<ROOM_CLAIM_LIMITS.page)break;
    page=await query(cursor);
  }
  // Persist progress past blocked ground receipts. A later pulse wraps to
  // the beginning after reaching the end, so large backlogs remain fair.
  if(scanned&&(deferred||hero.srv?.roomRewardCursor))hero.srv={...hero.srv,roomRewardCursor:cursor};
  if(!commands.length){
    await queueCharacterWrite(raw,uid,slot,JSON.stringify(hero),row,mutation?.ctx);
    return {hero,output,ground};
  }
  // Serialize only after every grant has been applied to the cloned character.
  commands.unshift(raw.prepare("UPDATE characters SET data = ?, sua_luc = datetime('now'), ver = ver + 1 WHERE user_id = ? AND slot = ? AND ver = ? AND id = ?").bind(JSON.stringify(hero),uid,slot,ver,row.id),chanNT(raw));
  await chayNT(raw,commands);
  return {hero,output,ground};
}
