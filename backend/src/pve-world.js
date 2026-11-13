// CID admission references a shared world; it never owns an actor herd.
import CATALOG from './pve-catalog.json';
const hpSource=CATALOG.sources.find(row=>row.path==='backend/src/mob-hp.json')?.sha256;
const uuid=value=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(value);
const positive=value=>Number.isSafeInteger(value)&&value>0,nonnegative=value=>Number.isSafeInteger(value)&&value>=0;
export class PveWorldError extends Error{
  constructor(message,code='pve-state',status=409){super(message);this.code=code;this.status=status;}
}
const invalid=()=>{throw new PveWorldError('Phiên world không hợp lệ — cần kiểm tra dữ liệu trước khi tiếp tục');};
const worldRef=world=>({epoch:world.epoch,nativeSource:world.nativeSource,hpSource:world.hpSource});
const validSource=(world,zone)=>world.nativeSource===CATALOG.zones[zone]?.nativeSpawns?.sha256&&world.hpSource===hpSource;
export function admitPveWorld(hero,cid,zone,visit,world){
  if(!positive(cid)||!Number.isSafeInteger(zone)||zone<0||!nonnegative(visit)||world?.v!==2||world.zone!==zone||!uuid(world.epoch)||!positive(world.rev)||!Array.isArray(world.actors)||!validSource(world,zone))invalid();
  if(hero.srv!=null&&(typeof hero.srv!=='object'||Array.isArray(hero.srv)))invalid();
  const previous=hero.srv?.pve,ref=worldRef(world);
  if(previous!==undefined){
    if(!previous||previous.v!==2||previous.cid!==cid||Object.hasOwn(previous,'actors')||!uuid(previous.epoch)||!positive(previous.rev)||!nonnegative(previous.visit)||previous.visit>visit||!Number.isSafeInteger(previous.zone)||!previous.world||!uuid(previous.world.epoch)||!validSource(previous.world,previous.zone))invalid();
    if(previous.zone===zone&&(previous.world.epoch!==ref.epoch||previous.world.nativeSource!==ref.nativeSource||previous.world.hpSource!==ref.hpSource))throw new PveWorldError('World đã mất hoặc thay nguồn — cần đối soát trước khi vào lại','pve-world-changed');
  }
  const changed=!previous||previous.zone!==zone||previous.visit!==visit;
  const membership=changed?{v:2,cid,zone,visit,epoch:crypto.randomUUID(),rev:(previous?.rev||0)+1,world:ref}:previous;
  if(!positive(membership.rev))invalid();
  if(changed){if(!hero.srv)hero.srv={};hero.srv.pve=membership;}
  return {changed,pve:{...structuredClone(membership),world:structuredClone(world)}};
}
