import {zoneNhanVat,hopLeZone} from './zone.js';
const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const ACTS=new Set(['stand','walk','run','attack','magic','hurt','die','sit']);
const DISPLAY=['look','sex','lvl','fac','co','gd','cp','hp','mp','vs','qt','bl','auto','c'];
function canonicalState(input,zone,position,time){
  const last=Array.isArray(input.tr)?input.tr.at(-1):null;
  const from=Array.isArray(last)?last:[];
  const direction=from[3]??input.dir,action=from[4]??input.act;
  const dir=Number.isInteger(direction)&&direction>=0&&direction<8?direction:0;
  const act=ACTS.has(action)?action:'stand';
  const n=Number.isSafeInteger(from[5])&&from[5]>=0?from[5]:0;
  const appearance={};for(const key of DISPLAY)if(Object.hasOwn(input,key))appearance[key]=input[key];
  return {...appearance,z:zone,x:position.x,y:position.y,dir,act,
    tr:[[time,position.x,position.y,dir,act,n,[1,2,3].includes(from[6])?from[6]:1,from[7]?1:0]]};
}

export function presenceView(ph,zone,ten,uid,slot){
  const ai=[...ph.nguoi.entries()].filter(([name,value])=>name!==ten&&!(uid&&value.uid===uid&&value.o===slot)&&value.zone===zone&&value.s)
    .map(([name,value])=>({...value.s,name,ten:name,o:value.o,s:value.s}));
  return {ai,online:ph.nguoi.size};
}

// Presentation only: this projection is not an actor/AI authorization ledger.
export function committedPresence(uid,slot,snapshot,clientState){
  const hero=snapshot.hero,zone=zoneNhanVat(hero);
  if(!hero||!Number.isSafeInteger(snapshot.characterId)||snapshot.characterId<=0
    ||!Number.isSafeInteger(snapshot.characterVersion)||snapshot.characterVersion<0
    ||typeof hero.name!=='string'||!hero.name||!Number.isInteger(zone)||!hopLeZone(zone))return null;
  const position=[hero.viTri,hero.srv?.vt].find(point=>object(point)&&Number(point.z)===zone
    &&typeof point.x==='number'&&Number.isFinite(point.x)&&typeof point.y==='number'&&Number.isFinite(point.y));
  let state=null;
  if(position&&object(clientState))state=canonicalState(clientState,zone,position,Date.now());
  return {uid,o:slot,characterId:snapshot.characterId,ver:snapshot.characterVersion,ten:hero.name,zone,s:state};
}

export function applyCommittedPresence(ph,frame){
  if(!object(frame)||!Number.isSafeInteger(frame.uid)||frame.uid<=0||!Number.isInteger(frame.o)||frame.o<0||frame.o>2
    ||!Number.isSafeInteger(frame.characterId)||frame.characterId<=0||!Number.isSafeInteger(frame.ver)||frame.ver<0
    ||typeof frame.ten!=='string'||!frame.ten||frame.ten.length>64||!Number.isInteger(frame.zone)||!hopLeZone(frame.zone)
    ||(frame.s!==null&&(!object(frame.s)||frame.s.z!==frame.zone||!Number.isFinite(frame.s.x)||!Number.isFinite(frame.s.y))))return null;
  const entries=[...ph.nguoi.entries()].filter(([,value])=>value.uid===frame.uid&&value.o===frame.o);
  const stale=entries.some(([,value])=>value.characterId>frame.characterId
    ||(value.characterId===frame.characterId&&value.ver>frame.ver));
  if(!stale){
    let state=null;
    if(frame.s){
      const previous=ph.nguoi.get(frame.ten),same=previous?.uid===frame.uid&&previous.o===frame.o&&previous.characterId===frame.characterId;
      const history=same&&Array.isArray(previous.s?.tr)?previous.s.tr:[];
      const time=Math.max(Date.now(),(history.at(-1)?.[0]||0)+1);
      state=canonicalState(frame.s,frame.zone,frame.s,time);
      state.tr=[...history,state.tr[0]].slice(-4);
    }
    for(const [name] of entries)if(name!==frame.ten)ph.nguoi.delete(name);
    ph.nguoi.set(frame.ten,{uid:frame.uid,o:frame.o,characterId:frame.characterId,ver:frame.ver,zone:frame.zone,s:state,luc:Date.now()});
  }
  ph.donRac();
  return presenceView(ph,frame.zone,frame.ten,frame.uid,frame.o);
}
