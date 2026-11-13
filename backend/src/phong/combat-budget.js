import {GH} from '../gioihan.js';
const kind=id=>typeof id==='number'?'qc':typeof id==='string'&&id.startsWith('sn:')?'sn':typeof id==='string'&&id.startsWith('mcv:')?'mcv':null;
function activeTargets(ph){
  const active=new Set();for(const q of ph.qc?.values()||[])for(const id of q.mobs.keys())active.add(id);
  for(const id of ph.snh?.ds.keys()||[])active.add(`sn:${ph.snh.u}:${id}`);
  for(const id of ph.mcv?.ds.keys()||[])active.add(`mcv:${ph.mcv.u}:${id}`);
  return active;
}
// One durable character budget per room, shared by all sockets and sources.
export function takeCombatCredit(ph,sock,id){
  const slot=sock?.o??0,type=kind(id);
  if(!type||!Number.isSafeInteger(sock?.uid)||sock.uid<=0||!Number.isInteger(slot)||slot<0||slot>2)return false;
  const P=GH.qc,key=sock.uid+':'+slot,wall=Date.now(),actors=ph.qcDon||(ph.qcDon=new Map());let actor=actors.get(key);
  if(!actor){
    for(const [key,value] of actors)if(wall-value.t>=P.nganSachMs)actors.delete(key);
    if(actors.size>=P.nguoiToiDa)return false;
    actor={t:wall,tok:P.donTongBung,targets:new Map()};actors.set(key,actor);
  }
  const now=Math.max(wall,actor.t);actor.tok=Math.min(P.donTongBung,actor.tok+(now-actor.t)/1000*P.donTongGiay);actor.t=now;
  let target=actor.targets.get(id);
  if(!target){
    const active=activeTargets(ph);for(const key of actor.targets.keys())if(!active.has(key))actor.targets.delete(key);
    const limits={qc:P.toiDa,sn:GH.sn.soCon,mcv:GH.mcv.soCon};
    if([...actor.targets.keys()].filter(key=>kind(key)===type).length>=limits[type])return false;
    target={t:now,tok:P.donMucBung};actor.targets.set(id,target);
  }
  target.tok=Math.min(P.donMucBung,target.tok+(now-target.t)/1000*P.donMucGiay);target.t=now;
  if(actor.tok<1||target.tok<1)return false;
  actor.tok--;target.tok--;return true;
}
