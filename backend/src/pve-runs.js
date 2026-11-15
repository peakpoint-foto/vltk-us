import {realmPolicy,periodKeyVN} from './realm-policy.js';
import {createVaState,applyVaPacket,vaSnapshot,PveError} from './pve-va-state.js';
import DATA from './vuot-ai.json';
import {activityWrite} from './activity-schema.js';
import {chayNT,chanNT,XungDot,SO_LAN_THU} from './nguyentu.js';
import {serverTransfer} from './server-transfer.js';
import {tinhChiso} from './chiso.js';
import {realmExpAward} from './reward-policy.js';
import {congExp} from './thuong.js';
import {advanceVaMotion,VA_MOTION} from './pve-va-motion.js';
import {applyVaCast,canonicalVaCast,publicVaCast,vaCastMode} from './va-cast.js';
import {resolveVaCombat} from './va-combat-resolver.js';

const check=(condition,code)=>{if(!condition)throw new PveError(code);};
const validId=value=>typeof value==='string'&&/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(value);
const band=cap=>DATA.cap.find(b=>b.cap===cap);
const ENTRY_COST=5000,DAILY_LIMIT=4;
const alive=hero=>!hero.srv?.chet&&!(hero.srv?.mau&&Number(hero.srv.mau.hp)<=0);
function context(c,intent){
  const policy=realmPolicy(c.env),uid=c.nd?.id,db=c.env.DB.raw??c.env.DB,now=c.now?c.now():Date.now();
  check(Number.isSafeInteger(uid)&&uid>0&&intent&&Number.isInteger(intent.slot)&&intent.slot>=0&&intent.slot<3
    &&Number.isSafeInteger(intent.characterId)&&intent.characterId>0,'pve-input');
  return {policy,uid,db,now,day:periodKeyVN(now).day};
}
async function character(db,uid,intent){
  const row=await db.prepare('SELECT id,data,ver FROM characters WHERE user_id=? AND slot=?').bind(uid,intent.slot).first();
  check(row?.id===intent.characterId,'pve-character');return row;
}
function projection(hero,state){
  hero.va={...(hero.va||{}),toiDa:DAILY_LIMIT,lo:50,gio:state.lastAt,
    dang:{run:state.runId,phong:state.runId,cap:state.cap,bai:band(state.cap).bai,dot:state.wave,tong:state.total,
      bd:state.startAt,han:DATA.han,dem:state.targets.filter(t=>t.hp<=0).length,giet:[],ket:state.phase==='finished'?1:0}};
}
function view(header,hero,now,replayed=false,baseExp=0,awardedExp=0){
  const state=typeof header.data==='string'?JSON.parse(header.data):header.data;
  const daily=hero.va?.ngay===periodKeyVN(now).day&&Number.isSafeInteger(hero.va.luot)?{day:hero.va.ngay,used:hero.va.luot,limit:DAILY_LIMIT}:null;
  return {runId:header.run_id,slot:header.slot,characterId:header.character_id,status:header.status,nv:hero,
    p:{...vaSnapshot(state,now),...(daily?{daily}:{})},replayed,baseExp,awardedExp,...(header.result?{result:typeof header.result==='string'?JSON.parse(header.result):header.result}:{})};
}
async function hash(value){
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(value)));
  return Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('');
}
async function ownedRun(ctx,intent){
  check(validId(intent.runId),'pve-input');
  const row=await character(ctx.db,ctx.uid,intent);
  const run=await ctx.db.prepare('SELECT * FROM pve_runs WHERE realm_id=? AND run_id=? AND user_id=?')
    .bind(ctx.policy.realmId,intent.runId,ctx.uid).first();
  check(run&&run.character_id===row.id&&run.slot===intent.slot&&run.activity==='va','pve-character');
  check(run.policy_version===ctx.policy.version,'pve-policy');
  return {row,run,hero:JSON.parse(row.data),state:JSON.parse(run.data)};
}

