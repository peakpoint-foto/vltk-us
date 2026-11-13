// Run inside the shared combat queue. Published and pending receipt IDs form
// one admission ledger, so reconnects/wave changes cannot mint daily credits.
import {roomRewardSchema,ROOM_REWARD_KIND_SQL,ROOM_REWARD_DAY_SQL,ROOM_REWARD_ACCOUNT_SQL,ROOM_REWARD_REVIEW_SQL} from '../room-rewards.js';
import {GH} from '../gioihan.js';
import {ymdVN} from '../gio.js';
export async function readSnQuota(ph,owner){
  const {uid,o:slot,characterId}=owner||{};
  if(!Number.isSafeInteger(uid)||uid<=0||!Number.isInteger(slot)||slot<0||slot>2||!Number.isSafeInteger(characterId)||characterId<=0)throw Error('sn-quota-owner');
  const db=ph.env.DB;await roomRewardSchema(db);const ngay=ymdVN(),limit=GH.sn.toiDa;
  // One statement gives every component the same D1 read snapshot. The named
  // partial index prevents review checks from walking valid historical grants.
  const decision=await db.prepare(`SELECT
    (SELECT json_group_array(id) FROM (SELECT id FROM room_rewards WHERE user_id=? AND slot=? AND character_id=? AND ${ROOM_REWARD_KIND_SQL}='snThuong' AND ${ROOM_REWARD_DAY_SQL}=? LIMIT ?)) AS quota_ids,
    (EXISTS(SELECT 1 FROM room_rewards INDEXED BY room_rewards_sn_review WHERE user_id=? AND slot=? AND character_id=? AND (${ROOM_REWARD_REVIEW_SQL}) LIMIT 1)
     OR EXISTS(SELECT 1 FROM room_rewards INDEXED BY room_rewards_sn_review WHERE user_id=? AND slot=? AND character_id IS NULL AND (${ROOM_REWARD_REVIEW_SQL}) LIMIT 1)) AS needs_review,
    EXISTS(SELECT 1 FROM room_reward_quarantine WHERE ${ROOM_REWARD_ACCOUNT_SQL}=? AND CASE WHEN json_valid(payload) THEN json_extract(payload,'$.source')='snCho' OR (json_extract(payload,'$.kind')='snThuong' AND (json_extract(payload,'$.characterId') IS NULL OR json_extract(payload,'$.characterId')=?)) ELSE 0 END LIMIT 1) AS quarantined
  `).bind(uid,slot,characterId,ngay,limit,uid,slot,characterId,uid,slot,owner.tk||owner.ten,characterId).first();
  if(!decision)throw Error('sn-quota-query');
  const published=JSON.parse(decision.quota_ids);if(!Array.isArray(published))throw Error('sn-quota-query');
  const entry=ph.snCho?.get(owner.tk||owner.ten);
  const ids=new Set(published);let doiSoat=!!(decision.needs_review||decision.quarantined||entry?._legacy||(!entry?._published&&!entry?._grants?.length&&Number(entry?.kn)>0));
  for(const grant of entry?._grants||[]){
    if(grant.kind!=='snThuong'||grant.slot!==slot||(grant.uid&&grant.uid!==uid)||(grant.characterId&&grant.characterId!==characterId))continue;
    if(!grant.uid||!grant.characterId||!Number.isInteger(grant.metadata?.ngay)||typeof grant.id!=='string'){doiSoat=true;continue;}
    if(grant.metadata.ngay===ngay)ids.add(grant.id);
  }
  return {uid,slot,characterId,ngay,dem:Math.min(limit,ids.size),toiDa:limit,doiSoat};
}
export function validSnQuota(quota,owner){
  return !!quota&&quota.uid===owner?.uid&&quota.slot===owner?.o&&quota.characterId===owner?.characterId&&quota.ngay===ymdVN()&&Number.isInteger(quota.dem)&&quota.dem>=0&&quota.toiDa===GH.sn.toiDa;
}
