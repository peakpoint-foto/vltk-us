import DATA from '../../assets/data/vuot-ai.json';
import {mauQuai,quaiDaBiet} from './mobhp.js';
import {GH} from './gioihan.js';

export class PveError extends Error {
  constructor(code){super(code);this.name='PveError';this.code=code;}
}
const check=(condition,code)=>{if(!condition)throw new PveError(code);};
const band=cap=>DATA.cap.find(b=>b.cap===cap);
function clock(now){check(Number.isSafeInteger(now)&&now>=0&&now<=Number.MAX_SAFE_INTEGER-2000000,'pve-clock');return now;}
function roll(random,lo,hi){const n=random();check(Number.isFinite(n)&&n>=0&&n<1,'pve-random');return lo+Math.floor(n*(hi-lo+1));}

function spawn(state,random){
  const b=band(state.cap),wave=b.dot[state.wave-1],actor=state.actor,targets=[];
  let named=b.dot.slice(0,state.wave-1).reduce((n,w)=>n+w.ds.filter(g=>g.tenNguoi).length,0);
  const fallback=i=>DATA.tenDu[i%DATA.tenDu.length];
  for(const g of wave.ds){
    for(let i=0;i<g.n;i++){
      const range=g.tieuBoss?.[actor.sex==='f'?1:0];
      const tpl=g.tpl||roll(random,range[0],range[1]);
      const series=g.he==='nguoi'?(named?roll(random,0,4):actor.series):g.he>=0?g.he:roll(random,0,4);
      const at=g.cho==='xep'?DATA.xep[g.n]?.[i]:[g.cho[0]+(i%3-1)*30,g.cho[1]+Math.floor(i/3)*15];
      check(quaiDaBiet(tpl)&&Array.isArray(at)&&at.every(Number.isFinite),'pve-template');
      const hp=mauQuai(String(tpl),series,g.lv);
      check(Number.isSafeInteger(hp)&&hp>0,'pve-health');
      targets.push({uid:state.wave*1000+targets.length+1,tpl,lvl:g.lv,series,
        name:g.ten||(g.tenNguoi?(named?fallback(named-1):actor.name):g.tenMoiNguoi?(i?fallback(i-1):actor.name):''),
        x:at[0],y:at[1],boss:g.boss?1:0,hp,maxHp:hp,
        credit:{at:state.waveReadyAt,tokens:GH.qc.donMucBung}});
    }
    if(g.tenNguoi)named++;
  }
  state.targets=targets;
}

// Only server callers create states and supply actor/stats. Packets contain
// intents, never an authoritative target list, damage amount, crit or reward.
export function createVaState(cap,actor,now,runId,random=Math.random){
  const b=band(cap);check(!!b,'pve-cap');clock(now);
  check(actor&&Number.isSafeInteger(actor.uid)&&actor.uid>0&&Number.isSafeInteger(actor.characterId)&&actor.characterId>0
    &&Number.isInteger(actor.slot)&&actor.slot>=0&&actor.slot<3&&Number.isInteger(actor.series)&&actor.series>=0&&actor.series<=4
    &&['m','f'].includes(actor.sex)&&Number.isInteger(actor.lvl)&&actor.lvl>=b.lo&&actor.lvl<=b.hi
    &&typeof actor.name==='string'&&actor.name.length>0&&actor.name.length<=64,'pve-actor');
  check(typeof runId==='string'&&/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(runId),'pve-run');
  const startAt=now+15000;
  const state={version:1,motionVersion:1,runId,cap,actor:{uid:actor.uid,slot:actor.slot,characterId:actor.characterId,name:actor.name,series:actor.series,sex:actor.sex,lvl:actor.lvl},
    startAt,deadline:startAt+DATA.han*1000,lastAt:now,waveReadyAt:startAt,wave:1,total:b.dot.length,
    phase:'running',seq:0,kills:0,baseExpEarned:0,budget:{at:startAt,tokens:GH.qc.donTongBung}};
  spawn(state,random);return state;
}

function take(credit,now,rate,burst){
  const at=Math.max(credit.at,now);
  credit.tokens=Math.min(burst,credit.tokens+(at-credit.at)*rate/1000);credit.at=at;
  if(credit.tokens<1)return false;
  credit.tokens-=1;return true;
}
function hitDamage(stats,skill){
  check(Array.isArray(stats?.dmg)&&stats.dmg.length===2&&stats.dmg.every(n=>Number.isFinite(n)&&n>=0&&n<=Number.MAX_SAFE_INTEGER),'pve-stats');
  const amount=Math.max(1,Math.round((stats.dmg[0]/2+stats.dmg[1]/2)*(skill?GH.pvp.heSoChieu:GH.pvp.heSoThuong)));
  check(Number.isSafeInteger(amount),'pve-stats');return amount;
}