export async function startVaRun(c,intent){
  const ctx=context(c,intent),{policy,db,uid,now,day}=ctx;
  check(validId(intent.requestId)&&[1,2].includes(intent.cap),'pve-input');
  const intentHash=await hash([policy.realmId,uid,intent.slot,intent.characterId,intent.cap,ENTRY_COST,policy.version]);
  const previous=()=>db.prepare('SELECT * FROM pve_runs WHERE realm_id=? AND user_id=? AND request_id=?').bind(policy.realmId,uid,intent.requestId).first();
  const replay=async run=>{
    check(run.intent_hash===intentHash,'pve-receipt-conflict');
    const row=await character(db,uid,intent),hero=JSON.parse(row.data);
    return view(run,hero,now,true);
  };
  for(let attempt=0;attempt<SO_LAN_THU;attempt++){
    const row=await character(db,uid,intent),prior=await previous();if(prior)return replay(prior);
    try{
      const active=await db.prepare("SELECT * FROM pve_runs WHERE realm_id=? AND user_id=? AND status='active'").bind(policy.realmId,uid).first();
      const owner=active?await db.prepare('SELECT id FROM characters WHERE user_id=? AND slot=?').bind(uid,active.slot).first():null;
      const orphan=active&&owner?.id!==active.character_id?active:null;
      check(!active||!!orphan,'pve-active');
      const hero=JSON.parse(row.data);
      check(alive(hero),'pve-dead');
      if(hero.va?.dang){
        const reference=await db.prepare('SELECT character_id,status FROM pve_runs WHERE realm_id=? AND run_id=? AND user_id=?').bind(policy.realmId,hero.va.dang.run||'',uid).first();
        check(reference&&(reference.character_id!==row.id||reference.status==='settled'),'pve-active');
      }
      check(Number(hero.srv?.vt?.z??hero.viTri?.z)===DATA.ve.z,'pve-location');
      const quota=await db.prepare("SELECT used FROM pve_daily WHERE realm_id=? AND user_id=? AND activity='va' AND day=?").bind(policy.realmId,uid,day).first();
      check((quota?.used||0)<DAILY_LIMIT,'pve-daily-cap');
      check(Number.isSafeInteger(hero.gold)&&hero.gold>=ENTRY_COST,'pve-gold');
      const runId=crypto.randomUUID(),state=createVaState(intent.cap,{uid,slot:intent.slot,characterId:row.id,
        name:hero.name,sex:hero.sex,series:hero.series,lvl:hero.lvl},now,runId);
      if(vaCastMode(c.env)===3)state.combat={version:3,seq:0,readyAt:0,skillReady:{},proofs:[]};
      hero.gold-=ENTRY_COST;projection(hero,state);
      hero.va.ngay=day;hero.va.luot=(quota?.used||0)+1;
      const di=serverTransfer(hero,band(intent.cap).bai,DATA.vao[0],DATA.vao[1],now);
      const receiptId=`pve-entry:${uid}:${intent.requestId}`,header={run_id:runId,slot:intent.slot,character_id:row.id,status:'active',data:state};
      await chayNT(db,[
        ...(orphan?[
          db.prepare("UPDATE pve_runs SET status='settled',result=?,settled_at=?,ver=ver+1 WHERE realm_id=? AND run_id=? AND ver=? AND status='active' AND NOT EXISTS(SELECT 1 FROM characters WHERE user_id=? AND slot=? AND id=?)")
            .bind(JSON.stringify({runId:orphan.run_id,completed:false,reason:'character-replaced'}),now,policy.realmId,orphan.run_id,orphan.ver,uid,orphan.slot,orphan.character_id),chanNT(db),
        ]:[]),
        db.prepare("INSERT OR IGNORE INTO pve_daily(realm_id,user_id,activity,day) VALUES(?,?,'va',?)").bind(policy.realmId,uid,day),
        db.prepare("UPDATE pve_daily SET used=used+1 WHERE realm_id=? AND user_id=? AND activity='va' AND day=? AND used<?").bind(policy.realmId,uid,day,DAILY_LIMIT),chanNT(db),
        ...activityWrite(db,uid,intent.slot,hero,row),
        db.prepare("INSERT INTO pve_runs(realm_id,run_id,user_id,slot,character_id,activity,request_id,intent_hash,policy_version,cap,day,status,data,created_at) VALUES(?,?,?,?,?,'va',?,?,?,?,?,'active',?,?)")
          .bind(policy.realmId,runId,uid,intent.slot,row.id,intent.requestId,intentHash,policy.version,intent.cap,day,JSON.stringify(state),now),
        db.prepare('INSERT INTO economy_receipts(realm_id,receipt_id,user_id,character_id,period,policy_version,intent_hash,result,created_at) VALUES(?,?,?,?,?,?,?,?,?)')
          .bind(policy.realmId,receiptId,uid,row.id,day,policy.version,intentHash,JSON.stringify({runId,kind:'pve-admission',gold:hero.gold,cost:ENTRY_COST}),now),
        db.prepare('INSERT INTO economy_ledger(realm_id,receipt_id,leg,user_id,character_id,currency,delta,balance_after,reason,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)')
          .bind(policy.realmId,receiptId,0,uid,row.id,'gold',-ENTRY_COST,hero.gold,'pve-admission',now),
      ]);
      return {...view(header,hero,now),di};
    }catch(error){
      const committed=await previous();if(committed)return replay(committed);
      // A competing entry may win the partial unique index after our read.
      // Retry that conflict, but preserve storage errors even if an orphaned
      // active row was correctly restored by transaction rollback.
      if(!(error instanceof XungDot)&&!String(error.message).includes('UNIQUE constraint failed: pve_runs'))throw error;
    }
  }
  throw new XungDot();
}

