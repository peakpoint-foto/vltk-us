import {validQcLootGrant} from './qc-loot.js';
const payloadOf=g=>JSON.stringify({...g.metadata,kind:g.kind,tin:g.tin});
function sameReceipt(row,g,payload){
 return row&&row.user_id===g.uid&&row.slot===g.slot&&row.character_id===g.characterId&&row.zone===g.zone&&row.exp===0&&row.payload===payload;
}
// Per-death records stay separate from the packed per-account EXP queue.
// Three bounded D1 batches also avoid a query round-trip per loot recipient.
export async function flushQcLoot(ph,onlyAccount){
 const captures=[...(ph.qcDrops||[])].filter(([,g])=>!onlyAccount||g.account===onlyAccount).map(([id,g])=>({id,g:structuredClone(g),encoded:JSON.stringify(g)}));
 if(!captures.length)return;
 for(const {id,g} of captures)if(id!==g.id||!validQcLootGrant(g))throw Error('invalid-qc-loot-outbox');
 const db=ph.env.DB,ack=new Set();
 try{
  const queries=captures.flatMap(({g})=>[
   db.prepare('SELECT user_id,slot,character_id,zone,exp,payload FROM room_rewards WHERE id=?').bind(g.id),
   db.prepare('SELECT id FROM users WHERE ten=?').bind(g.account),
   db.prepare('SELECT id FROM characters WHERE user_id=? AND slot=?').bind(g.uid,g.slot),
  ]),rows=await db.batch(queries),writes=[],inserted=[],quarantined=[];
  for(let i=0;i<captures.length;i++){
   const {g}=captures[i],existing=rows[i*3].results[0],user=rows[i*3+1].results[0],character=rows[i*3+2].results[0],payload=payloadOf(g);
   if(existing){if(!sameReceipt(existing,g,payload))throw Error('qc-loot-receipt-mismatch');ack.add(g.id);continue;}
   if(user?.id!==g.uid||character?.id!==g.characterId){
    writes.push(db.prepare('INSERT OR IGNORE INTO room_reward_quarantine(id,reason,payload) VALUES(?,?,?)').bind(g.id,user?.id!==g.uid?'owner-not-found':'character-changed',JSON.stringify(g)));quarantined.push(g.id);continue;
   }
   writes.push(db.prepare('INSERT OR IGNORE INTO room_rewards(id,user_id,slot,character_id,zone,exp,payload) SELECT ?,?,?,?,?,0,? WHERE EXISTS(SELECT 1 FROM characters WHERE id=? AND user_id=? AND slot=?) AND EXISTS(SELECT 1 FROM users WHERE id=? AND ten=?)')
    .bind(g.id,g.uid,g.slot,g.characterId,g.zone,payload,g.characterId,g.uid,g.slot,g.uid,g.account));inserted.push({g,payload});
  }
  if(writes.length)await db.batch(writes);
  for(const id of quarantined)ack.add(id);
  if(inserted.length){
   const verified=await db.batch(inserted.map(({g})=>db.prepare('SELECT user_id,slot,character_id,zone,exp,payload FROM room_rewards WHERE id=?').bind(g.id)));
   let mismatch=false;
   for(let i=0;i<inserted.length;i++){const {g,payload}=inserted[i];if(sameReceipt(verified[i].results[0],g,payload))ack.add(g.id);else mismatch=true;}
   if(mismatch)throw Error('qc-loot-publication-not-confirmed');
  }
 }finally{
  // Do not erase a newer record installed while D1 yielded.
  for(const c of captures)if(ack.has(c.id)&&JSON.stringify(ph.qcDrops?.get(c.id))===c.encoded)ph.qcDrops.delete(c.id);
 }
}
