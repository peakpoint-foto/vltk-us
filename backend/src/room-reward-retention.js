import {roomRewardSchema} from './room-rewards.js';
import {ymdVN} from './gio.js';

export const ROOM_REWARD_RETENTION=Object.freeze({keepMs:7*86400000,maxPage:100});
const MAX_SAFE=Number.MAX_SAFE_INTEGER;
function eligible(r,p,c){
 const kind=`json_extract(${r}.payload,'$.kind')`,day=`json_extract(${r}.payload,'$.ngay')`;
 return `typeof(${r}.claimed)='integer' AND ${r}.claimed=1
  AND ${r}.user_id>0 AND ${r}.slot BETWEEN 0 AND 2 AND ${r}.character_id>0
  AND typeof(${r}.exp)='integer' AND ${r}.exp BETWEEN 1 AND ${MAX_SAFE}
  AND length(${p}.producer)=71 AND substr(${p}.producer,1,7)='combat:' AND substr(${p}.producer,8) NOT GLOB '*[^0-9a-f]*'
  AND typeof(${p}.sequence)='integer' AND ${p}.sequence BETWEEN 1 AND ${MAX_SAFE}
  AND typeof(${c}.sequence)='integer' AND ${c}.sequence BETWEEN ${p}.sequence AND ${MAX_SAFE}
  AND typeof(${p}.published_at)='integer' AND ${p}.published_at BETWEEN 0 AND ?
  AND CASE WHEN json_valid(${r}.payload) THEN
   CASE WHEN ${kind} IN ('qcKq','mcvKq') THEN 1
    WHEN ${kind}='snThuong' AND json_type(${r}.payload,'$.ngay')='integer'
     AND ${day} BETWEEN 19700101 AND 99991231 AND ${day}<?
     AND CAST(strftime('%Y%m%d',printf('%04d-%02d-%02d',${day}/10000,(${day}/100)%100,${day}%100),'+0 days') AS INTEGER)=${day}
    THEN 1 ELSE 0 END ELSE 0 END`;
}
const PAGE_SQL=`WITH page AS MATERIALIZED (
 SELECT receipt_id,producer,sequence,published_at FROM room_reward_positions INDEXED BY room_reward_positions_retention
 WHERE (published_at,receipt_id)>(?,?) AND published_at<=?
 ORDER BY published_at,receipt_id LIMIT ?
)
SELECT p.receipt_id,p.published_at,CASE WHEN ${eligible('r','p','c')} THEN 1 ELSE 0 END AS eligible
FROM page p LEFT JOIN room_rewards r ON r.id=p.receipt_id
LEFT JOIN room_reward_checkpoints c ON c.producer=p.producer
ORDER BY p.published_at,p.receipt_id`;

// One bounded index page, including retained rows. Persist the returned cursor
// only after this promise resolves; null wraps to the start of the next cycle.
export async function compactRoomRewardPage(db,options={}){
 if(!options||typeof options!=='object'||Array.isArray(options))throw Error('retention-options');
 const {cursor=null,now=Date.now(),limit=ROOM_REWARD_RETENTION.maxPage}=options;
 if(!Number.isInteger(limit)||limit<1||limit>ROOM_REWARD_RETENTION.maxPage)throw Error('retention-limit');
 if(!Number.isSafeInteger(now)||now<ROOM_REWARD_RETENTION.keepMs||!Number.isFinite(new Date(now).getTime()))throw Error('retention-time');
 const today=ymdVN(now);if(today<19700101||today>99991231)throw Error('retention-time');
 if(cursor!==null&&(!cursor||!Number.isSafeInteger(cursor.publishedAt)||cursor.publishedAt<0||typeof cursor.receiptId!=='string'||!cursor.receiptId||cursor.receiptId.length>128))throw Error('retention-cursor');
 const cutoff=now-ROOM_REWARD_RETENTION.keepMs;
 await roomRewardSchema(db);
 const page=await db.prepare(PAGE_SQL).bind(cursor?.publishedAt??-1,cursor?.receiptId??'',cutoff,limit,cutoff,today).all();
 if(!Array.isArray(page?.results)||page.results.length>limit)throw Error('retention-page');
 const rows=page.results;
 for(const row of rows)if(!Number.isSafeInteger(row.published_at)||row.published_at<0||row.published_at>cutoff||typeof row.receipt_id!=='string'||!row.receipt_id||row.receipt_id.length>128||![0,1].includes(row.eligible))throw Error('retention-page');
 const ids=rows.filter(row=>row.eligible===1).map(row=>row.receipt_id);
 let deleted=0;
 if(ids.length){
  // Recheck every predicate at the delete snapshot. FK CASCADE removes the
  // position in the same statement; checkpoints/quarantine are never deleted.
  // The ID array is one parameter: a full page stays below D1's 100 binds.
  const result=await db.prepare(`DELETE FROM room_rewards WHERE id IN (SELECT value FROM json_each(?)) AND EXISTS(
   SELECT 1 FROM room_reward_positions p JOIN room_reward_checkpoints c ON c.producer=p.producer
   WHERE p.receipt_id=room_rewards.id AND ${eligible('room_rewards','p','c')}
  ) RETURNING id`).bind(JSON.stringify(ids),cutoff,today).all();
  if(!Array.isArray(result?.results)||result.results.length>ids.length)throw Error('retention-delete');
  deleted=result.results.length;
 }
 const last=rows.at(-1),nextCursor=rows.length===limit?{publishedAt:last.published_at,receiptId:last.receipt_id}:null;
 return {scanned:rows.length,deleted,nextCursor};
}
