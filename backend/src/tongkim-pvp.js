import {validDrinkStream,drinkState,DRINK_STREAM_LIMIT} from './drink-stream.js';
import {movementEpoch} from './movement-epoch.js';
import {knownDead} from './revive-state.js';
import {healthState} from './health-state.js';
import {tinhChiso} from './chiso.js';
import {tkSkillRef} from './tongkim-actor.js';
import {chieuChuaHoc,satThuongPvp,satThuongSauHapThu,boDonLech} from './pvp.js';
import {GH,gioiHanSatThuong} from './gioihan.js';
import {chayNT,chanNT,XungDot,SO_LAN_THU} from './nguyentu.js';
import {tkSchema} from './tk-schema.js';
import {characterStateView} from './character-state-view.js';
import {savedMovementPosition} from './movement-anchor.js';

// GO-C1: tầm đánh tối đa giữa hai vị trí máy chủ (snapshot D1); y nhân đôi như hệ toạ độ bản đồ.
export const TAM_DANH_TK=1200;
export const khoangCachTK=(pos,x,y)=>Math.hypot(Number(pos.x)-x,(Number(pos.y)-y)*2);

const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const denied=reason=>({ok:false,reason});
function actor(row,sock){
  if(!row||row.id!==sock.characterId||!Number.isSafeInteger(row.ver)||row.ver<0)return null;
  let hero;try{hero=JSON.parse(row.data);}catch{return null;}
  if(!object(hero)||!object(hero.srv)||hero.name!==sock.ten||hero.viTri?.z!==380||movementEpoch(hero)===null)return null;
  return {row,hero,epoch:movementEpoch(hero),stats:tinhChiso(hero)};
}
function cursorState(hero,cid,epoch,registered){
  const old=hero.srv?.tkAttack;
  if(old===undefined)return {cid,epoch,streams:Object.create(null)};
  if(!object(old)||!Number.isSafeInteger(old.cid)||old.cid<=0||!Number.isSafeInteger(old.epoch)||old.epoch<0
    ||!object(old.streams)||Object.keys(old.streams).length>DRINK_STREAM_LIMIT)return null;
  if(old.cid!==cid||old.epoch!==epoch)return {cid,epoch,streams:Object.create(null)};
  const streams=Object.create(null);
  for(const [key,value] of Object.entries(old.streams)){
    if(!validDrinkStream(key)||!object(value)||!Number.isSafeInteger(value.seq)||value.seq<1||typeof value.fp!=='string')return null;
    // Retired registrations cannot send or replay again, so their cursors may
    // leave this bounded projection. Active highwaters are never discarded.
    if(Object.hasOwn(registered.streams,key))streams[key]={...value};
  }
  return {cid,epoch,streams};
}
function save(db,sock,row,hero){
  return [db.prepare("UPDATE characters SET data=?,ver=ver+1,sua_luc=datetime('now') WHERE user_id=? AND slot=? AND id=? AND ver=?")
    .bind(JSON.stringify(hero),sock.uid,sock.o,row.id,row.ver),chanNT(db)];
}

