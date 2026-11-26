// Publishers (Durable Object outbox) re-verify the row they inserted. A claim may legitimately change that row
// afterwards; these predicates accept exactly those changes and nothing else.
const ANNOTATION=['baseExp','awardedExp','policyVersion'];
export const CLAIM_QUARANTINE_REASONS=Object.freeze(['payload-corrupt','receipt-value-invalid','payload-invalid-structure']);
const plain=text=>{try{const value=JSON.parse(text);return value&&typeof value==='object'&&!Array.isArray(value)?value:null;}catch{return null;}};
function same(a,b){
 if(a===null||b===null||typeof a!=='object'||typeof b!=='object')return a===b;
 if(Array.isArray(a)!==Array.isArray(b))return false;
 const ka=Object.keys(a);
 return ka.length===Object.keys(b).length&&ka.every(k=>Object.hasOwn(b,k)&&same(a[k],b[k]));
}
export const sameJson=same;
// Chunking bounds a single batch. Conservative assumption of this code base: every statement of a batch counts as one query against the
// 1000-queries-per-invocation limit; Cloudflare's D1 documentation counts a whole `db.batch()` as one query, so the statement count used
// by the tests is an upper bound, not the quota itself. Writes are idempotent by immutable ID, so a partially applied run is retried safely.
export async function batchInChunks(db,statements,size=64){const results=[];for(let i=0;i<statements.length;i+=size)results.push(...await db.batch(statements.slice(i,i+size)));return results;}
// Evidence written by a claim when it isolates a damaged or unverifiable receipt (claimed=2). It embeds at most
// CLAIM_EVIDENCE_RAW_LIMIT characters of the payload: only a payload that fits wholly is proven by it.
export const CLAIM_EVIDENCE_RAW_LIMIT=2000;
export const claimEvidenceProves=payload=>String(payload).length<=CLAIM_EVIDENCE_RAW_LIMIT;
// A payload read back may be shorter than the stored value (a driver can cut text at an embedded NUL). `bytes` is
// SQL length(CAST(payload AS BLOB)); only a read whose UTF-8 size equals it is the whole stored payload.
const encoder=new TextEncoder();
export const readWholePayload=(payload,bytes)=>typeof payload==='string'&&encoder.encode(payload).length===Number(bytes);
// One statement reads both stores, so the pair is a consistent snapshot. exp is also read as SQL text: a JS Number
// cannot tell integers beyond 2^53 apart, and D1 rounds them on read. `whole` is false for a payload the driver cut.
export const settlementStatement=(db,id)=>db.prepare('SELECT r.id AS rid,r.user_id,r.slot,r.character_id,r.zone,r.exp,CAST(r.exp AS TEXT) AS exp_sql,r.payload,length(CAST(r.payload AS BLOB)) AS bytes,r.claimed,q.id AS qid,q.reason AS q_reason,q.payload AS q_payload,length(CAST(q.payload AS BLOB)) AS q_bytes FROM (SELECT 1) LEFT JOIN room_rewards r ON r.id=? LEFT JOIN room_reward_quarantine q ON q.id=?').bind(id,id);
export function settlementOf(row){
 const receipt=row?.rid==null?null:{user_id:row.user_id,slot:row.slot,character_id:row.character_id,zone:row.zone,exp:row.exp,exp_sql:row.exp_sql,payload:row.payload,claimed:row.claimed,whole:readWholePayload(row.payload,row.bytes)};
 const quarantine=row?.qid==null?null:{reason:row.q_reason,payload:row.q_payload,whole:readWholePayload(row.q_payload,row.q_bytes)};
 return {receipt,quarantine};
}
export const claimQuarantineEvidence=grant=>JSON.stringify({id:grant.id,zone:grant.zone,exp:grant.exp,raw:String(grant.payload).slice(0,CLAIM_EVIDENCE_RAW_LIMIT)});
// A published row is either byte-identical, or claimed=1 by a realm deployment whose claim appended
// baseExp/awardedExp/policyVersion. Loot receipts award their stored exp unscaled, so both must equal it.
// `scaled`: room receipts are awarded through the realm EXP policy, so awardedExp is any non-negative integer.
export function sameStoredPayload(row,expected,scaled=false){
 if(row.payload===expected)return true;
 if(row.claimed!==1)return false;
 const stored=plain(row.payload),original=plain(expected);
 if(!stored||!original||ANNOTATION.some(k=>Object.hasOwn(original,k)))return false;
 if(!ANNOTATION.every(k=>Object.hasOwn(stored,k))||stored.baseExp!==row.exp||!(scaled?Number.isSafeInteger(stored.awardedExp)&&stored.awardedExp>=0:stored.awardedExp===row.exp)||!Number.isSafeInteger(stored.policyVersion)||stored.policyVersion<1)return false;
 for(const k of ANNOTATION)delete stored[k];
 return same(stored,original);
}
// A claim-time quarantine of a receipt: terminal state whose evidence describes exactly this stored row.
export function isClaimQuarantine(quarantine,row,id){
 return !!quarantine&&row.claimed===2&&claimEvidenceProves(row.payload)&&CLAIM_QUARANTINE_REASONS.includes(quarantine.reason)&&quarantine.payload===claimQuarantineEvidence({id,zone:row.zone,exp:row.exp,payload:row.payload});
}
// An outbox record may be acknowledged only for a state this function names. `receipt` and `quarantine` must be read
// together (one batch) AFTER every write and race; any other combination (both stores holding the id without claim
// evidence, claimed=2 without exact evidence, an unknown claimed value, neither store) returns null and is never acked.
export const SETTLED=Object.freeze({receipt:'receipt',quarantine:'quarantine'});
export function settledState(id,receipt,quarantine,sameReceipt,sameQuarantine){
 if(receipt){
  if(!sameReceipt(receipt))return null;
  if(receipt.claimed===2)return receipt.whole===true&&quarantine?.whole===true&&isClaimQuarantine(quarantine,receipt,id)?SETTLED.receipt:null;
  return (receipt.claimed===0||receipt.claimed===1)&&!quarantine?SETTLED.receipt:null;
 }
 // A read cut short of the stored size (embedded NUL) is not the evidence it resembles.
 return quarantine?.whole===true&&sameQuarantine(quarantine)?SETTLED.quarantine:null;
}
// A publisher that finds an UNCLAIMED receipt contradicting its outbox record cannot repair it, and the claim has no
// outbox to compare with. It pins the contradiction as quarantine evidence AND isolates the row as claimed=2 in one
// atomic batch. claimed=2 is the terminal state every deployed claim already refuses to grant (a worker rolled back to a
// build that predates the quarantine check ignores the quarantine row, but never reads claimed<>0): no schema change, and
// rollback cannot pay the contradicted row. The state is never acknowledged (the evidence is not claim evidence, see
// isClaimQuarantine). The guards keep the pin from landing on a row already paid or isolated; a foreign quarantine row
// is left as it is (it also blocks the claim).
export const RECEIPT_MISMATCH='receipt-mismatch';
export const pinsMismatch=(receipt,quarantine)=>receipt?.whole===true&&receipt.claimed===0&&(!quarantine||quarantine.reason===RECEIPT_MISMATCH);
export const pinMismatchStatements=(db,id,evidence)=>{
 const text=JSON.stringify(evidence);
 return [
  db.prepare('INSERT OR IGNORE INTO room_reward_quarantine(id,reason,payload) SELECT ?,?,? WHERE EXISTS(SELECT 1 FROM room_rewards WHERE id=? AND claimed=0)').bind(id,RECEIPT_MISMATCH,text,id),
  db.prepare('UPDATE room_rewards SET claimed=2 WHERE id=? AND claimed=0 AND EXISTS(SELECT 1 FROM room_reward_quarantine WHERE id=? AND reason=? AND payload=?)').bind(id,id,RECEIPT_MISMATCH,text)
 ];
};
