// Admission only: attack/death/reward authority is deliberately not implemented here.
import CATALOG from './pve-catalog.json';
import {mauQuai} from './mobhp.js';
import {compilePveNavigation} from './pve-navigation.js';
export const PVE_WORLD_CAP=16;
const epochOK=value=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(value);
const positive=value=>Number.isSafeInteger(value)&&value>0;
const nonnegative=value=>Number.isSafeInteger(value)&&value>=0;
const distance=(a,b)=>Math.hypot(a.x-b.x,(a.y-b.y)*2);
const navCache=new Map();
export class PveWorldError extends Error{
  constructor(message,code='pve-state',status=409){super(message);this.code=code;this.status=status;}
}
const invalid=()=>{throw new PveWorldError('Trạng thái quái không hợp lệ — cần kiểm tra dữ liệu trước khi tiếp tục');};
const navigation=(zone,profile)=>{
  let nav=navCache.get(zone);
  if(nav){navCache.delete(zone);navCache.set(zone,nav);return nav;}
  nav=compilePveNavigation(profile.navigation);if(navCache.size>=4)navCache.delete(navCache.keys().next().value);navCache.set(zone,nav);return nav;
};
const headerValid=(state,cid)=>state&&typeof state==='object'&&!Array.isArray(state)&&state.v===1&&state.cid===cid&&Number.isSafeInteger(state.zone)&&state.zone>=0&&epochOK(state.epoch)&&positive(state.rev)&&positive(state.seq)&&nonnegative(state.visit)&&/^[0-9a-f]{64}$/.test(state.catalog)&&Array.isArray(state.actors)&&state.actors.length<=PVE_WORLD_CAP;
const validateActorStructure=state=>{
  const ids=new Set();
  for(const a of state.actors){
    if(!a||typeof a.id!=='string'||!a.id.startsWith(state.epoch+':'))invalid();
    const serial=Number(a.id.slice(state.epoch.length+1));
    if(!positive(serial)||serial>state.seq||a.id!==state.epoch+':'+serial||ids.has(a.id)||a.kind!==0||!positive(a.tpl)||!positive(a.level)||a.level>200||!Number.isInteger(a.series)||a.series<0||a.series>4||!positive(a.hpMax)||!nonnegative(a.hp)||a.hp>a.hpMax||!Number.isFinite(a.x)||!Number.isFinite(a.y))invalid();
    ids.add(a.id);
  }
};
const validateActorFacts=(state,profile,nav)=>{
  for(const a of state.actors)if(!profile.templates.includes(a.tpl)||a.level<profile.level[0]||a.level>profile.level[1]||a.hpMax!==mauQuai(a.tpl,a.series,a.level)||!nav.spawnable(a.x,a.y))invalid();
};
export const pveWorldSnapshot=state=>({v:1,cid:state.cid,zone:state.zone,visit:state.visit,catalog:state.catalog,epoch:state.epoch,rev:state.rev,actors:state.actors.map(a=>({id:a.id,tpl:a.tpl,kind:a.kind,level:a.level,series:a.series,hpMax:a.hpMax,hp:a.hp,x:a.x,y:a.y}))});

export function admitPveWorld(hero,cid,zone,visit=0){
  if(!positive(cid)||!Number.isSafeInteger(zone)||zone<0||!nonnegative(visit))invalid();
  const profile=CATALOG.zones[String(zone)];
  if(!profile)throw new PveWorldError('Bãi chưa có đủ dữ liệu quái và vật cản để mở bản thử','pve-unavailable');
  if(hero.srv!=null&&(typeof hero.srv!=='object'||Array.isArray(hero.srv)))invalid();
  const previous=hero.srv?.pve,nav=navigation(zone,profile);
  if(previous!==undefined&&!headerValid(previous,cid))invalid();
  if(previous){
    if(previous.visit>visit)invalid();
    validateActorStructure(previous);
    if(previous.catalog===CATALOG.hash){const oldProfile=CATALOG.zones[String(previous.zone)];if(!oldProfile)invalid();validateActorFacts(previous,oldProfile,navigation(previous.zone,oldProfile));}
  }
  if(previous?.zone===zone&&previous.catalog===CATALOG.hash&&previous.visit===visit)return {changed:false,pve:pveWorldSnapshot(previous)};
  const rev=previous?previous.rev+1:1;
  if(!positive(rev))invalid();
  const position=hero.srv?.vt?.z===zone?hero.srv.vt:hero.viTri;
  if(!Number.isFinite(position?.x)||!Number.isFinite(position?.y))throw new PveWorldError('Nhân vật chưa có vị trí hợp lệ trong bãi','pve-position');
  const all=nav.spawnCells.map(cell=>{const[x,y]=nav.center(cell);return {x,y};});
  let candidates=all.filter(point=>{const d=distance(point,position);return d>=200&&d<=2100;});
  if(candidates.length<PVE_WORLD_CAP)candidates=all;
  const state={v:1,cid,zone,visit,catalog:CATALOG.hash,epoch:crypto.randomUUID(),rev,seq:PVE_WORLD_CAP,actors:[]};
  for(let i=0;i<PVE_WORLD_CAP;i++){
    const start=Math.floor(Math.random()*candidates.length);let spot;
    for(let offset=0;offset<candidates.length;offset++){
      const point=candidates[(start+offset)%candidates.length];
      if(state.actors.every(a=>distance(a,point)>=90)){spot=point;break;}
    }
    if(!spot)throw new PveWorldError('Không đủ vị trí đi được để đặt quái','pve-spawn',503);
    const tpl=profile.templates[Math.floor(Math.random()*profile.templates.length)],level=profile.level[0]+Math.floor(Math.random()*(profile.level[1]-profile.level[0]+1)),series=Math.floor(Math.random()*5),hpMax=mauQuai(tpl,series,level);
    state.actors.push({id:state.epoch+':'+(i+1),tpl,kind:0,level,series,hpMax,hp:hpMax,x:spot.x,y:spot.y});
  }
  // Assign only after the entire roster is valid. The caller persists this with the character CAS.
  validateActorStructure(state);validateActorFacts(state,profile,nav);
  if(!hero.srv)hero.srv={};hero.srv.pve=state;
  return {changed:true,pve:pveWorldSnapshot(state)};
}
