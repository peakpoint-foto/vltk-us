import {validQcLootGrant} from './qc-loot.js';
import {sameStoredPayload,settledState,settlementStatement,settlementOf,batchInChunks,pinsMismatch,pinMismatchStatements,SETTLED} from './receipt-claim-state.js';
const payloadOf=g=>JSON.stringify({...g.metadata,kind:g.kind,tin:g.tin});
// A read that is not the whole stored value (a driver may cut text at an embedded NUL) proves nothing.
function sameReceipt(row,g,payload){
 return row&&row.whole===true&&row.user_id===g.uid&&row.slot===g.slot&&row.character_id===g.characterId&&row.zone===g.zone&&row.exp_sql==='0'&&sameStoredPayload(row,payload);
}
const REASONS=['owner-not-found','character-changed'];
// Quarantine evidence must preserve exactly this grant; INSERT OR IGNORE proves nothing about a pre-existing row.
const sameQuarantine=(row,g)=>!!row&&row.whole===true&&REASONS.includes(row.reason)&&row.payload===JSON.stringify(g);
// One statement per grant reads both owner facts (a join, not one query per table).
const ownerStatement=(db,g)=>db.prepare('SELECT u.id AS user_id,c.id AS character_id FROM (SELECT 1) LEFT JOIN users u ON u.ten=? LEFT JOIN characters c ON c.user_id=? AND c.slot=?').bind(g.account,g.uid,g.slot);
// A conflicting or malformed record is isolated: it is neither acknowledged nor allowed to stop the sound records
// beside it. The error is raised only after every sound record was settled, so the conflict stays visible and retried.
export class QcLootConflict extends Error{
 constructor(failures){super(failures[0].message);this.name='QcLootConflict';this.failures=failures;}
}
// Per-death records stay separate from the packed per-account EXP queue.
// A grant costs at most four D1 queries (settlement read, owner read, write, verify), issued in bounded batches.
export async function flushQcLoot(ph,onlyAccount){
 const all=[...(ph.qcDrops||[])].filter(([,g])=>!onlyAccount||g.account===onlyAccount).map(([id,g])=>({id,g:structuredClone(g),encoded:JSON.stringify(g)}));
 if(!all.length)return;
 const failures=[],captures=[];
 for(const c of all)if(c.id!==c.g.id||!validQcLootGrant(c.g))failures.push({id:c.id,message:'invalid-qc-loot-outbox'});else captures.push(c);
 if(!captures.length)throw new QcLootConflict(failures);
 const db=ph.env.DB,ack=new Set();
 try{
  const rows=await batchInChunks(db,captures.flatMap(({g})=>[settlementStatement(db,g.id),ownerStatement(db,g)])),writes=[],pending=[],late=[];
  for(let i=0;i<captures.length;i++){
   const {g}=captures[i],{receipt:existing,quarantine:evidence}=settlementOf(rows[i*2].results[0]),owner=rows[i*2+1].results[0],payload=payloadOf(g);
   const state=()=>settledState(g.id,existing,evidence,r=>sameReceipt(r,g,payload),q=>sameQuarantine(q,g));
   // The first read is only a triage; every acknowledgement (existing receipt included) is decided by the final read below.
   if(existing){
    if(state()!==SETTLED.receipt){failures.push({id:g.id,message:'qc-loot-receipt-mismatch'});if(pinsMismatch(existing,evidence))late.push(...pinMismatchStatements(db,g.id,g));continue;}
    pending.push({g,payload,want:SETTLED.receipt});continue;
   }
   if(evidence){
    if(state()!==SETTLED.quarantine){failures.push({id:g.id,message:'qc-loot-quarantine-mismatch'});continue;}
    pending.push({g,payload,want:SETTLED.quarantine});continue;
   }
   if(owner.user_id!==g.uid||owner.character_id!==g.characterId){
    writes.push(db.prepare('INSERT OR IGNORE INTO room_reward_quarantine(id,reason,payload) SELECT ?,?,? WHERE NOT EXISTS(SELECT 1 FROM room_rewards WHERE id=?)').bind(g.id,owner.user_id!==g.uid?'owner-not-found':'character-changed',JSON.stringify(g),g.id));pending.push({g,payload,want:SETTLED.quarantine});continue;
   }
   writes.push(db.prepare('INSERT OR IGNORE INTO room_rewards(id,user_id,slot,character_id,zone,exp,payload) SELECT ?,?,?,?,?,0,? WHERE EXISTS(SELECT 1 FROM characters WHERE id=? AND user_id=? AND slot=?) AND EXISTS(SELECT 1 FROM users WHERE id=? AND ten=?)')
    .bind(g.id,g.uid,g.slot,g.characterId,g.zone,payload,g.characterId,g.uid,g.slot,g.uid,g.account));pending.push({g,payload,want:SETTLED.receipt});
  }
  if(writes.length)await batchInChunks(db,writes);
  if(pending.length){
   // Post-read EVERY acknowledgement, both stores together; no IGNORE is proof, whichever store a race filled.
   const verified=await batchInChunks(db,pending.map(({g})=>settlementStatement(db,g.id)));
   for(let i=0;i<pending.length;i++){
    const {g,payload,want}=pending[i],{receipt,quarantine}=settlementOf(verified[i].results[0]);
    if(settledState(g.id,receipt,quarantine,r=>sameReceipt(r,g,payload),q=>sameQuarantine(q,g))===want)ack.add(g.id);
    else{
     failures.push({id:g.id,message:want===SETTLED.receipt?'qc-loot-publication-not-confirmed':'qc-loot-quarantine-not-confirmed'});
     if(pinsMismatch(receipt,quarantine))late.push(...pinMismatchStatements(db,g.id,g));
    }
   }
  }
  if(late.length)await batchInChunks(db,late);
  if(failures.length)throw new QcLootConflict(failures);
 }finally{
  // Do not erase a newer record installed while D1 yielded.
  for(const c of captures)if(ack.has(c.id)&&JSON.stringify(ph.qcDrops?.get(c.id))===c.encoded)ph.qcDrops.delete(c.id);
 }
}
