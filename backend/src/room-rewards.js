import {congExp} from './thuong.js';
import {realmExpAward} from './reward-policy.js';
import {realmPolicy} from './realm-policy.js';
import {chayNT,chanNT} from './nguyentu.js';
import {queueCharacterWrite} from './character-write-batch.js';
import {queueRoomRewards,rewardLines} from './room-reward-budget.js';
import {receiptPosition,committedReceiptCheckpoint,committedReceiptSource,producerOf,ReceiptCheckpointConflict} from './phong/receipt-sequence.js';
import {TIEU_KY_NHI_REWARD,validRoomRewardExp,applyQuestRoomReward} from './quest-room-reward.js';
import {flushQcLoot} from './qc-loot-receipts.js';
import {QC_LOOT} from './qc-loot.js';
import {PRIVATE_DEATH_KIND} from './private-farm-combat.js';
import {preparePrivateDeathClaim} from './private-farm-claim.js';
import {pruneClaimGround,prepareQcLootClaim} from './qc-loot-claim.js';
import {groundDB} from './dat-ben.js';
import {GH} from './gioihan.js';
export {queueRoomRewards} from './room-reward-budget.js';
const initialized=new WeakMap();
export const ROOM_REWARD_KIND_SQL="CASE WHEN json_valid(payload) THEN json_extract(payload,'$.kind') END";
export const ROOM_REWARD_DAY_SQL="CASE WHEN json_valid(payload) THEN json_extract(payload,'$.ngay') END";
export const ROOM_REWARD_ACCOUNT_SQL="CASE WHEN json_valid(payload) THEN json_extract(payload,'$.account') END";
// Valid dated history is deliberately absent from the reconciliation index.
export const ROOM_REWARD_REVIEW_SQL="CASE WHEN json_valid(payload) THEN (json_extract(payload,'$.kind')='snThuong' AND json_type(payload,'$.ngay') IS NOT 'integer') ELSE 1 END";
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
async function quarantine(db,grant,reason) {
  await db.prepare('INSERT OR IGNORE INTO room_reward_quarantine(id,reason,payload) VALUES(?,?,?)').bind(grant.id,reason,JSON.stringify(grant)).run();
}
async function checkPosition(db,grant,allowLegacy){
  const position=receiptPosition(grant);if(!position)return;
  const row=await db.prepare('SELECT producer,sequence FROM room_reward_positions WHERE receipt_id=?').bind(grant.id).first();
  if(!row&&allowLegacy)return;
  if(!row||row.producer!==position.producer||row.sequence!==position.sequence)throw Error('room-reward-receipt-position');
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
export async function preflightRoomRewardSource(ph){
  const producer=producerOf(ph);if(!producer)return;
  const db=ph.env.DB;await roomRewardSchema(db);
  const row=await db.prepare('SELECT sequence FROM room_reward_checkpoints WHERE producer=?').bind(producer).first();
  if(row&&checkpointSequence(row.sequence)>(ph.qcReceiptState?.sequence||0))throw new ReceiptCheckpointConflict(producer,row.sequence);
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
async function checkPublishedPosition(db,ph,grant,position){
  const row=await db.prepare('SELECT p.producer,p.sequence,c.sequence AS retired FROM (SELECT 1) LEFT JOIN room_reward_positions p ON p.receipt_id=? LEFT JOIN room_reward_checkpoints c ON c.producer=?').bind(grant.id,position.producer).first();
  const retired=row?.retired==null?0:checkpointSequence(row.retired);observeCheckpoint(ph,position.producer,retired);
  if(row?.producer!=null){if(row.producer!==position.producer||row.sequence!==position.sequence)throw Error('room-reward-receipt-position');return;}
  if(!row||retired<position.sequence)throw Error('room-reward-receipt-position');
}
export function queueRoomReward(ph,mapName,account,owner,kind,zone,kn,tin=[],metadata={},objective=null) {
  return queueRoomRewards(ph,mapName,[{account,owner,kind,zone,kn,tin,metadata,objective}]);
}
export async function flushRoomRewards(ph,onlyAccount) {
  const db=ph.env.DB;await roomRewardSchema(db);
  await flushQcLoot(ph,onlyAccount);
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
      const position=receiptPosition(grant);
      let retired=0;
      if(position){
        const checkpoint=await db.prepare('SELECT sequence FROM room_reward_checkpoints WHERE producer=?').bind(position.producer).first();
        if(checkpoint)retired=checkpointSequence(checkpoint.sequence);
        observeCheckpoint(ph,position.producer,retired);
      }
      const existing=await db.prepare('SELECT user_id,slot,character_id,zone,exp,payload FROM room_rewards WHERE id = ?').bind(grant.id).first();
      if(existing) {
        if((grant.uid&&existing.user_id!==grant.uid)||existing.slot!==grant.slot||existing.exp!==grant.kn) throw new Error('room-reward-receipt-mismatch');
        if(grant.kind===TIEU_KY_NHI_REWARD&&(existing.character_id!==grant.characterId||existing.zone!==grant.zone||parseReceiptPayload(existing.payload)?.kind!==grant.kind))throw Error('room-reward-receipt-mismatch');
        await checkPosition(db,grant,true);
        acknowledged.add(grant.id);
        continue;
      }
      if(position){
        if(retired>=position.sequence){acknowledged.add(grant.id);continue;}
      }
      const user=await db.prepare('SELECT id FROM users WHERE ten = ?').bind(grant.account).first();
      if(!user||(grant.uid&&user.id!==grant.uid)) {await quarantine(db,grant,'owner-not-found');acknowledged.add(grant.id);continue;}
      const character=await db.prepare('SELECT id FROM characters WHERE user_id = ? AND slot = ?').bind(user.id,grant.slot).first();
      if(!character||(grant.characterId&&character.id!==grant.characterId)) {await quarantine(db,grant,'character-changed');acknowledged.add(grant.id);continue;}
      grant.characterId=character.id;
      const values=[grant.id,user.id,grant.slot,grant.characterId,grant.zone,grant.kn,JSON.stringify({...grant.metadata,kind:grant.kind,tin:grant.tin,...(grant.objective?{weeklyObjective:grant.objective}:{})})];
      // The owner read above can be stale: the insert re-proves user+character ownership in the same statement, so an
      // account deleted in between leaves no orphan receipt. Nothing written => nothing acknowledged (outbox kept; the next
      // flush re-reads and quarantines owner-not-found), except a position retired meanwhile.
      const owned='EXISTS(SELECT 1 FROM characters WHERE id=? AND user_id=? AND slot=?) AND EXISTS(SELECT 1 FROM users WHERE id=? AND ten=?)',ownedArgs=[grant.characterId,user.id,grant.slot,user.id,grant.account];
      let wrote;
      if(position){
        // Repeat retirement checks inside the same atomic batch as both writes.
        // A concurrent checkpoint/compaction cannot reopen the read/write gap.
        const results=await db.batch([
          db.prepare(`INSERT OR IGNORE INTO room_rewards(id,user_id,slot,character_id,zone,exp,payload) SELECT ?,?,?,?,?,?,? WHERE ${owned} AND NOT EXISTS(SELECT 1 FROM room_reward_checkpoints WHERE producer=? AND sequence>=?)`).bind(...values,...ownedArgs,position.producer,position.sequence),
          db.prepare('INSERT INTO room_reward_positions(receipt_id,producer,sequence,published_at) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM room_rewards WHERE id=?) AND NOT EXISTS(SELECT 1 FROM room_reward_checkpoints WHERE producer=? AND sequence>=?) ON CONFLICT(receipt_id) DO NOTHING').bind(grant.id,position.producer,position.sequence,Date.now(),grant.id,position.producer,position.sequence)
        ]);
        wrote=results[0]?.meta?.changes>0;
      }else wrote=(await db.prepare(`INSERT OR IGNORE INTO room_rewards(id,user_id,slot,character_id,zone,exp,payload) SELECT ?,?,?,?,?,?,? WHERE ${owned}`).bind(...values,...ownedArgs).run()).meta?.changes>0;
      if(!wrote&&!await db.prepare('SELECT 1 AS x FROM room_rewards WHERE id = ?').bind(grant.id).first()){
        const retiredNow=position?await db.prepare('SELECT sequence FROM room_reward_checkpoints WHERE producer=?').bind(position.producer).first():null;
        if(retiredNow&&checkpointSequence(retiredNow.sequence)>=position.sequence){observeCheckpoint(ph,position.producer,retiredNow.sequence);acknowledged.add(grant.id);}
        continue;
      }
      if(position)await checkPublishedPosition(db,ph,grant,position);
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
export const ROOM_CLAIM_LIMITS=Object.freeze({page:100,scan:1000,claims:100});
export async function claimRoomRewards(env,uid,slot,mutation) {
  const raw=env.DB.raw;await roomRewardSchema(raw);
  const row=mutation?.row||await raw.prepare('SELECT id, data, ver FROM characters WHERE user_id = ? AND slot = ?').bind(uid,slot).first();
  if(!row)return null;
  const hero=mutation?.hero||JSON.parse(row.data),ver=Number(row.ver)||0,now=Date.now();
  // Realm deployments scale receipt EXP and record verified weekly kill proofs.
  const realm=env?.REALM_ID?realmPolicy(env):null,awardedExp=base=>realm?realmExpAward(env,base,'room-receipt'):base;
  const query=cursor=>raw.prepare('SELECT id,zone,exp,payload FROM room_rewards WHERE user_id = ? AND slot = ? AND character_id = ? AND claimed = 0 AND id > ? ORDER BY id LIMIT 100').bind(uid,slot,row.id,cursor).all();
  let cursor=typeof hero.srv?.roomRewardCursor==='string'?hero.srv.roomRewardCursor:'',page=await query(cursor);
  if(!page.results.length&&cursor){cursor='';page=await query(cursor);}
  if(!page.results.length&&!mutation?.persist)return null;
  const expired=pruneClaimGround(hero,now),commands=[...(mutation?.commands||[])],output=Object.create(null),ground=[];
  let scanned=0,claimed=0,deferred=0,groundReady=false;
  if(expired.length){await groundDB(env);groundReady=true;for(const item of expired)commands.push(raw.prepare('DELETE FROM ground_items WHERE id=? AND item=? AND expires<=?').bind(item.g,JSON.stringify(item),now));}
  outer:while(page.results.length){
    for(const grant of page.results){
      cursor=grant.id;scanned++;
      // A receipt whose payload cannot be parsed has no verifiable kind or
      // value. Quarantine it (evidence kept, never granted) instead of throwing:
      // an uncaught parse error would re-run on every pulse and block every
      // later receipt of this character.
      const payload=parseReceiptPayload(grant.payload);
      if(!payload){
        commands.push(raw.prepare('INSERT OR IGNORE INTO room_reward_quarantine(id,reason,payload) VALUES(?,?,?)').bind(grant.id,'payload-corrupt',JSON.stringify({id:grant.id,zone:grant.zone,exp:grant.exp,raw:String(grant.payload).slice(0,2000)})));
        commands.push(raw.prepare('UPDATE room_rewards SET claimed = 2 WHERE id = ? AND user_id = ? AND slot = ? AND character_id = ? AND claimed = 0').bind(grant.id,uid,slot,row.id));
        if(scanned>=ROOM_CLAIM_LIMITS.scan)break outer;
        continue;
      }
      const key=payload.kind,quest=key===TIEU_KY_NHI_REWARD,privateDeath=key===PRIVATE_DEATH_KIND,loot=key===QC_LOOT.kind||privateDeath;
      if(!validRoomRewardExp({kind:key,zone:grant.zone,kn:grant.exp}))throw Error(quest?'invalid-room-quest-reward':'invalid-room-reward-value');
      let tin=payload.tin||[],lootResult;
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
      if(realm)commands.push(raw.prepare("UPDATE room_rewards SET claimed = 1, payload = json_set(payload,'$.baseExp',?,'$.awardedExp',?,'$.policyVersion',?) WHERE id = ? AND user_id = ? AND slot = ? AND character_id = ? AND claimed = 0").bind(grant.exp,awarded,realm.version,grant.id,uid,slot,row.id));
      else commands.push(raw.prepare('UPDATE room_rewards SET claimed = 1 WHERE id = ? AND user_id = ? AND slot = ? AND character_id = ? AND claimed = 0').bind(grant.id,uid,slot,row.id));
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
