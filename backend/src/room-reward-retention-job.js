import {roomRewardSchema} from './room-rewards.js';
import {compactRoomRewardPage,ROOM_REWARD_RETENTION} from './room-reward-retention.js';

export const ROOM_REWARD_RETENTION_JOB=Object.freeze({name:'combat-v1',cron:'*/10 * * * *',maxPages:5,leaseMs:120000});
const initialized=new WeakMap();
const TABLE_SQL=`CREATE TABLE IF NOT EXISTS room_reward_retention_job(
 name TEXT NOT NULL PRIMARY KEY CHECK(name='combat-v1'),
 cursor_at INTEGER,cursor_id TEXT,
 version INTEGER NOT NULL DEFAULT 0 CHECK(version>=0),
 lease_token TEXT,lease_until INTEGER NOT NULL DEFAULT 0 CHECK(lease_until>=0),
 runs INTEGER NOT NULL DEFAULT 0,cycles INTEGER NOT NULL DEFAULT 0,failures INTEGER NOT NULL DEFAULT 0,
 last_started INTEGER,last_finished INTEGER,last_error TEXT,
 last_scanned INTEGER NOT NULL DEFAULT 0,last_deleted INTEGER NOT NULL DEFAULT 0,
 total_scanned INTEGER NOT NULL DEFAULT 0,total_deleted INTEGER NOT NULL DEFAULT 0,
 CHECK((cursor_at IS NULL AND cursor_id IS NULL) OR (cursor_at IS NOT NULL AND typeof(cursor_at)='integer' AND cursor_at>=0 AND cursor_id IS NOT NULL AND length(cursor_id) BETWEEN 1 AND 128))
)`;
async function schema(db){
 let ready=initialized.get(db);
 if(!ready){ready=(async()=>{await roomRewardSchema(db);await db.prepare(TABLE_SQL).run();})().catch(error=>{initialized.delete(db);throw error;});initialized.set(db,ready);}
 await ready;
}
function time(){const now=Date.now();if(!Number.isSafeInteger(now)||now<ROOM_REWARD_RETENTION.keepMs||!Number.isSafeInteger(now+ROOM_REWARD_RETENTION_JOB.leaseMs))throw Error('retention-job-clock');return now;}
const summary=status=>({status,pages:0,scanned:0,deleted:0,cycleCompleted:false});
class LeaseLost extends Error{constructor(){super('retention-job-lease-lost');}}
function versionOf(row){if(!Number.isSafeInteger(row?.version)||row.version<1)throw Error('retention-job-state');return row.version;}
function cursorOf(row){
 if(row.cursor_at===null&&row.cursor_id===null)return null;
 if(!Number.isSafeInteger(row.cursor_at)||row.cursor_at<0||typeof row.cursor_id!=='string'||!row.cursor_id||row.cursor_id.length>128)throw Error('retention-job-cursor');
 return {publishedAt:row.cursor_at,receiptId:row.cursor_id};
}
async function finish(db,token,code){
 // Token-only release also covers a cursor commit whose acknowledgement was
 // lost. Never reset cursor/counters, and never release a replacement owner.
 const result=await db.prepare('UPDATE room_reward_retention_job SET lease_token=NULL,lease_until=0,last_finished=?,last_error=?,failures=failures+? WHERE name=? AND lease_token=?')
  .bind(time(),code,code?1:0,ROOM_REWARD_RETENTION_JOB.name,token).run();
 if(!Number.isInteger(result?.meta?.changes)||result.meta.changes<0||result.meta.changes>1)throw Error('retention-job-finalize-result');
 return result.meta.changes===1;
}

export async function runRoomRewardRetention(env){
 if(env?.ROOM_REWARD_RETENTION_ENABLED!=='1')return summary('disabled');
 const db=env.DB;await schema(db);const token=crypto.randomUUID(),result=summary('completed');let attempted=false;
 try{
  const now=time();attempted=true;
  const lease=await db.prepare('INSERT INTO room_reward_retention_job(name,version,lease_token,lease_until,runs,last_started) VALUES(?,1,?,?,1,?) ON CONFLICT(name) DO UPDATE SET version=version+1,lease_token=excluded.lease_token,lease_until=excluded.lease_until,runs=runs+1,last_started=excluded.last_started,last_finished=NULL,last_error=NULL,last_scanned=0,last_deleted=0 WHERE room_reward_retention_job.lease_token IS NULL OR room_reward_retention_job.lease_until<=? RETURNING cursor_at,cursor_id,version')
   .bind(ROOM_REWARD_RETENTION_JOB.name,token,now+ROOM_REWARD_RETENTION_JOB.leaseMs,now,now).first();
  if(!lease)return summary('busy');
  let version=versionOf(lease),cursor=cursorOf(lease);
  for(let page=0;page<ROOM_REWARD_RETENTION_JOB.maxPages;page++){
   const next=await compactRoomRewardPage(db,{cursor,now:time()});const at=time();
   const committed=await db.prepare('UPDATE room_reward_retention_job SET cursor_at=?,cursor_id=?,version=version+1,lease_until=MAX(lease_until,?),last_scanned=last_scanned+?,last_deleted=last_deleted+?,total_scanned=total_scanned+?,total_deleted=total_deleted+?,cycles=cycles+? WHERE name=? AND lease_token=? AND version=? AND lease_until>? RETURNING version')
    .bind(next.nextCursor?.publishedAt??null,next.nextCursor?.receiptId??null,at+ROOM_REWARD_RETENTION_JOB.leaseMs,next.scanned,next.deleted,next.scanned,next.deleted,next.nextCursor===null?1:0,ROOM_REWARD_RETENTION_JOB.name,token,version,at).first();
   if(!committed)throw new LeaseLost();
   version=versionOf(committed);cursor=next.nextCursor;result.pages++;result.scanned+=next.scanned;result.deleted+=next.deleted;
   if(cursor===null){result.cycleCompleted=true;break;}
  }
  if(!await finish(db,token,null))result.status='lease-lost';
  return result;
 }catch(error){
  if(attempted){try{await finish(db,token,error instanceof LeaseLost?'retention-lease-lost':'retention-run-failed');}catch(finalizeError){throw new AggregateError([error,finalizeError],'retention-run-and-finalize-failed');}}
  if(error instanceof LeaseLost){result.status='lease-lost';return result;}
  throw error;
 }
}