export async function readVaRun(c,intent){
  const ctx=context(c,intent),{run,hero}=await ownedRun(ctx,intent);
  const quota=await ctx.db.prepare("SELECT used FROM pve_daily WHERE realm_id=? AND user_id=? AND activity='va' AND day=?").bind(ctx.policy.realmId,ctx.uid,ctx.day).first();
  hero.va={...(hero.va||{}),ngay:ctx.day,luot:quota?.used||0,toiDa:DAILY_LIMIT};
  return view(run,hero,ctx.now,true);
}

// Persist a cast admission/reservation only. H3 resolves it into hits/costs;
// neither a client report nor replay can itself create damage or an award.
export async function castVaRun(c,intent){
  const ctx=context(c,intent),{db,uid,policy,now}=ctx;
  for(let attempt=0;attempt<SO_LAN_THU;attempt++){
    const {row,run,hero,state}=await ownedRun(ctx,intent);
    const intentHash=await hash([policy.realmId,uid,row.id,intent.slot,state.runId,canonicalVaCast(state,intent.packet)]);
    const result=applyVaCast(state,intent.packet,hero,now,intentHash);
    if(result.replayed)return {...view(run,hero,now,true),castProof:publicVaCast(result.proof)};
    check(run.status==='active'&&hero.va?.dang?.run===run.run_id,'pve-character');
    try{
      await chayNT(db,[db.prepare("UPDATE pve_runs SET data=?,ver=ver+1 WHERE realm_id=? AND run_id=? AND ver=? AND status='active'")
        .bind(JSON.stringify(result.state),policy.realmId,run.run_id,run.ver),chanNT(db),...activityWrite(db,uid,intent.slot,hero,row)]);
      return {...view({...run,data:result.state},hero,now),castProof:publicVaCast(result.proof)};
    }catch(error){if(!(error instanceof XungDot))throw error;}
  }
  throw new XungDot();
}

