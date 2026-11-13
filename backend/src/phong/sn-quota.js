// Run inside the shared combat queue. Published and pending receipt IDs form
// one admission ledger, so reconnects/wave changes cannot mint daily credits.
import {roomRewardSchema,ROOM_REWARD_KIND_SQL,ROOM_REWARD_DAY_SQL,ROOM_REWARD_ACCOUNT_SQL} from '../room-rewards.js';
import {GH} from '../gioihan.js';
import {ymdVN} from '../gio.js';
export async function readSnQuota(ph,owner){
  const {uid,o:slot,characterId}=owner||{};
  if(!Number.isSafeInteger(uid)||uid<=0||!Number.isInteger(slot)||slot<0||slot>2||!Number.isSafeInteger(characterId)||characterId<=0)throw Error('sn-quota-owner');
  const db=ph.env.DB;await roomRewardSchema(db);const ngay=ymdVN(),limit=GH.sn.toiDa;
  const [dated,legacy,quarantined,malformed]=await Promise.all([
    db.prepare(`SELECT id FROM room_rewards WHERE user_id=? AND slot=? AND character_id=? AND ${ROOM_REWARD_KIND_SQL}='snThuong' AND ${ROOM_REWARD_DAY_SQL}=? LIMIT ?`).bind(uid,slot,characterId,ngay,limit).all(),
    db.prepare(`SELECT id FROM room_rewards WHERE user_id=? AND slot=? AND (character_id=? OR character_id IS NULL) AND ${ROOM_REWARD_KIND_SQL}='snThuong' AND (CASE WHEN json_valid(payload) THEN json_type(payload,'$.ngay') END IS NOT 'integer') LIMIT 1`).bind(uid,slot,characterId).first(),
    db.prepare(`SELECT id FROM room_reward_quarantine WHERE ${ROOM_REWARD_ACCOUNT_SQL}=? AND CASE WHEN json_valid(payload) THEN json_extract(payload,'$.source')='snCho' OR (json_extract(payload,'$.kind')='snThuong' AND (json_extract(payload,'$.characterId') IS NULL OR json_extract(payload,'$.characterId')=?)) ELSE 0 END LIMIT 1`).bind(owner.tk||owner.ten,characterId).first(),
    db.prepare('SELECT id FROM room_rewards WHERE user_id=? AND slot=? AND (character_id=? OR character_id IS NULL) AND NOT json_valid(payload) LIMIT 1').bind(uid,slot,characterId).first(),
  ]);
  const entry=ph.snCho?.get(owner.tk||owner.ten);
  const ids=new Set(dated.results.map(r=>r.id));let doiSoat=!!(legacy||quarantined||malformed||entry?._legacy||(!entry?._published&&!entry?._grants?.length&&Number(entry?.kn)>0));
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
