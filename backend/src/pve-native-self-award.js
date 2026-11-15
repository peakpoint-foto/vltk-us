// Internal AddSelfExp evaluator. All callbacks stage changes, never commit/deliver.
import {nativeSelfExpGate,nativePlayerExpByLevel,nativePartnerExpByLevel,nativeSkill120Exp,nativeExpTreatment} from './pve-native-self-exp.js';
import {nativeSkill120ExpSteps} from './pve-native-secondary-exp.js';
import {nativeSkillExpSteps} from './pve-native-skill-exp.js';
import {nativeDirectAwardSteps,validateNativeDirectAwardState} from './pve-native-direct-award.js';
import {nativePartnerExpSteps,validateNativePartnerState} from './pve-native-partner-exp.js';
import {nativeRandomStep} from './pve-native-damage.js';

const HANDLERS=new Set(['skillTaskSync','resolveSkill','updateSkillAddition','castPassiveSkill','removeSkillState','skillLevelScript','findPartner','skillSync','skillLevelNotice','experienceSync','updateCurrentData','setPhysicalDamage','syncLevel','teamLevel','tongLevel','levelScript','passiveTransLife','partnerInfo','resetPartnerAttributes','recalculatePartnerStates','partnerLevelScript','partnerBroadcastLevel','partnerLevelObservers','resolveLimitTimeState']);
const own=(object,key)=>{const field=object&&Object.getOwnPropertyDescriptor(object,key);if(!field||!Object.hasOwn(field,'value'))throw new TypeError('Own self award data is required');return field.value;};
const int32=value=>{if(!Number.isInteger(value)||value< -2147483648||value>2147483647)throw new RangeError('Native self award int32 is required');return value;};
const uint32=value=>{if(!Number.isInteger(value)||value<0||value>4294967295)throw new RangeError('Native self award uint32 is required');return value;};
function validate(state,teamField='teamEnabled',rngState=state){
 const identity=validateNativeDirectAwardState(state,teamField);
 if(own(state,'owner')!==state||own(state,'npcKind')!==1)throw new TypeError('Native skill owner must alias the owned player');
 for(const key of ['skillId','dailyExp','lastDay','serverStart'])uint32(own(state,key));
 for(const key of ['maxNpc','seconds','timeDelta','maxDailyExp','allSkillIncrease'])int32(own(state,key));
 const skills=own(state,'skills');if(!Array.isArray(skills)||skills.length!==80)throw new TypeError('Owned80slot native skill list is required');
 for(let i=0;i<80;i++){const slot=own(skills,String(i));for(const key of ['id','level','currentLevel','experience'])int32(own(slot,key));}
 const maxima=own(state,'maximumLevels');if(!maxima||typeof maxima!=='object'||Array.isArray(maxima))throw new TypeError('Owned native skill maximum table is required');for(const value of Object.values(maxima))uint32(value);
 const word=int32(own(state,'controlWord'));if(word<0||word>65535||(word&63)!==63||((word>>8)&3)===1)throw new RangeError('Explicit masked native x87 profile is required');
 for(const key of ['action','fightMode','skillExpBonus','botEnabled','botStarted','botMode','percent','worldFlags'])int32(own(state,key));uint32(own(rngState,'rngSeed'));
 const points=own(state,'points');if(!Array.isArray(points)||points.length!==2)throw new RangeError('Owned native enhance points are required');int32(own(points,'0'));int32(own(points,'1'));
 const pool=own(state,'partnerPool'),controller=own(state,'partnerController');
 if(!Array.isArray(pool)||pool.length>4096||own(controller,'owner')!==state)throw new TypeError('Owned native partner controller is required');
 const ids=new Set(),owners=new Map([[identity.id,state]]),npcs=new Map([[identity.npc,state]]);for(const partner of pool){const id=int32(own(partner,'id'));if(id<1||ids.has(id))throw new TypeError('Unique owned partner identity is required');ids.add(id);
  const name=own(partner,'className');if(name!=='KPartner'&&name!=='KFightPartner')throw new TypeError('Unsupported native partner query class');
  const owner=own(partner,'owner');if(owner!==null){const ownerId=int32(own(owner,'id'));if(ownerId<1||ownerId>1199||owners.has(ownerId)&&owners.get(ownerId)!==owner)throw new TypeError('Canonical native partner owner is required');owners.set(ownerId,owner);int32(own(owner,'level'));}
  if(name==='KFightPartner'){validateNativePartnerState(partner);if(partner.controlWord!==word)throw new TypeError('Partner runtime profile must alias player runtime profile');if(partner.npc!==null){const npcId=partner.npc.id;if(npcs.has(npcId)&&npcs.get(npcId)!==partner.npc)throw new TypeError('Canonical native NPC snapshot is required');npcs.set(npcId,partner.npc);}}
 }
 int32(own(controller,'currentIndex'));int32(own(controller,'callOut'));
 const entries=own(controller,'entries');if(!Array.isArray(entries)||entries.length>4096)throw new TypeError('Partner vector must reference the owned pool');for(let i=0;i<entries.length;i++){const p=own(entries,String(i));if(p!==null&&!pool.includes(p))throw new TypeError('Partner vector must reference the owned pool');}
 return{...identity,word,pool,controller};
}
function binding(state,teamField='teamEnabled',rngState=state){
 const initial=validate(state,teamField,rngState),rows=initial.pool.map(p=>({p,id:p.id,name:p.className,owner:p.owner,ownerId:p.owner?.id??null,npc:p.className==='KFightPartner'?p.npc:null,npcId:p.npc?.id??null}));
 return(value=state,runtime=rngState)=>{const actual=validate(value,teamField,runtime),detached=value!==state;
  if(actual.id!==initial.id||actual.npc!==initial.npc||actual.word!==initial.word||actual.pool.length!==rows.length||!detached&&(actual.pool!==initial.pool||actual.controller!==initial.controller))throw new TypeError('Replaced owned self award context');
  rows.forEach((row,index)=>{const p=actual.pool[index];if(p.id!==row.id||p.className!==row.name||!detached&&(p!==row.p||p.owner!==row.owner)||p.owner?.id!==row.ownerId&&!(p.owner===null&&row.ownerId===null)||row.owner===state&&p.owner!==value||p.className==='KFightPartner'&&(p.npc!==null&&p.npc.id!==row.npcId||!detached&&p.npc!==row.npc&&p.npc!==null))throw new TypeError('Replaced owned self award partner');});
 };
}
const copy=state=>{validate(state);return structuredClone(state);};
export {validate as validateNativeSelfAwardState,binding as bindNativeSelfAwardState};

