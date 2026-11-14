// Internal native skill drafts. All yielded definition/effect/script operations are required.
const int32=value=>{if(!Number.isInteger(value)||value< -2147483648||value>2147483647)throw new RangeError('Native skill int32 is required');return value|0;};
const uint32=value=>{if(!Number.isInteger(value)||value<0||value>4294967295)throw new RangeError('Native skill uint32 is required');return value>>>0;};
const uint16=value=>{value=uint32(value);if(value>65535)throw new RangeError('Native skill uint16 is required');return value;};
const validId=id=>((int32(id)-1)>>>0)<=1998;
const percentValue=(experience,threshold)=>{experience=int32(experience);threshold=uint32(threshold);return (experience>>>0)>=threshold?1024:Number(BigInt.asUintN(16,(BigInt(experience)*1024n)/BigInt(threshold)));};
export function nativeSkillExpPercent(experience,threshold){experience=int32(experience);return experience<=0?0:percentValue(experience,threshold);}
export function nativeSkillExpDelta(threshold,amount,percentage){threshold=uint32(threshold);amount=int32(amount);percentage=int32(percentage);return percentage!==0?Number(BigInt.asIntN(32,BigInt(threshold)*BigInt(amount)/10000n)):amount;}
export function nativeSkillExpTransition(experience,amount,threshold){
 experience=int32(experience);amount=int32(amount);threshold=uint32(threshold);
 let candidate=(experience+amount)|0;
 if(candidate<0&&amount>=0)return {experience:threshold|0,reached:true};
 if(candidate<0)candidate=0;
 const reached=candidate>=(threshold|0);
 return {experience:reached?threshold|0:candidate,reached};
}
function frame(state,index,levelField='npcLevel'){
 const skills=state.skills;if(!Array.isArray(skills)||skills.length!==80)throw new TypeError('Owned80slot native skill list is required');
 const slot=skills[index];if(!slot)throw new TypeError('Missing owned skill slot');
 const id=int32(slot.id),npc=int32(state.npcIndex),kind=int32(state.npcKind),owner=state.owner,ownerId=owner?int32(owner.id):null;
 if(owner&&(ownerId<1||ownerId>1199))throw new RangeError('Owned native player index1..1199 is required');
 const stable=()=>{
  if(state.skills!==skills||skills.length!==80||skills[index]!==slot||int32(slot.id)!==id||int32(state.npcIndex)!==npc||int32(state.npcKind)!==kind||state.owner!==owner||(owner&&int32(owner.id)!==ownerId))throw new TypeError('Replaced owned native skill context');
  int32(slot.level);int32(slot.currentLevel);int32(slot.experience);if(owner)int32(owner.skillPoints);
 };
 function* operation(event){stable();const response=yield {...event,state};stable();return response;}
 function* resolve(skillId,level){
  const response=yield* operation({kind:'resolveSkill',skillId,level});
  if(!response||response.skillId!==skillId||response.level!==level||!Object.hasOwn(response,'definition')||(response.definition!==null&&(typeof response.definition!=='object'||Array.isArray(response.definition))))throw new TypeError('Owned matching skill definition reply is required');
  return response.definition;
 }
 return {state,slot,operation,resolve,stable,npcLevel:()=>int32(state[levelField]),owner:(kind===1||kind===2)?owner:null};
}
function* percent(context){
 const {slot,resolve}=context;if(int32(slot.experience)<=0||!validId(slot.id)||int32(slot.level)<=0||slot.level>63)return 0;
 const definition=yield* resolve(slot.id,slot.level);if(!definition||int32(definition.expSkill)===0)return 0;
 return percentValue(slot.experience,definition.threshold);
}
function* increase(context,index,amount){
 const {state,slot,operation,resolve}=context;amount=int32(amount);if(amount===0)return true;
 const oldCurrent=int32(slot.currentLevel),oldLevel=int32(slot.level);
 if(oldLevel===0&&amount>0)slot.currentLevel=(oldCurrent+int32(state.allSkillIncrease))|0;
 else if(((oldLevel+amount)|0)===0)slot.currentLevel=(oldCurrent-int32(state.allSkillIncrease))|0;
 slot.currentLevel=(int32(slot.currentLevel)+amount)|0;slot.level=(oldLevel+amount)|0;slot.experience=0;
 if(!validId(slot.id)||slot.currentLevel<0||slot.currentLevel>63)return false;
 const definitionLevel=slot.currentLevel===0?1:slot.currentLevel;
 const definition=yield* resolve(slot.id,definitionLevel);if(!definition)return false;
 let style=int32(definition.style);
 if((style>>>0)<=14&&((1<<style)&0x400f)!==0)yield* operation({kind:'updateSkillAddition',index,oldCurrent,newCurrent:slot.currentLevel});
 style=int32(definition.style);
 if(style===3){
  if(int32(slot.currentLevel)>0){
   if(context.npcLevel()>=uint16(definition.requiredLevel))yield* operation({kind:'castPassiveSkill',skillId:slot.id,definitionLevel,launcher:state.npcIndex,param1:-1,param2:state.npcIndex,waitTime:0,launcherType:0,force:1});
  }else yield* operation({kind:'removeSkillState',skillId:slot.id,mode:0});
 }
 return true;
}
export function* nativeIncreaseSkillLevelFlow(input,index,amount){
 index=int32(index);amount=int32(amount);const state=structuredClone(input);
 if(((index-1)>>>0)>78)return {state,ok:false};if(amount===0)return {state,ok:true};
 const context=frame(state,index),ok=yield* increase(context,index,amount);context.stable();return {state,ok};
}
export function* nativeSkillExpFlow(input,skillId,amount,flags=0,percentage=0){
 skillId=int32(skillId);amount=int32(amount);flags=int32(flags);percentage=int32(percentage);
 return yield* nativeSkillExpSteps(structuredClone(input),skillId,amount,flags,percentage);
}
// Requires an exclusively owned transaction draft; external callers use the clone flow.
export function* nativeSkillExpSteps(state,skillId,amount,flags=0,percentage=0,levelField='npcLevel'){
 if(levelField!=='npcLevel'&&levelField!=='level')throw new TypeError('Explicit native skill level field is required');
 skillId=int32(skillId);amount=int32(amount);flags=int32(flags);percentage=int32(percentage);const finish=changed=>({state,changed});
 const npc=int32(state.npcIndex);if(npc<=0||npc>=int32(state.maxNpc)||!validId(skillId))return finish(false);
 if(!Array.isArray(state.skills)||state.skills.length!==80)throw new TypeError('Owned80slot native skill list is required');
 let index=0;for(let i=1;i<80;i++)if(int32(state.skills[i]?.id)===skillId){index=i;break;}
 if(!index)return finish(false);
 const context=frame(state,index,levelField),{slot,resolve,operation,owner}=context;
 if(int32(slot.level)<=0||slot.level>63)return finish(false);
 const definition=yield* resolve(skillId,slot.level);if(!definition||int32(definition.expSkill)===0)return finish(false);
 const oldLevel=int32(slot.level),oldPercent=yield* percent(context),threshold=uint32(definition.threshold);
 amount=nativeSkillExpDelta(threshold,amount,percentage);
 if(!state.maximumLevels||!Object.hasOwn(state.maximumLevels,skillId))throw new TypeError('Owned global skill maximum is required');
 if((int32(slot.level)>>>0)<uint32(state.maximumLevels[skillId])){
  const result=nativeSkillExpTransition(slot.experience,amount,threshold);slot.experience=result.experience;
  if(result.reached){
   if((flags&1)===0)yield* increase(context,index,1);
   if(!owner)return finish(false);
   if(state.npcKind===1)yield* operation({kind:'skillLevelScript',scriptId:uint32(definition.scriptId),entry:'OnLevelUp',level:(int32(slot.level)+1)|0,argument:0});
   else if(state.npcKind===2){
    const response=yield* operation({kind:'findPartner'});if(!response)throw new TypeError('Owned partner lookup reply is required');
    const partnerIndex=int32(response.index);
    if(partnerIndex>=0)yield* operation({kind:'skillLevelScript',scriptId:uint32(definition.scriptId),entry:'OnLevelUp',level:(int32(slot.level)+1)|0,partnerIndex:(partnerIndex+1)|0,format:'dd'});
   }
  }
 }
 if(!owner)return finish(false);
 const finalPercent=yield* percent(context);
 if(int32(slot.level)!==oldLevel||((oldPercent^finalPercent)&0xfff8)!==0){
  const event={kind:'skillSync',npcKind:state.npcKind,skillId,level:slot.level,percent:finalPercent};
  if(state.npcKind===1)event.skillPoints=int32(owner.skillPoints);
  yield* operation(event);
 }
 if(int32(slot.level)!==oldLevel){yield* operation({kind:'skillLevelNotice',npcKind:state.npcKind,skillId,level:slot.level});return finish(true);}
 context.stable();return finish(false);
}