// All effects of one declared PvP hit share a D1 batch. RAM and network are
// projections after commit, never the source of HP or the duplicate guard.
export async function commitTkPvp(room,source,target,message){
  const db=room.env.DB,ph=source.phongTK,ref=tkSkillRef(message),attack=message.attack;
  if(!ph||ph!==target.phongTK||ph.ket||ph.finishing||source.closed||target.closed||source.characterId===target.characterId
    ||ref===null||!object(attack)||!validDrinkStream(attack.stream)||!Number.isSafeInteger(attack.seq)||attack.seq<1
    ||!Number.isFinite(message.v)||message.v<0||!object(message.frame)||!object(message.target))return denied('packet');
  await tkSchema(db);
  const frame=message.frame,targetFrame=message.target,match=ph.tranId??null;
  if(frame.cid!==source.characterId||targetFrame.cid!==target.characterId)return denied('identity');
  const fp=JSON.stringify([frame.cid,frame.epoch,targetFrame.cid,targetFrame.epoch,ref,message.crit?1:0,message.v,message.st??null,match]);
  let reserved;
  for(let attempt=0;attempt<SO_LAN_THU;attempt++){
    const [sourceRow,targetRow]=await Promise.all([source,target].map(sock=>db.prepare('SELECT c.id,c.data,c.ver,t.phe FROM characters c LEFT JOIN tong_kim t ON t.user_id=c.user_id AND t.slot=c.slot WHERE c.user_id=? AND c.slot=?').bind(sock.uid,sock.o).first()));
    const a=actor(sourceRow,source),b=actor(targetRow,target);
    if(!a||!b||a.epoch!==frame.epoch)return denied('actor-changed');
    const registered=drinkState(a.hero,a.row.id);
    if(!registered||!Object.hasOwn(registered.streams,attack.stream))return denied('stream');
    const state=cursorState(a.hero,a.row.id,a.epoch,registered);if(!state)return denied('cursor');
    const previous=state.streams[attack.stream];
    if(previous&&attack.seq<=previous.seq){
      if(attack.seq!==previous.seq||previous.fp!==fp)return denied('replay-conflict');
      return {ok:true,replay:true,damage:0,lethal:false,match,source:a,target:b,frame:await characterStateView(b.hero,b.row)};
    }
    if(ph.ket||(ph.tranId??null)!==match||knownDead(a.hero)||knownDead(b.hero)||b.epoch!==targetFrame.epoch)return denied('life-changed');
    if(![0,1].includes(sourceRow.phe)||![0,1].includes(targetRow.phe)||sourceRow.phe===targetRow.phe)return denied('faction');
    if(match!==null){const active=await db.prepare('SELECT trang_thai FROM tk_tran WHERE id=?').bind(match).first();if(active?.trang_thai!==1)return denied('match');}
    // Range uses the two D1 snapshots just read (never packet or room caches); fail closed without both points.
    const from=savedMovementPosition(a.hero),to=savedMovementPosition(b.hero);
    if(!from||!to||!(khoangCachTK(from,to.x,to.y)<=TAM_DANH_TK))return denied('range');
    const caster={ten:source.ten,chiso:a.stats,skills:a.hero.skills||{}},raw=satThuongPvp(caster,ref,message.crit);
    if(chieuChuaHoc(caster,ref,room.env)||!(raw>0)||!Number.isFinite(raw)||boDonLech(room.env,caster,message.v,raw))return denied('skill-damage');
    const health=healthState(b.hero,b.stats);
    if(![health.hp,health.hpMax,health.mp,health.mpMax].every(Number.isFinite)||health.hpMax<1||health.mpMax<0)return denied('health');
    if(reserved===undefined)reserved=gioiHanSatThuong(room.env,source,raw,health.hpMax,target.characterId);
    const capped=Math.min(reserved,raw,Math.max(GH.phong.mucToiThieu,health.hpMax*GH.phong.mucMau));
    if(!(capped>0))return denied('budget');
    const damage=satThuongSauHapThu(capped,b.stats),hp=Math.max(0,health.hp-damage),now=Date.now(),lethal=hp===0;
    b.hero.srv.mau={hp,mp:health.mp,t:now};b.hero.srv.tkHealth={epoch:b.epoch,stamp:crypto.randomUUID()};
    if(lethal)b.hero.srv.chet={id:crypto.randomUUID(),luc:now};
    state.streams[attack.stream]={seq:attack.seq,fp};a.hero.srv.tkAttack=state;
    const nextSource={hero:a.hero,stats:a.stats,row:{...a.row,ver:a.row.ver+1}},nextTarget={hero:b.hero,stats:b.stats,row:{...b.row,ver:b.row.ver+1}};
    const outgoing=await characterStateView(b.hero,nextTarget.row);
    const commands=[...save(db,source,a.row,a.hero),...save(db,target,b.row,b.hero)];
    if(match!==null){
      commands.unshift(db.prepare('INSERT INTO chan_nt(x) SELECT NULL WHERE NOT EXISTS(SELECT 1 FROM tk_tran WHERE id=? AND trang_thai=1)').bind(match));
      if(lethal){
        commands.push(db.prepare('UPDATE tk_tran SET '+(sourceRow.phe===0?'diem_tong':'diem_kim')+'='+ (sourceRow.phe===0?'diem_tong':'diem_kim')+'+10 WHERE id=? AND trang_thai=1').bind(match),chanNT(db));
        commands.push(db.prepare('INSERT INTO tk_nguoi(ten,tran_id,phe,ha,chet,user_id,slot) VALUES(?,?,?,1,0,?,?) ON CONFLICT(ten,tran_id) DO UPDATE SET ha=ha+1,phe=excluded.phe,user_id=COALESCE(user_id,excluded.user_id),slot=COALESCE(slot,excluded.slot)').bind(source.ten,match,sourceRow.phe,source.uid,source.o));
        commands.push(db.prepare('INSERT INTO tk_nguoi(ten,tran_id,phe,ha,chet,user_id,slot) VALUES(?,?,?,0,1,?,?) ON CONFLICT(ten,tran_id) DO UPDATE SET chet=chet+1,phe=excluded.phe,user_id=COALESCE(user_id,excluded.user_id),slot=COALESCE(slot,excluded.slot)').bind(target.ten,match,targetRow.phe,target.uid,target.o));
      }
    }
    // Faction writes do not necessarily touch the character version.
    commands.unshift(db.prepare('INSERT INTO chan_nt(x) SELECT NULL WHERE NOT EXISTS(SELECT 1 FROM tong_kim WHERE user_id=? AND slot=? AND phe=?) OR NOT EXISTS(SELECT 1 FROM tong_kim WHERE user_id=? AND slot=? AND phe=?)').bind(source.uid,source.o,sourceRow.phe,target.uid,target.o,targetRow.phe));
    try{await chayNT(db,commands);}catch(error){if(error instanceof XungDot)continue;throw error;}
    return {ok:true,replay:false,damage:Math.min(health.hp,damage),lethal,match,phe:sourceRow.phe,source:nextSource,target:nextTarget,frame:outgoing};
  }
  return denied('race');
}
