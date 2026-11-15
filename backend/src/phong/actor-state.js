import {stagingAccess} from '../staging-access.js';
import {mo,TEN_COOKIE} from '../util.js';
import {dropLuck} from '../npc-luck.js';
import {tinhChiso} from '../chiso.js';
import {zoneNhanVat} from '../zone.js';
export const ACTOR_SNAPSHOT_LIMITS=Object.freeze({readMs:5000,idleMs:60000,actors:256});
const integer=(value,min=0)=>Number.isSafeInteger(value)&&value>=min;
const freeze=value=>{if(value&&typeof value==='object'){for(const child of Object.values(value))freeze(child);Object.freeze(value);}return value;};
const finite=value=>typeof value==='number'&&Number.isFinite(value);
export const actorSnapshotFresh=(view,now=Date.now())=>integer(view?.readAt)&&now>=view.readAt&&now-view.readAt<=ACTOR_SNAPSHOT_LIMITS.readMs
  &&(view.sessionUntil===undefined||now<=view.sessionUntil)&&(view.leaseUntil==null||now<view.leaseUntil);

export async function readActorSnapshot(env,expected,request,onDenied){
  const readAt=Date.now(),{uid,o:slot,characterId,zone,roomZone=zone,ten,wsId}=expected;
  const deny=reason=>{onDenied?.(reason);return null;};
  if(expected.closed||!integer(uid,1)||!integer(slot)||slot>2||!integer(characterId,1)||!Number.isInteger(zone)||zone!==roomZone)return deny('actor');
  if(expected.transport!=='http'&&(typeof wsId!=='string'||!wsId))return deny('session');
  const cookie=(request.headers.get('Cookie')||'').split(';').map(part=>part.trim()).find(part=>part.startsWith(TEN_COOKIE+'='));
  const session=await mo(env,cookie?cookie.slice(TEN_COOKIE.length+1):'');
  if(!session||session.u!==uid)return deny('session');
  const row=await env.DB.prepare('SELECT c.id,c.data,c.ver,u.ten AS account,COALESCE(v.version,0) AS session_version,k.user_id AS locked,k.den,w.het FROM characters c JOIN users u ON u.id=c.user_id LEFT JOIN portal_account_versions v ON v.user_id=u.id LEFT JOIN khoa_tk k ON k.user_id=u.id LEFT JOIN ws_so w ON w.user_id=u.id AND w.sock=? WHERE c.user_id=? AND c.slot=?')
    .bind(wsId||'',uid,slot).first();
  if(!row||row.id!==characterId||!integer(row.ver))return deny('actor');
  if(stagingAccess(env,{ten:row.account}))return deny('session');
  if(Number(session.v||0)!==Number(row.session_version)||(expected.transport!=='http'&&!(row.het>Date.now()))||session.t<Date.now())return deny('session');
  const utc=new Date().toISOString().slice(0,19).replace('T',' ');
  if(row.locked!=null&&(!row.den||String(row.den)>utc))return deny('session');
  const hero=JSON.parse(row.data);
  if(!hero||typeof hero.name!=='string'||!hero.name||(ten!==undefined&&ten!==hero.name)||zoneNhanVat(hero)!==zone)return deny('actor');
  const point=[hero.viTri,hero.srv?.vt].find(value=>value&&Number(value.z)===zone&&finite(value.x)&&finite(value.y));
  const hp=finite(Number(hero.srv?.mau?.hp))&&hero.srv?.mau?.hp!=null?Number(hero.srv.mau.hp):null;
  const mp=finite(Number(hero.srv?.mau?.mp))&&hero.srv?.mau?.mp!=null?Number(hero.srv.mau.mp):null;
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(row.data));
  const permission={readAt,sessionUntil:session.t,leaseUntil:expected.transport==='http'?null:Number(row.het)};
  if(expected.closed||expected.uid!==uid||expected.o!==slot||expected.characterId!==characterId||!actorSnapshotFresh(permission))return deny('actor');
  return freeze({uid,slot,characterId,version:row.ver,name:hero.name,account:row.account,zone,...permission,
    digest:[...new Uint8Array(hash)].map(value=>value.toString(16).padStart(2,'0')).join(''),
    position:point?{z:zone,x:point.x,y:point.y}:null,health:{hp,mp,dead:!!hero.srv?.chet||(hp!==null&&hp<=0)},
    lootLuck:Math.min(255,dropLuck(hero)),chiso:tinhChiso(hero),skills:hero.skills||{},fac:hero.fac!=null?Number(hero.fac):null,lvl:Math.max(1,Number(hero.lvl)||1)});
}

export function validateActorRecord(value){
  const p=value?.position,h=value?.health;
  if(!value||!integer(value.uid,1)||!integer(value.slot)||value.slot>2||!integer(value.characterId,1)||!integer(value.version)
    ||typeof value.name!=='string'||!value.name||!Number.isInteger(value.zone)||value.zone<0||value.zone>=100000
    ||typeof value.digest!=='string'||!(/^[a-f0-9]{64}$/).test(value.digest)||!integer(value.seenAt)
    ||(p!==null&&(!p||p.z!==value.zone||!finite(p.x)||!finite(p.y)))
    ||!h||typeof h.dead!=='boolean'||(h.hp!==null&&!finite(h.hp))||(h.mp!==null&&!finite(h.mp)))throw Error('actor-view-state');
  return true;
}
export function rememberActorSnapshot(ph,view,now=Date.now()){
  if(!actorSnapshotFresh(view,now))return false;
  const record={uid:view.uid,slot:view.slot,characterId:view.characterId,version:view.version,name:view.name,zone:view.zone,digest:view.digest,position:view.position,health:view.health,seenAt:now};
  validateActorRecord(record);
  const entries=ph.qcActorViews||(ph.qcActorViews=new Map()),key=view.uid+':'+view.slot,previous=entries.get(key);
  if(previous){
    if(previous.characterId>view.characterId||(previous.characterId===view.characterId&&previous.version>view.version))return false;
    if(previous.characterId===view.characterId&&previous.version===view.version
      &&(previous.digest!==view.digest||previous.name!==view.name||previous.zone!==view.zone||JSON.stringify(previous.position)!==JSON.stringify(view.position)||JSON.stringify(previous.health)!==JSON.stringify(view.health)))return false;
  }else{
    for(const [key,entry] of entries)if(now-entry.seenAt>=ACTOR_SNAPSHOT_LIMITS.idleMs)entries.delete(key);
    if(entries.size>=ACTOR_SNAPSHOT_LIMITS.actors)return false;
  }
  entries.set(key,record);return true;
}
export function bindActorSnapshot(sock,view){
  sock.chiso=view.chiso;sock.skills=view.skills;sock.fac=view.fac;sock.lvl=view.lvl;sock.actorSnapshot=view;
  sock.ten=view.name;sock.tk=view.account;sock.lootLuck=view.lootLuck;sock.lootVersion=view.version;
}
