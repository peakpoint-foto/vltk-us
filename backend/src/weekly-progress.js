import {realmPolicy,periodKeyVN} from './realm-policy.js';
import {EconomyError} from './economy.js';
import {activityWrite} from './activity-schema.js';
import {chayNT,chanNT,XungDot,SO_LAN_THU} from './nguyentu.js';
import VA from '../../assets/data/vuot-ai.json';

export const WEEKLY=Object.freeze({total:12,perSource:8,perRun:2,killsPerRun:100,meatPerRun:5});
const SOURCES=['verified-kill-objective','verified-npc-objective','verified-pve-run'];
const check=(condition,code)=>{if(!condition)throw new EconomyError(code);};
const database=env=>env.DB.raw??env.DB;
const validId=value=>typeof value==='string'&&/^[A-Za-z0-9][A-Za-z0-9._-]{0,59}$/.test(value);
// requestId tất định cho nguồn không có lượt riêng: "lần thứ n của nguồn trong tuần". Cùng ý định → cùng id → receipt chống trùng;
// id lệch trạng thái hiện tại bị từ chối trước mọi ghi (xem awardWeeklyProgress, intent.strictRunId).
const REQUEST_TAG=Object.freeze({'verified-kill-objective':'k','verified-npc-objective':'d'});
export const weeklyRequestId=(week,source,marks)=>'w1-'+week+'-'+REQUEST_TAG[source]+'-'+(marks/2);

function validPveProof(run,uid,slot,characterId,week,now,policyVersion){
  if(!run||run.status!=='settled'||run.activity!=='va'||run.user_id!==uid||run.slot!==slot||run.character_id!==characterId||run.policy_version!==policyVersion)return false;
  const state=JSON.parse(run.data),result=JSON.parse(run.result||'null'),band=VA.cap.find(b=>b.cap===run.cap);
  const kills=band?.dot.reduce((n,w)=>n+w.ds.reduce((sum,g)=>sum+g.n,0),0);
  return !!band&&state.runId===run.run_id&&state.phase==='finished'&&state.wave===band.dot.length&&state.total===band.dot.length
    &&state.kills===kills&&result?.completed===true&&result.kills===kills&&Number.isSafeInteger(state.seq)&&state.seq>0
    &&state.actor?.uid===uid&&state.actor.slot===slot&&state.actor.characterId===characterId
    &&Number.isSafeInteger(state.finishedAt)&&state.finishedAt>=0&&state.finishedAt<=now&&periodKeyVN(state.finishedAt).week===week;
}

// Only settled solo VA runs are eligible. VD needs its own locked roster and
// contribution proof before joining this source. Completion week owns the mark.
export async function weeklyPveRuns(env,uid,now=Date.now()){
  const policy=realmPolicy(env),week=periodKeyVN(now).week,db=database(env);
  const start=Date.parse(week+'T00:00:00+07:00');
  const rows=await db.prepare(`SELECT p.* FROM pve_runs p
    JOIN characters c ON c.user_id=p.user_id AND c.slot=p.slot AND c.id=p.character_id
    WHERE p.realm_id=? AND p.user_id=? AND p.activity='va' AND p.status='settled'
    AND json_extract(p.data,'$.finishedAt')>=? AND json_extract(p.data,'$.finishedAt')<?
    AND NOT EXISTS(SELECT 1 FROM weekly_receipts r WHERE r.realm_id=p.realm_id AND r.user_id=p.user_id AND r.run_id='pve-'||p.run_id)
    ORDER BY p.settled_at,p.run_id`).bind(policy.realmId,uid,start,start+7*86400000).all();
  return rows.results.filter(run=>validId(run.run_id)&&validPveProof(run,uid,run.slot,run.character_id,week,now,policy.version))
    .map(run=>({runId:run.run_id,slot:run.slot,characterId:run.character_id,completedAt:JSON.parse(run.data).finishedAt}));
}

export async function weeklyStatus(env,uid,now=Date.now()) {
  const realm=realmPolicy(env).realmId,week=periodKeyVN(now).week,db=database(env);
  const rows=(await db.prepare(`SELECT
    coalesce((SELECT marks FROM weekly_totals WHERE realm_id=? AND user_id=? AND week=?),0) AS total,
    coalesce((SELECT marks FROM weekly_sources WHERE realm_id=? AND user_id=? AND week=? AND source='verified-kill-objective'),0) AS killMarks,
    coalesce((SELECT marks FROM weekly_sources WHERE realm_id=? AND user_id=? AND week=? AND source='verified-npc-objective'),0) AS npcMarks,
    coalesce((SELECT marks FROM weekly_sources WHERE realm_id=? AND user_id=? AND week=? AND source='verified-pve-run'),0) AS pveMarks,
    coalesce((SELECT earned-spent FROM weekly_kills WHERE realm_id=? AND user_id=? AND week=?),0) AS availableKills`)
    .bind(...Array.from({length:5},()=>[realm,uid,week]).flat()).first());
  return {realm,week,...rows,complete:rows.total===WEEKLY.total,limits:WEEKLY,
    next:{claimKills:weeklyRequestId(week,SOURCES[0],rows.killMarks),deliver:weeklyRequestId(week,SOURCES[1],rows.npcMarks)}};
}

