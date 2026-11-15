import {roomRewardSchema} from './room-rewards.js';
import {validPrivateDeath,PRIVATE_DEATH_KIND,PRIVATE_COMBAT} from './private-farm-combat.js';
export const privateDeathPayload=g=>JSON.stringify({kind:PRIVATE_DEATH_KIND,tin:[],death:g});
const sameReceipt=(r,g,payload)=>r&&r.user_id===g.owner.uid&&r.slot===g.owner.slot&&r.character_id===g.owner.characterId&&r.zone===g.owner.zone&&r.exp===g.kn&&r.payload===payload;
const sameQuarantine=(r,g,reason)=>r&&r.reason===reason&&r.payload===JSON.stringify(g);
// Bound every D1 batch; partial publication remains retryable by immutable ID/payload.
async function batches(db,statements){const result=[];for(let i=0;i<statements.length;i+=64)result.push(...await db.batch(statements.slice(i,i+64)));return result;}
// The caller must validate each owning-zone death proof inside its storage queue.
// This function never removes an outbox record or mutates a character directly.
export async function publishPrivateDeaths(db,grants){
 if(!Array.isArray(grants)||grants.length>PRIVATE_COMBAT.pending||grants.some(g=>!validPrivateDeath(g))||new Set(grants.map(g=>g.id)).size!==grants.length)throw Error('private-publication-grants');
 const captured=structuredClone(grants);if(!captured.length)return[];
 await roomRewardSchema(db);
 const rows=await batches(db,captured.flatMap(g=>[
  db.prepare('SELECT user_id,slot,character_id,zone,exp,payload FROM room_rewards WHERE id=?').bind(g.id),
  db.prepare('SELECT reason,payload FROM room_reward_quarantine WHERE id=?').bind(g.id),
  db.prepare('SELECT id FROM users WHERE id=?').bind(g.owner.uid),
  db.prepare('SELECT id FROM characters WHERE user_id=? AND slot=?').bind(g.owner.uid,g.owner.slot),
 ]));
 const writes=[],settlements=[];
 for(let i=0;i<captured.length;i++){
  const g=captured[i],o=g.owner,payload=privateDeathPayload(g),receipt=rows[i*4].results[0],quarantine=rows[i*4+1].results[0],user=rows[i*4+2].results[0],character=rows[i*4+3].results[0];
  if(receipt){if(quarantine||!sameReceipt(receipt,g,payload))throw Error('private-receipt-mismatch');settlements.push({g,status:'published',payload});continue;}
  const reason=user?.id!==o.uid?'owner-not-found':character?.id!==o.characterId?'character-changed':null;
  if(quarantine){if(!['owner-not-found','character-changed'].includes(quarantine.reason)||!sameQuarantine(quarantine,g,quarantine.reason))throw Error('private-quarantine-mismatch');settlements.push({g,status:'quarantined',reason:quarantine.reason});continue;}
  if(reason){writes.push(db.prepare('INSERT OR IGNORE INTO room_reward_quarantine(id,reason,payload) VALUES(?,?,?)').bind(g.id,reason,JSON.stringify(g)));settlements.push({g,status:'quarantined',reason});}
  else{
   writes.push(db.prepare('INSERT OR IGNORE INTO room_rewards(id,user_id,slot,character_id,zone,exp,payload) SELECT ?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM characters WHERE id=? AND user_id=? AND slot=?) AND EXISTS(SELECT 1 FROM users WHERE id=?)').bind(g.id,o.uid,o.slot,o.characterId,o.zone,g.kn,payload,o.characterId,o.uid,o.slot,o.uid));settlements.push({g,status:'published',payload});
  }
 }
 if(writes.length)await batches(db,writes);
 // Post-read EVERY acknowledgement, including existing rows; no IGNORE is proof.
 const verified=await batches(db,settlements.map(s=>s.status==='published'?db.prepare('SELECT user_id,slot,character_id,zone,exp,payload FROM room_rewards WHERE id=?').bind(s.g.id):db.prepare('SELECT reason,payload FROM room_reward_quarantine WHERE id=?').bind(s.g.id)));
 for(let i=0;i<settlements.length;i++){const s=settlements[i],row=verified[i].results[0];if(s.status==='published'?!sameReceipt(row,s.g,s.payload):!sameQuarantine(row,s.g,s.reason))throw Error('private-publication-not-confirmed');}
 return settlements.map(s=>({id:s.g.id,status:s.status}));
}
