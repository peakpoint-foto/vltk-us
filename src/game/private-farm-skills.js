import {kindOf} from './vocong.js';
// Attack producers only. Nonattack/status/resource effects require their own
// authoritative implementation; never relabel them as a free ordinary hit.
export function attachPrivateSkills(client,{onError,isReady=()=>true}){
 if(typeof onError!=='function'||typeof isReady!=='function')throw Error('private-skills-config');
 const w=client.view.world,p=w.player,previous={start:w.onPrivateCast,hit:w.onPrivateSkillHit,token:w.isPrivateCastToken},tokens=new WeakMap();
 let closed=false,blocked=false,task=null,root=null,pending=null,hits=[];
 const now=()=>client.serverNow??Date.now();
 const current=()=>!closed&&client.isCurrent(w)&&w.hero===client.view.hero&&w.zone.id===client.view.owner.zone&&!w.chung&&!w.svMode&&p.hp>0;
 const valid=(proof,id)=>{const c=tokens.get(proof);return !!c&&current()&&!blocked&&isReady()&&c.skill===id&&c.stream===client.view.stream&&now()<c.expires;};
 function cancelRoot(){if(p.privateCastWait===root)p.privateCastWait=null;root=null;}
 function fail(error){
  if(!current()){close();return false;}if(blocked)return false;
  const auto=w.auto;blocked=true;w.auto=false;p.target=null;p.path=null;p.goal=null;p.cast=null;p.dash=null;onError(error,{auto});return false;
 }
 function bind(c,snapshot){
  const found=(snapshot.casts||[]).filter(a=>a.skill===c.id&&!c.before.has(a.id));
  if(found.length!==1||found[0].kind!=='attack'||!Number.isSafeInteger(found[0].level)||found[0].level<1||!Number.isSafeInteger(found[0].expires))throw Error('private-skill-proof');
  c.paid=found[0];c.proof={};c.stage='paid';tokens.set(c.proof,{...c.paid,stream:client.view.stream});
 }
 function activate(c){
  if(!current()){close();return false;}
  if(now()>=c.paid.expires){cancelRoot();throw Error('private-skill-expired');}
  if(c.target&&!c.target.alive){cancelRoot();return false;}
  const proof=c.proof;cancelRoot();w.castStart(c.id,c.paid.level,c.target,c.point,proof);return true;
 }
 function kick(){
  if(task||blocked||!current()||!isReady())return;
  task=Promise.resolve().then(async()=>{
   while(current()&&!blocked&&isReady()){
    if(root?.stage==='new'){
     const c=root;c.stage='sending';pending={kind:'cast',root:c};const s=await client.submit({casts:[c.id]});pending=null;bind(c,s);if(isReady())activate(c);
    }else if(root?.stage==='paid')activate(root);
    else{
     hits=hits.filter(h=>valid(h.proof,h.root)&&h.mob.alive&&w.mobs.includes(h.mob)&&h.mob.privateActor===h.id);if(!hits.length)break;
     const batch=hits.splice(0,64).map(h=>({id:h.id,cast:tokens.get(h.proof).id}));pending={kind:'hits',batch};await client.submit({hits:batch});pending=null;
    }
   }
  }).catch(error=>{
   // A different producer may own an earlier failed transport command. It
   // must recover its exact packet; do not mistake it for this unpaid root.
   const packet=client.pending?.packet,ours=pending&&(pending.kind==='cast'?packet?.casts?.[0]===pending.root.id:JSON.stringify(packet?.hits)===JSON.stringify(pending.batch));
   if(!ours){if(pending?.kind==='cast')cancelRoot();pending=null;}fail(error);
  }).finally(()=>{task=null;if(!current()){close();return;}if(!blocked&&(root?.stage==='new'||root?.stage==='paid'||hits.length))kick();});
 }
 const start=c=>{
  if(!current()||!isReady()||blocked||root)return false;
  if(!Number.isSafeInteger(c.id)||c.id<1||kindOf(w.skDef(c.id),w.P.skillDb)!=='attack')return fail(Error('private-skill-effects-pending'));
  root={...c,point:c.point?[...c.point]:null,before:new Set((client.snapshot?.casts||[]).map(a=>a.id)),stage:'new'};p.privateCastWait=root;p.path=null;p.goal=null;w.setAct(p,'stand');kick();return true;
 };
 const hit=(proof,mob,id)=>{
  if(!valid(proof,id)||!mob?.privateActor||!mob.alive||!w.mobs.includes(mob))return false;
  if(hits.length>=1024)return fail(Error('private-skill-backpressure'));
  hits.push({proof,mob,root:id,id:mob.privateActor});kick();return true;
 };
 function pause(){blocked=true;hits=[];if(root?.stage==='new')cancelRoot();}
 function resume(){
  if(!current())return false;blocked=false;
  try{if(root?.stage==='paid')activate(root);}catch(e){return fail(e);}
  kick();return !blocked;
 }
 function close(){
  if(closed)return;closed=true;hits=[];cancelRoot();pending=null;
  if(w.onPrivateCast===start)w.onPrivateCast=previous.start;if(w.onPrivateSkillHit===hit)w.onPrivateSkillHit=previous.hit;if(w.isPrivateCastToken===valid)w.isPrivateCastToken=previous.token;
  if(p.cast?.privateCast&&tokens.has(p.cast.privateCast))p.cast=null;if(p.dash?.privateCast&&tokens.has(p.dash.privateCast))p.dash=null;
 }
 w.onPrivateCast=start;w.onPrivateSkillHit=hit;w.isPrivateCastToken=valid;
 return{pause,resume,close,async retry(){
  if(task)await task;if(!current()){close();return false;}
  try{if(pending){const s=await client.retry();if(pending.kind==='cast')bind(pending.root,s);pending=null;}blocked=false;if(isReady()){if(!resume())return false;if(task)await task;}return !blocked;}
  catch(error){blocked=false;return fail(error);}
 }};
}