export async function awardWeeklyProgress(c,intent) {
  const policy=realmPolicy(c.env),realm=policy.realmId,uid=c.nd?.id;
  check(Number.isSafeInteger(uid)&&uid>0&&SOURCES.includes(intent?.source)
    &&Number.isInteger(intent.slot)&&intent.slot>=0&&intent.slot<3
    &&Number.isSafeInteger(intent.characterId)&&intent.characterId>0
    &&typeof intent.runId==='string'&&/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(intent.runId),'weekly-input');
  const isPve=intent.source===SOURCES[2];
  if(isPve)check(validId(intent.pveRunId)&&intent.runId==='pve-'+intent.pveRunId,'weekly-pve-id');
  const db=database(c.env),now=c.now?c.now():Date.now(),week=periodKeyVN(now).week;
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([
    realm,uid,intent.slot,intent.characterId,intent.source,policy.version,
  ])));
  const hash=Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('');
  const readReceipt=()=>db.prepare('SELECT intent_hash,result FROM weekly_receipts WHERE realm_id=? AND user_id=? AND run_id=?').bind(realm,uid,intent.runId).first();
  const replay=receipt=>{check(receipt.intent_hash===hash,'weekly-receipt-conflict');return {...JSON.parse(receipt.result),replayed:true};};
  for(let attempt=0;attempt<SO_LAN_THU;attempt++) {
    const row=await db.prepare('SELECT id,data,ver FROM characters WHERE user_id=? AND slot=?').bind(uid,intent.slot).first();
    check(row?.id===intent.characterId,'weekly-character');
    const previous=await readReceipt();if(previous)return replay(previous);
    try {
      const status=await weeklyStatus(c.env,uid,now),sourceTotal=intent.source===SOURCES[0]?status.killMarks:isPve?status.pveMarks:status.npcMarks;
      if(intent.strictRunId&&!isPve)check(intent.runId===weeklyRequestId(week,intent.source,sourceTotal),'weekly-request-id');
      check(sourceTotal<WEEKLY.perSource,'weekly-source-cap');check(status.total<WEEKLY.total,'weekly-total-cap');
      const hero=JSON.parse(row.data),proof=[];
      if(intent.source===SOURCES[0]) {
        check(status.availableKills>=WEEKLY.killsPerRun,'weekly-kills');
        proof.push(db.prepare('UPDATE weekly_kills SET spent=spent+? WHERE realm_id=? AND user_id=? AND week=? AND earned-spent>=?')
          .bind(WEEKLY.killsPerRun,realm,uid,week,WEEKLY.killsPerRun),chanNT(db));
      } else if(isPve){
        const run=await db.prepare('SELECT * FROM pve_runs WHERE realm_id=? AND user_id=? AND run_id=?').bind(realm,uid,intent.pveRunId).first();
        check(validPveProof(run,uid,intent.slot,row.id,week,now,policy.version),'weekly-pve-proof');
        // Bind proof to the same batch as marks and receipt, including its version.
        proof.push(db.prepare("UPDATE pve_runs SET ver=ver+1 WHERE realm_id=? AND user_id=? AND run_id=? AND ver=? AND status='settled'")
          .bind(realm,uid,run.run_id,run.ver),chanNT(db));
      } else {
        check(Number(hero.srv?.vt?.z??hero.viTri?.z)===53,'weekly-location');
        check(Number.isSafeInteger(hero.taskPc?.[1065])&&hero.taskPc[1065]>=WEEKLY.meatPerRun,'weekly-items');
        hero.taskPc[1065]-=WEEKLY.meatPerRun;
      }
      const result={week,total:status.total+2,sourceTotal:sourceTotal+2,source:intent.source,runId:intent.runId,complete:status.total+2===12,replayed:false};
      await chayNT(db,[
        db.prepare('INSERT OR IGNORE INTO weekly_totals(realm_id,user_id,week) VALUES(?,?,?)').bind(realm,uid,week),
        db.prepare('INSERT OR IGNORE INTO weekly_sources(realm_id,user_id,week,source) VALUES(?,?,?,?)').bind(realm,uid,week,intent.source),
        db.prepare('UPDATE weekly_totals SET marks=marks+2 WHERE realm_id=? AND user_id=? AND week=? AND marks=? AND marks<=10').bind(realm,uid,week,status.total),chanNT(db),
        db.prepare('UPDATE weekly_sources SET marks=marks+2 WHERE realm_id=? AND user_id=? AND week=? AND source=? AND marks=? AND marks<=6').bind(realm,uid,week,intent.source,sourceTotal),chanNT(db),
        ...proof,...activityWrite(db,uid,intent.slot,hero,row),
        db.prepare('INSERT INTO weekly_receipts(realm_id,user_id,run_id,character_id,week,intent_hash,result,created_at) VALUES(?,?,?,?,?,?,?,?)')
          .bind(realm,uid,intent.runId,row.id,week,hash,JSON.stringify(result),now),
      ]);
      c.env.DB._ver?.set(uid+':'+intent.slot,row.ver+1);return result;
    } catch(error) {
      const committed=await readReceipt();if(committed)return replay(committed);
      if(!(error instanceof XungDot))throw error;
    }
  }
  throw new XungDot();
}
