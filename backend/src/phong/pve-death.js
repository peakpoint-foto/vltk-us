// Durable HP observations, NOT combat admission or financial reward certificates.
import {PveWorldError} from '../pve-world.js';
const uuid=value=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(value);
const positive=value=>Number.isSafeInteger(value)&&value>0;
const keys=(value,list)=>value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===list.length&&list.every(key=>Object.hasOwn(value,key));
const contextKeys=['cid','zone','visit','membership','world','nativeSource','hpSource'];
const invalid=()=>{throw new PveWorldError('Dữ liệu actor hoặc lần chết cần được đối soát','pve-death',503);};
const facts=actor=>({actor:actor.u,spawn:actor.spawn,life:actor.life,tpl:actor.tpl,kind:actor.kind,level:actor.level,series:actor.series,hpMax:actor.hpMax,x:actor.x,y:actor.y,reviveFrames:actor.reviveFrames});
const deathId=(q,actor)=>'pve:'+q.zone+':'+actor.u;
export function validatePveDeathObservation(q,actor){
 if(!Object.hasOwn(actor,'pveDeath'))return;
 const r=actor.pveDeath,expected=facts(actor);
 if(actor.kind!==0||actor.hp!==0||!keys(r,['v','id','state','facts','fromHp','context','action'])||r.v!==1||r.state!=='observed'||r.id!==deathId(q,actor)||!positive(r.fromHp)||r.fromHp>actor.hpMax||!keys(r.facts,Object.keys(expected))||Object.keys(expected).some(key=>r.facts[key]!==expected[key]))invalid();
 const c=r.context,a=r.action;
 if(!keys(c,contextKeys)||!positive(c.cid)||!Number.isSafeInteger(c.visit)||c.visit<0||!uuid(c.membership)||c.zone!==q.zone||c.world!==q.epoch||c.nativeSource!==q.nativeSource||c.hpSource!==q.hpSource||!keys(a,['stream','seq','intent'])||!uuid(a.stream)||!positive(a.seq)||typeof a.intent!=='string'||!/^[0-9a-f]{64}$/.test(a.intent))invalid();
 // The host owns this immutable record. Keep it sealed between queued actions;
 // structured storage reloads are checked and sealed again before executor use.
 for(const value of [r.facts,c,a,r])Object.freeze(value);
 Object.defineProperty(actor,'pveDeath',{value:r,enumerable:true,writable:false,configurable:false});
}
export function capturePveLife(q){
 return{world:q,mobs:q.mobs,revision:q.rev,rows:new Map([...q.mobs].map(([id,actor])=>[id,{actor,facts:facts(actor),hp:actor.hp,observation:Object.hasOwn(actor,'pveDeath')?JSON.stringify(actor.pveDeath):null}]))};
}
export function observePveDeaths(q,before,context,action){
 if(q!==before.world||q.mobs!==before.mobs||q.mobs.size!==before.rows.size)invalid();const crossed=[];
 for(const [id,prior] of before.rows){const actor=q.mobs.get(id);if(actor!==prior.actor||actor.u!==id)invalid();const now=facts(actor);if(Object.keys(prior.facts).some(key=>now[key]!==prior.facts[key]))invalid();
  const observed=Object.hasOwn(actor,'pveDeath')?JSON.stringify(actor.pveDeath):null;if(observed!==prior.observation)invalid();
  if(actor.kind===0){if(!Number.isSafeInteger(actor.hp)||actor.hp<0||actor.hp>actor.hpMax||prior.hp===0&&actor.hp!==0)invalid();if(prior.hp>0&&actor.hp===0){if(observed!==null)invalid();crossed.push([actor,prior.hp]);}}
  else if(actor.hp!==null)invalid();
 }
 for(const [actor,fromHp] of crossed){
  actor.pveDeath={v:1,id:deathId(q,actor),state:'observed',facts:facts(actor),fromHp,context:Object.fromEntries(contextKeys.map(key=>[key,context[key]])),action:{stream:action.stream,seq:action.seq,intent:action.intent}};
  validatePveDeathObservation(q,actor);
 }
}
