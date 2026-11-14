import {congExp} from './thuong.js';
import {chayNT,chanNT} from './nguyentu.js';
import {queueRoomRewards,rewardLines} from './room-reward-budget.js';
import {TIEU_KY_NHI_REWARD,validRoomRewardExp,applyQuestRoomReward} from './quest-room-reward.js';
export {queueRoomRewards} from './room-reward-budget.js';
const initialized=new WeakMap();
export const ROOM_REWARD_KIND_SQL="CASE WHEN json_valid(payload) THEN json_extract(payload,'$.kind') END";
export const ROOM_REWARD_DAY_SQL="CASE WHEN json_valid(payload) THEN json_extract(payload,'$.ngay') END";
export const ROOM_REWARD_ACCOUNT_SQL="CASE WHEN json_valid(payload) THEN json_extract(payload,'$.account') END";
export async function roomRewardSchema(db) {
  let ready=initialized.get(db);
  if(!ready) {
    ready=db.batch([
      db.prepare("CREATE TABLE IF NOT EXISTS room_rewards(id TEXT PRIMARY KEY,user_id INTEGER NOT NULL,slot INTEGER NOT NULL,character_id INTEGER,zone INTEGER NOT NULL,exp INTEGER NOT NULL,payload TEXT NOT NULL,claimed INTEGER NOT NULL DEFAULT 0)"),
      db.prepare("CREATE INDEX IF NOT EXISTS room_rewards_pending ON room_rewards(user_id,slot,claimed)"),
      db.prepare("CREATE TABLE IF NOT EXISTS room_reward_quarantine(id TEXT PRIMARY KEY,reason TEXT NOT NULL,payload TEXT NOT NULL)"),
    ]).then(async()=>{
      const columns=await db.prepare('PRAGMA table_info(room_rewards)').all();
      if(!columns.results.some(c=>c.name==='character_id')) {
        try{await db.prepare('ALTER TABLE room_rewards ADD COLUMN character_id INTEGER').run();}
        catch(e){const again=await db.prepare('PRAGMA table_info(room_rewards)').all();if(!again.results.some(c=>c.name==='character_id'))throw e;}
      }
      await db.prepare(`CREATE INDEX IF NOT EXISTS room_rewards_daily ON room_rewards(user_id,slot,character_id,${ROOM_REWARD_KIND_SQL},${ROOM_REWARD_DAY_SQL})`).run();
      await db.prepare(`CREATE INDEX IF NOT EXISTS room_reward_quarantine_account ON room_reward_quarantine(${ROOM_REWARD_ACCOUNT_SQL})`).run();
    }).catch(e=>{initialized.delete(db);throw e;});initialized.set(db,ready);
  }
  await ready;
}
async function quarantine(db,grant,reason) {
  await db.prepare('INSERT OR IGNORE INTO room_reward_quarantine(id,reason,payload) VALUES(?,?,?)').bind(grant.id,reason,JSON.stringify(grant)).run();
}
export function queueRoomReward(ph,mapName,account,owner,kind,zone,kn,tin=[],metadata={}) {
  return queueRoomRewards(ph,mapName,[{account,owner,kind,zone,kn,tin,metadata}]);
}
export async function flushRoomRewards(ph,onlyAccount) {
  const db=ph.env.DB;await roomRewardSchema(db);
  const sources=['qcCho','snCho','mcvCho'].map(mapName=>({mapName,entries:[...(ph[mapName]||[])].filter(([account])=>!onlyAccount||account===onlyAccount)}));
  // Seal the WHOLE captured snapshot before any publication awaits D1. A new
  // reward must not merge into a later receipt/account held by this snapshot.
  for(const {entries} of sources)for(const [,entry] of entries)for(const grant of entry._grants||[])grant._sealed=true;
  for(const {mapName,entries} of sources) for(const [account,entry] of entries) {
    const acknowledged=new Set();let legacyAcknowledged=false;
    try {
    if(!entry._published&&!entry._grants?.length&&Number(entry.kn)>0&&!entry._legacy) entry._legacy={id:crypto.randomUUID(),account,source:mapName,kn:entry.kn,tin:entry.tin};
    if(entry._legacy) {await quarantine(db,entry._legacy,'legacy-owner-unknown');legacyAcknowledged=true;}
    for(const grant of entry._grants||[]) {
      grant._sealed=true;
      if(!validRoomRewardExp(grant)||!Number.isInteger(grant.slot)||grant.slot<0||grant.slot>2) throw new Error('invalid-room-reward');
      if(grant.kind===TIEU_KY_NHI_REWARD&&(!Number.isSafeInteger(grant.uid)||grant.uid<=0||!Number.isSafeInteger(grant.characterId)||grant.characterId<=0||Object.keys(grant.metadata||{}).length))throw Error('invalid-room-quest-owner');
      const existing=await db.prepare('SELECT user_id,slot,character_id,zone,exp,payload FROM room_rewards WHERE id = ?').bind(grant.id).first();
      if(existing) {
        if((grant.uid&&existing.user_id!==grant.uid)||existing.slot!==grant.slot||existing.exp!==grant.kn) throw new Error('room-reward-receipt-mismatch');
        if(grant.kind===TIEU_KY_NHI_REWARD&&(existing.character_id!==grant.characterId||existing.zone!==grant.zone||JSON.parse(existing.payload).kind!==grant.kind))throw Error('room-reward-receipt-mismatch');
        acknowledged.add(grant.id);
        continue;
      }
      const user=await db.prepare('SELECT id FROM users WHERE ten = ?').bind(grant.account).first();
      if(!user||(grant.uid&&user.id!==grant.uid)) {await quarantine(db,grant,'owner-not-found');acknowledged.add(grant.id);continue;}
      const character=await db.prepare('SELECT id FROM characters WHERE user_id = ? AND slot = ?').bind(user.id,grant.slot).first();
      if(!character||(grant.characterId&&character.id!==grant.characterId)) {await quarantine(db,grant,'character-changed');acknowledged.add(grant.id);continue;}
      grant.characterId=character.id;
      await db.prepare('INSERT OR IGNORE INTO room_rewards(id,user_id,slot,character_id,zone,exp,payload) VALUES(?,?,?,?,?,?,?)')
        .bind(grant.id,user.id,grant.slot,grant.characterId,grant.zone,grant.kn,JSON.stringify({...grant.metadata,kind:grant.kind,tin:grant.tin})).run();
      acknowledged.add(grant.id);
    }
    } finally {
      // Another socket may enqueue while D1 is awaited. Prune acknowledged IDs
      // from the current entry, not the stale entry observed at loop entry.
      const current=ph[mapName]?.get(account);
      if(current&&(acknowledged.size||legacyAcknowledged)) {
        const next={...current,tin:rewardLines(current.tin),_grants:(current._grants||[]).filter(g=>!acknowledged.has(g.id)),_published:true};
        if(legacyAcknowledged&&next._legacy?.id===entry._legacy?.id)delete next._legacy;
        ph[mapName].set(account,next);
      }
    }
  }
}
export async function claimRoomRewards(env,uid,slot,mutation) {
  const raw=env.DB.raw;await roomRewardSchema(raw);
  const row=mutation?.row||await raw.prepare('SELECT id, data, ver FROM characters WHERE user_id = ? AND slot = ?').bind(uid,slot).first();
  if(!row) return null;
  const pending=await raw.prepare('SELECT id,zone,exp,payload FROM room_rewards WHERE user_id = ? AND slot = ? AND character_id = ? AND claimed = 0 ORDER BY id LIMIT 100').bind(uid,slot,row.id).all();
  if(!pending.results.length&&!mutation?.persist) return null;
  const hero=mutation?.hero||JSON.parse(row.data),ver=Number(row.ver)||0;
  // Pulse inventory and source receipts must have a single commit point. A
  // failed claim must never leave an earlier drink/pickup debit to run again.
  const commands=[...(mutation?.commands||[])];
  const output=Object.create(null);
  for(const grant of pending.results) {
    const payload=JSON.parse(grant.payload),key=payload.kind;
    const quest=key===TIEU_KY_NHI_REWARD;
    const tin=quest?applyQuestRoomReward(hero,{kind:key,zone:grant.zone,kn:grant.exp}):(payload.tin||[]);
    if(!quest)congExp(hero,grant.exp);
    commands.push(raw.prepare('UPDATE room_rewards SET claimed = 1 WHERE id = ? AND user_id = ? AND slot = ? AND character_id = ? AND claimed = 0').bind(grant.id,uid,slot,row.id),chanNT(raw));
    if(tin===null)continue; // A stale/ineligible stage consumes the receipt without granting progress.
    const result=output[key]||(output[key]={kn:0,tin:[],events:[]});result.kn+=grant.exp;result.tin.push(...tin);result.events.push({...payload,tin,kn:grant.exp});
  }
  // Serialize only after every grant has been applied to the cloned character.
  commands.unshift(raw.prepare("UPDATE characters SET data = ?, sua_luc = datetime('now'), ver = ver + 1 WHERE user_id = ? AND slot = ? AND ver = ? AND id = ?").bind(JSON.stringify(hero),uid,slot,ver,row.id),chanNT(raw));
  await chayNT(raw,commands);
  return {hero,output};
}