// Validated transport advances motion and, on persisted v3 runs, resolves casts.
// Coordinates, resources, targets, outcomes and awards are all server-owned.
export async function tickVaRun(c,intent){
  const ctx=context(c,intent),{db,uid,policy,now}=ctx;
  for(let attempt=0;attempt<SO_LAN_THU;attempt++){
    let {row,run,hero,state}=await ownedRun(ctx,intent);
    if(run.status==='settled')return view(run,hero,now,true);
    check(hero.va?.dang?.run===run.run_id,'pve-character');
    const position=hero.srv?.vt??hero.viTri,zone=band(run.cap).bai;
    check(position?.z===zone&&Number.isFinite(position.x)&&Number.isFinite(position.y),'pve-location');
    let next,baseExp=0,awarded=0;
    if(state.combat?.version===3){
      if(state.phase!=='running'||now<state.waveReadyAt||now<state.deadline&&now-(state.motionAt??state.waveReadyAt)<VA_MOTION.maxStepMs)return view(run,hero,now,true);
      const resolved=resolveVaCombat(state,hero,now,{random:c.random});if(resolved.state===state)return view(run,hero,now,true);
      next=resolved.state;hero=resolved.hero;baseExp=resolved.baseExp;awarded=realmExpAward(c.env,baseExp,'pve-va');
      if(awarded)congExp(hero,awarded);projection(hero,next);
    }
    else if(state.phase==='running'&&now>=state.deadline)next={...state,phase:'expired',finishedAt:state.deadline};
    else{
      if(state.phase!=='running'||now<state.waveReadyAt||now-(state.motionAt??state.waveReadyAt)<VA_MOTION.maxStepMs)return view(run,hero,now,true);
      next=advanceVaMotion(state,{z:zone,x:position.x,y:position.y,alive:alive(hero)},now);
    }
    next.motionVersion=1;next.lastAt=Math.max(now,state.lastAt);
    const awards=baseExp>0?[db.prepare('INSERT INTO pve_awards(realm_id,run_id,sequence,wave,character_id,source,base_exp,awarded_exp,policy_version,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)')
      .bind(policy.realmId,run.run_id,next.combat.awardSeq,state.wave,row.id,'pve-va-cast',baseExp,awarded,policy.version,now)]:[];
    try{
      await chayNT(db,[
        db.prepare("UPDATE pve_runs SET data=?,ver=ver+1 WHERE realm_id=? AND run_id=? AND ver=? AND status='active'").bind(JSON.stringify(next),policy.realmId,run.run_id,run.ver),chanNT(db),
        ...activityWrite(db,uid,intent.slot,hero,row),...awards,
      ]);
      return view({...run,data:next},hero,now,false,baseExp,awarded);
    }catch(error){if(!(error instanceof XungDot))throw error;}
  }
  throw new XungDot();
}

export async function resumeVaRun(c,intent){
  const ctx=context(c,intent),{db,uid,policy,now}=ctx;
  for(let attempt=0;attempt<SO_LAN_THU;attempt++){
    const {row,run,hero}=await ownedRun(ctx,intent);
    check(run.status==='active'&&hero.va?.dang?.run===run.run_id,'pve-character');
    const zone=band(run.cap).bai,position=hero.srv?.vt??hero.viTri;
    const at=Number(position?.z)===zone?[position.x,position.y]:DATA.vao;
    const di=serverTransfer(hero,zone,at[0],at[1],now);
    try{
      await chayNT(db,[
        db.prepare("UPDATE pve_runs SET ver=ver+1 WHERE realm_id=? AND run_id=? AND ver=? AND status='active'").bind(policy.realmId,run.run_id,run.ver),chanNT(db),
        ...activityWrite(db,uid,intent.slot,hero,row),
      ]);
      return {...view(run,hero,now),di};
    }catch(error){if(!(error instanceof XungDot))throw error;}
  }
  throw new XungDot();
}