export function applyVaPacket(saved,packet,stats,now,random=Math.random){
  clock(now);
  check(saved.combat?.version!==3,'pve-cast-required');
  check(packet?.v===2&&packet.epoch===saved.runId&&packet.stream===saved.runId,'pve-envelope');
  check(Number.isSafeInteger(packet.s)&&packet.s>0&&packet.s<=saved.seq+1,'pve-sequence');
  const state=structuredClone(saved);now=Math.max(now,state.lastAt);state.lastAt=now;
  if(state.phase==='running'&&now>=state.deadline){state.phase='expired';state.finishedAt=state.deadline;}
  if(state.phase!=='running'||packet.s<=state.seq||now<state.waveReadyAt)return {state,baseExp:0};
  check(Array.isArray(packet.d)&&packet.d.length<=GH.phong.donMoiThongDiep,'pve-packet');
  const seen=new Set();
  for(const r of packet.d){
    if(!Array.isArray(r)||!Number.isSafeInteger(r[0])||!Number.isSafeInteger(r[2])||r[2]<0||seen.has(r[0]))continue;
    seen.add(r[0]);
    const target=state.targets.find(t=>t.uid===r[0]);if(!target||target.hp<=0)continue;
    const skill=r[2];if(skill&&!(Number(stats.skills?.[skill])>0))continue;
    const damage=hitDamage(stats,skill);
    // A refused target cannot spend global credit, or vice versa.
    const targetCredit={...target.credit},globalCredit={...state.budget};
    if(!take(targetCredit,now,GH.qc.donMucGiay,GH.qc.donMucBung)||!take(globalCredit,now,GH.qc.donTongGiay,GH.qc.donTongBung))continue;
    target.credit=targetCredit;state.budget=globalCredit;
    target.hp=Math.max(0,target.hp-damage);if(target.hp===0)state.kills++;
  }
  state.seq=packet.s;
  const baseExp=completeVaWave(state,now,random);
  return {state,baseExp};
}

// Same pinned web rewards for both producers. Caller must persist state and
// its independently sequenced award atomically with character EXP.
export function completeVaWave(state,now,random=Math.random){
  clock(now);let baseExp=0;
  if(state.phase!=='running'||now<state.waveReadyAt||now>=state.deadline)return 0;
  if(state.targets.every(t=>t.hp===0)){
    const b=band(state.cap);baseExp=b.dot[state.wave-1].kn;
    if(state.wave===state.total){
      state.phase='finished';state.finishedAt=now;
      const minutes=Math.floor((now-state.startAt)/60000),w=b.xong;
      baseExp+=(minutes<w.m?Math.floor(w.a*(1-minutes/w.m))+w.b:w.c)*1000;
    }else{state.wave++;state.waveReadyAt=now+5000;spawn(state,random);}
    check(Number.isSafeInteger(baseExp)&&baseExp>=0&&Number.isSafeInteger(state.baseExpEarned+baseExp),'pve-reward');
    state.baseExpEarned+=baseExp;
  }
  return baseExp;
}

export function vaSnapshot(state,now=Date.now()){
  clock(now);const phase=state.phase==='running'&&now>=state.deadline?'expired':state.phase;
  return {v:2,id:state.runId,epoch:state.runId,stream:state.runId,ack:state.seq,cap:state.cap,bai:band(state.cap).bai,
    bd:state.startAt,han:DATA.han,sinh:state.waveReadyAt,dot:state.wave,tong:state.total,sv:state.wave,gio:Math.max(now,state.lastAt),
    giet:state.wave-1+(phase==='finished'?1:0),ket:phase==='finished'?{xong:1}:phase==='expired'?{hetGio:1}:0,
    chu:state.actor.name,tv:[[state.actor.name,1]],dan:[],
    ...(state.combat?.version===3?{combat:'intent-v3',castAck:state.combat.seq}:{}),
    q:state.targets.map(t=>[t.uid,t.tpl,t.lvl,t.series,t.name,t.maxHp,t.x,t.y,t.boss]),hp:state.targets.map(t=>[t.uid,t.hp]),
    ...(state.motionVersion===1?{motion:'server-v1',motionAt:Math.max(state.waveReadyAt,state.motionAt??0),vt:state.targets.map(t=>[t.uid,t.x,t.y,t.aggro?0:-1])}:{})};
}
