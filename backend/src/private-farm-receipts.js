import {roomRewardSchema} from './room-rewards.js';
import {sameStoredPayload,settledState,settlementStatement,settlementOf,batchInChunks,pinsMismatch,pinMismatchStatements,SETTLED} from './receipt-claim-state.js';
import {validPrivateDeath,PRIVATE_DEATH_KIND,PRIVATE_COMBAT} from './private-farm-combat.js';
export const privateDeathPayload=g=>JSON.stringify({kind:PRIVATE_DEATH_KIND,tin:[],death:g});
// A claim may have annotated (realm) or quarantined (claimed=2) the row after publication; see receipt-claim-state.js.
// A read that is not the whole stored value (a driver may cut text at an embedded NUL) proves nothing.
const sameReceipt=(r,g,payload)=>r&&r.whole===true&&r.user_id===g.owner.uid&&r.slot===g.owner.slot&&r.character_id===g.owner.characterId&&r.zone===g.owner.zone&&r.exp_sql===String(g.kn)&&sameStoredPayload(r,payload);
const sameQuarantine=(r,g,reason)=>!!r&&r.whole===true&&r.reason===reason&&r.payload===JSON.stringify(g);
// One statement per grant reads both owner facts (a join, not one query per table).
const ownerStatement=(db,o)=>db.prepare('SELECT u.id AS user_id,c.id AS character_id FROM (SELECT 1) LEFT JOIN users u ON u.id=? LEFT JOIN characters c ON c.user_id=? AND c.slot=?').bind(o.uid,o.uid,o.slot);
// A grant costs at most four D1 queries (settlement read, owner read, write, verify), issued in bounded batches.
// The caller must validate each owning-zone death proof inside its storage queue.
// This function never removes an outbox record or mutates a character directly.
export async function publishPrivateDeaths(db,grants){
 if(!Array.isArray(grants)||grants.length>PRIVATE_COMBAT.pending||grants.some(g=>!validPrivateDeath(g))||new Set(grants.map(g=>g.id)).size!==grants.length)throw Error('private-publication-grants');
 const captured=structuredClone(grants);if(!captured.length)return[];
 await roomRewardSchema(db);
 const rows=await batchInChunks(db,captured.flatMap(g=>[settlementStatement(db,g.id),ownerStatement(db,g.owner)]));
 const writes=[],settlements=[];
 for(let i=0;i<captured.length;i++){
  const g=captured[i],o=g.owner,payload=privateDeathPayload(g),{receipt,quarantine}=settlementOf(rows[i*2].results[0]),own=rows[i*2+1].results[0];
  if(receipt){
   if(settledState(g.id,receipt,quarantine,r=>sameReceipt(r,g,payload),()=>false)!==SETTLED.receipt){
    if(pinsMismatch(receipt,quarantine))await db.batch(pinMismatchStatements(db,g.id,g));
    throw Error('private-receipt-mismatch');
   }
   settlements.push({g,status:'published',payload});continue;
  }
  const reason=own.user_id!==o.uid?'owner-not-found':own.character_id!==o.characterId?'character-changed':null;
  if(quarantine){if(!['owner-not-found','character-changed'].includes(quarantine.reason)||!sameQuarantine(quarantine,g,quarantine.reason))throw Error('private-quarantine-mismatch');settlements.push({g,status:'quarantined',reason:quarantine.reason});continue;}
  if(reason){writes.push(db.prepare('INSERT OR IGNORE INTO room_reward_quarantine(id,reason,payload) SELECT ?,?,? WHERE NOT EXISTS(SELECT 1 FROM room_rewards WHERE id=?)').bind(g.id,reason,JSON.stringify(g),g.id));settlements.push({g,status:'quarantined',reason});}
  else{
   writes.push(db.prepare('INSERT OR IGNORE INTO room_rewards(id,user_id,slot,character_id,zone,exp,payload) SELECT ?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM characters WHERE id=? AND user_id=? AND slot=?) AND EXISTS(SELECT 1 FROM users WHERE id=?)').bind(g.id,o.uid,o.slot,o.characterId,o.zone,g.kn,payload,o.characterId,o.uid,o.slot,o.uid));settlements.push({g,status:'published',payload});
  }
 }
 if(writes.length)await batchInChunks(db,writes);
 // Post-read EVERY acknowledgement, both stores together, including existing rows; no IGNORE is proof.
 const verified=await batchInChunks(db,settlements.map(s=>settlementStatement(db,s.g.id)));
 for(let i=0;i<settlements.length;i++){
  const s=settlements[i],want=s.status==='published'?SETTLED.receipt:SETTLED.quarantine,{receipt,quarantine}=settlementOf(verified[i].results[0]);
  if(settledState(s.g.id,receipt,quarantine,r=>sameReceipt(r,s.g,s.payload),q=>sameQuarantine(q,s.g,s.reason))!==want){
   if(pinsMismatch(receipt,quarantine))await db.batch(pinMismatchStatements(db,s.g.id,s.g));
   throw Error('private-publication-not-confirmed');
  }
 }
 return settlements.map(s=>({id:s.g.id,status:s.status}));
}