export async function attackVaRun(c,intent){
  const ctx=context(c,intent),{db,uid,policy,now}=ctx;
  for(let attempt=0;attempt<SO_LAN_THU;attempt++){
    const {row,run,hero,state}=await ownedRun(ctx,intent);
    check(state.combat?.version!==3,'pve-cast-required');
    if(run.status==='settled')return view(run,hero,now,true);
    check(hero.va?.dang?.run===run.run_id,'pve-character');
    check(Number(hero.srv?.vt?.z??hero.viTri?.z)===band(run.cap).bai,'pve-location');
    const packet=intent.packet;
    // Receipt recovery is not a new hit: death cannot erase a previously
    // committed acknowledgement or force a client to reuse its next sequence.
    if(packet?.v===2&&packet.epoch===state.runId&&packet.stream===state.runId&&Number.isSafeInteger(packet.s)&&packet.s>0&&packet.s<=state.seq)return view(run,hero,now,true);
    check(alive(hero),'pve-dead');
    const result=applyVaPacket(state,intent.packet,{...tinhChiso(hero),skills:hero.skills||{}},now);
    const serialized=JSON.stringify(result.state);
    if(serialized===run.data)return view(run,hero,now,true);
    const awarded=realmExpAward(c.env,result.baseExp,'pve-va');congExp(hero,awarded);projection(hero,result.state);
    const awards=result.baseExp>0?[db.prepare('INSERT INTO pve_awards(realm_id,run_id,sequence,wave,character_id,source,base_exp,awarded_exp,policy_version,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)')
      .bind(policy.realmId,run.run_id,intent.packet.s,state.wave,row.id,'pve-va',result.baseExp,awarded,policy.version,now)]:[];
    try{
      await chayNT(db,[
        db.prepare("UPDATE pve_runs SET data=?,ver=ver+1 WHERE realm_id=? AND run_id=? AND ver=? AND status='active'").bind(serialized,policy.realmId,run.run_id,run.ver),chanNT(db),
        ...activityWrite(db,uid,intent.slot,hero,row),...awards,
      ]);
      return view({...run,data:result.state},hero,now,false,result.baseExp,awarded);
    }catch(error){if(!(error instanceof XungDot))throw error;}
  }
  throw new XungDot();
}

export async function leaveVaRun(c,intent){
  const ctx=context(c,intent),{db,uid,policy,now}=ctx;
  for(let attempt=0;attempt<SO_LAN_THU;attempt++){
    const {row,run,hero,state}=await ownedRun(ctx,intent);
    if(run.status==='settled')return view(run,hero,now,true);
    check(hero.va?.dang?.run===run.run_id,'pve-character');
    if(state.phase==='running')state.phase=now>=state.deadline?'expired':'abandoned';
    const completed=state.phase==='finished',awardedExp=realmExpAward(c.env,state.baseExpEarned,'pve-va');
    const result={runId:run.run_id,completed,kills:state.kills,baseExp:state.baseExpEarned,awardedExp,endedAt:now};
    hero.va={...hero.va,dang:null,gio:now};
    const di=serverTransfer(hero,DATA.ve.z,DATA.ve.at[0],DATA.ve.at[1],now);
    try{
      await chayNT(db,[
        db.prepare("UPDATE pve_runs SET status='settled',data=?,result=?,settled_at=?,ver=ver+1 WHERE realm_id=? AND run_id=? AND ver=? AND status='active'")
          .bind(JSON.stringify(state),JSON.stringify(result),now,policy.realmId,run.run_id,run.ver),chanNT(db),
        ...activityWrite(db,uid,intent.slot,hero,row),
        db.prepare("INSERT INTO vuot_ai(user_id,slot,cap,bai,ket,kn,ngay,luc) VALUES(?,?,?,?,?,?,?,datetime('now'))")
          .bind(uid,intent.slot,run.cap,band(run.cap).bai,completed?1:0,awardedExp,run.day),
      ]);
      return {...view({...run,status:'settled',data:state,result},hero,now),di};
    }catch(error){if(!(error instanceof XungDot))throw error;}
  }
  throw new XungDot();
}
