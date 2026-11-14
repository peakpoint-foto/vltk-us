// Internal cloned field/task flows. Callback bodies and atomic grants are separate.
const int32=value=>{if(!Number.isInteger(value)||value< -2147483648||value>2147483647)throw new RangeError('Native secondary EXP int32 is required');return value|0;};
const uint32=value=>{if(!Number.isInteger(value)||value<0||value>4294967295)throw new RangeError('Native secondary EXP uint32 is required');return value>>>0;};
const row=(table,index)=>{const value=table?.rows?.[index];if(!value)throw new RangeError('Owned native leadership row is required');return value;};
export function nativeLeadLevelExp(table,level){level=int32(level);return ((level-1)>>>0)<=99?uint32(row(table,level-1).experience):0;}
export function nativeLeadMemberCount(table,level){level=int32(level);return ((level-1)>>>0)<=99?int32(row(table,level-1).members):1;}
export function nativeLeadLevel(table,experience,currentLevel=0){
 experience=uint32(experience);currentLevel=int32(currentLevel);
 if(experience===0)return 1;
 if(currentLevel>0){
  if(currentLevel>99)return 100;
  if(experience<uint32(row(table,currentLevel-1).experience))return currentLevel;
  if(experience<uint32(row(table,currentLevel).experience))return currentLevel+1;
 }
 for(let index=0;index<100;index++)if(experience<uint32(row(table,index).experience))return index+1;
 return 100;
}
export function* nativeLeadExpFlow(input,experience,table){
 experience=int32(experience);return yield* nativeLeadExpSteps(structuredClone(input),experience,table);
}
// Leadership fields and actor action may be distinct views of one owned graph.
export function* nativeLeadExpSteps(state,experience,table,actor=state){
 experience=int32(experience);const level=uint32(state.level);
 if(level>99)return state;
 const action=int32(actor.action);if(action===10||action===21||experience<=0)return state;
 state.experience=(uint32(state.experience)+experience)>>>0;
 if(state.experience>=nativeLeadLevelExp(table,level))state.level=nativeLeadLevel(table,state.experience,level);
 yield {kind:'leadSync',opcode:127,experience:state.experience,state};
 uint32(state.experience);uint32(state.level);int32(actor.action);
 return state;
}
export function nativeSkillExpDay(clock){
 if(uint32(clock?.serverStart)===0)return 0;
 return Math.floor(((int32(clock.seconds)+int32(clock.timeDelta))>>>0)/86400);
}
export function* nativeSkill120ExpFlow(input,experience){
 experience=int32(experience);return yield* nativeSkill120ExpSteps(structuredClone(input),experience);
}
// Requires an exclusively owned transaction draft; external callers use the clone flow.
export function* nativeSkill120ExpSteps(state,experience){
 experience=int32(experience);
 const finish=accepted=>({state,accepted});
 if(experience===0)return finish(false);
 const npcIndex=int32(state.npcIndex);if(npcIndex<=0||npcIndex>=int32(state.maxNpc))return finish(false);
 const skillId=uint32(state.skillId);if(((skillId-1)>>>0)>1998)return finish(false);
 const today=nativeSkillExpDay(state);let daily=uint32(state.dailyExp);
 if(uint32(state.lastDay)!==today){state.lastDay=today;state.dailyExp=0;daily=0;}
 if(experience>0){
  const cap=int32(state.maxDailyExp)>>>0;if(daily>=cap)return finish(false);
  const remaining=(cap-daily)|0;if(experience>remaining)experience=remaining;
  state.dailyExp=(daily+experience)>>>0;
 }
 const stable=()=>{if(int32(state.npcIndex)!==npcIndex)throw new TypeError('Replaced owned skill NPC');uint32(state.skillId);uint32(state.dailyExp);uint32(state.lastDay);};
 yield {kind:'skillTaskSync',task:2464,value:state.dailyExp,state};stable();
 yield {kind:'skillExp',magicType:73,skillId,experience,flags:0,percentage:0,state};stable();
 return finish(true);
}