export function* nativeSelfAwardSteps(state,experience,targetLevel,tables,teamField='teamEnabled',rngState=state){
 experience=int32(experience);targetLevel=int32(targetLevel);const stable=binding(state,teamField,rngState);
 const finish=(accepted,playerExp=0,partnerExp=0)=>({state,accepted,playerExp,partnerExp});
 if(!nativeSelfExpGate(experience,state.action,state.fightMode))return finish(false);
 const playerBase=nativePlayerExpByLevel(experience,state.level,targetLevel);
 function* execute(generator,source,target=state){let reply;try{for(;;){const next=generator.next(reply);reply=undefined;if(next.done)return next.value;const event=next.value;if(!event||event.state!==target)throw new TypeError('Operation must retain owned self award draft');
   reply=yield{...event,source,root:state};stable();
  }}finally{generator.return();}}
 const skill=nativeSkill120ExpSteps(state,nativeSkill120Exp(playerBase,state.skillExpBonus));let skillReply;
 try{for(;;){const next=skill.next(skillReply);skillReply=undefined;if(next.done)break;const event=next.value;if(event.state!==state)throw new TypeError('Skill wrapper must retain owned player draft');
  if(event.kind==='skillExp'){if(event.magicType!==73||event.flags!==0||event.percentage!==0)throw new TypeError('Unexpected native skill120 dispatch');yield* execute(nativeSkillExpSteps(state,event.skillId,event.experience,event.flags,event.percentage,'level'),'skill');}
  else if(event.kind==='skillTaskSync'){skillReply=yield{...event,source:'skill',root:state};stable();}else throw new TypeError('Unknown skill wrapper operation');
 }}finally{skill.return();}
 stable();const controller=state.partnerController,index=controller.currentIndex;
 const selected=index>=0&&index<controller.entries.length?controller.entries[index]:null;
 let partnerBase=0;
 if(selected!==null&&controller.callOut!==0&&selected.className==='KFightPartner'&&selected.npc!==null){
  const ownerLevel=selected.owner===null?selected.npc.level:selected.owner.level;
  partnerBase=nativePartnerExpByLevel(experience,ownerLevel,selected.npc.level,targetLevel,state.controlWord);
 }
 // Treatment is computed now, after skill callbacks. Time classifier is a later
 // native call and remains required; bit4 here only defers that separate stage.
 const draw=bound=>{const next=nativeRandomStep(rngState.rngSeed,bound);rngState.rngSeed=next.seed;return next.roll;};
 const treated=nativeExpTreatment(playerBase,partnerBase,{botEnabled:state.botEnabled,botStarted:state.botStarted,botMode:state.botMode,percent:state.percent,points:state.points,worldFlags:4},draw);
 let playerExp=treated.playerExp;const partnerExp=treated.partnerExp;
 if((state.worldFlags&4)===0){const time=int32(yield{kind:'resolveLimitTimeState',source:'self',root:state,state});stable();if(time===1)playerExp=Math.trunc(playerExp/2)|0;else if(time===2)playerExp=0;}
 yield* execute(nativeDirectAwardSteps(state,BigInt(playerExp),tables?.player,teamField),'direct');
 // Native uses the captured partner pointer, not a new current selection.
 if(partnerExp>0&&selected!==null&&selected.className==='KFightPartner')yield* execute(nativePartnerExpSteps(selected,partnerExp,0,tables?.partner),'partner',selected);
 stable();return finish(true,playerExp,partnerExp);
}
function budget(options){
 if(!options||typeof options!=='object'||Array.isArray(options))throw new RangeError('Own self award budget is required');const fields=Object.getOwnPropertyDescriptors(options);
 for(const key of Reflect.ownKeys(fields))if(key!=='maxOperations'||!Object.hasOwn(fields[key],'value'))throw new RangeError('Own self award budget is required');
 const value=fields.maxOperations?.value??256;if(!Number.isInteger(value)||value<1||value>4096)throw new RangeError('Self award budget1..4096 is required');return value;
}
function acknowledge(reply,operationId){
 if(!reply||typeof reply!=='object'||Array.isArray(reply))throw new TypeError('Matching explicit self award ACK is required');const fields=Object.getOwnPropertyDescriptors(reply);
 if(fields.operationId?.value!==operationId||fields.handled?.value!==true||Reflect.ownKeys(fields).some(key=>!['operationId','handled','value'].includes(key)||!Object.hasOwn(fields[key],'value')))throw new TypeError('Matching explicit self award ACK is required');return fields.value?.value;
}
export function* nativeSelfAwardFlow(input,experience,targetLevel,tables,options={}){
 const limit=budget(options),state=copy(input),stable=binding(state),id=crypto.randomUUID(),inner=nativeSelfAwardSteps(state,experience,targetLevel,tables);let count=0,reply;
 try{for(;;){const next=inner.next(reply);reply=undefined;if(next.done){if(next.value.state!==state)throw new TypeError('Self award must retain owned root');const detached=copy(state);stable(detached);return{...next.value,state:detached};}
  const event=next.value;if(!HANDLERS.has(event.kind)||event.root!==state)throw new TypeError('Unknown owned self award operation');if(++count>limit)throw new RangeError('Self award operation budget exhausted');
  const operationId=`${id}:${count}`,operation={...event,operationId},expected=Object.entries(operation);const response=yield operation,fields=Object.getOwnPropertyDescriptors(operation);
  if(Reflect.ownKeys(fields).length!==expected.length||expected.some(([key,value])=>!fields[key]||!Object.hasOwn(fields[key],'value')||!Object.is(fields[key].value,value)))throw new TypeError('Replaced owned self award operation');reply=acknowledge(response,operationId);
 }}finally{inner.return();}
}
export async function evaluateNativeSelfAward(input,experience,targetLevel,tables,handlers={},options={}){
 if(!handlers||typeof handlers!=='object'||Array.isArray(handlers))throw new TypeError('Own self award handlers are required');const dispatch=new Map();
 for(const [key,field] of Object.entries(Object.getOwnPropertyDescriptors(handlers))){if(!HANDLERS.has(key)||!Object.hasOwn(field,'value')||typeof field.value!=='function')throw new TypeError('Own self award handlers are required');dispatch.set(key,field.value);}
 const flow=nativeSelfAwardFlow(input,experience,targetLevel,tables,options);let reply;
 try{for(;;){const next=flow.next(reply);reply=undefined;if(next.done)return next.value;const event=next.value,handler=dispatch.get(event.kind);if(!handler)throw new TypeError(`Missing native self award handler: ${event.kind}`);const value=await handler(event);reply={operationId:event.operationId,handled:true,value};}}finally{flow.return();}
}
