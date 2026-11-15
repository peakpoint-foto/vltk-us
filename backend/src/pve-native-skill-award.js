// Internal evaluation only: no persistence, delivery or durable action/death receipt.
import {nativeSkill120ExpSteps} from './pve-native-secondary-exp.js';
import {nativeSkillExpSteps} from './pve-native-skill-exp.js';

const HANDLERS=new Set(['skillTaskSync','resolveSkill','updateSkillAddition','castPassiveSkill','removeSkillState','skillLevelScript','findPartner','skillSync','skillLevelNotice']);
const budget=options=>{
 if(!options||typeof options!=='object'||Array.isArray(options)||Object.keys(options).some(key=>key!=='maxOperations'))throw new RangeError('Owned skill operation budget is required');
 const value=options.maxOperations??128;
 if(!Number.isInteger(value)||value<1||value>4096)throw new RangeError('Owned skill operation budget1..4096 is required');
 return value;
};
const acknowledge=(response,operationId)=>{
 if(!response||typeof response!=='object'||Array.isArray(response))throw new TypeError('Matching explicit skill operation ACK is required');
 const fields=Object.getOwnPropertyDescriptors(response);
 if(!fields.operationId||!fields.handled||fields.operationId.value!==operationId||fields.handled.value!==true||Object.keys(fields).some(key=>!['operationId','handled','value'].includes(key)||!Object.hasOwn(fields[key],'value')))throw new TypeError('Matching explicit skill operation ACK is required');
 return fields.value?.value;
};
export function* nativeSkillAwardFlow(input,experience,options={}){
 const maximum=budget(options),state=structuredClone(input),flowId=crypto.randomUUID();
 let operations=0,skillChanged=false;
 function* execute(generator,isWrapper){
  let reply;
  try{
   for(;;){
    const next=generator.next(reply);reply=undefined;
    if(next.done){if(!next.value||next.value.state!==state)throw new TypeError('Skill flow must retain the owned draft');return next.value;}
    const event=next.value;
    if(!event||event.state!==state)throw new TypeError('Skill operation must retain the owned draft');
    if(isWrapper&&event.kind==='skillExp'){
     if(event.magicType!==73||event.flags!==0||event.percentage!==0)throw new TypeError('Unexpected native120skill dispatch');
     const result=yield* execute(nativeSkillExpSteps(state,event.skillId,event.experience,event.flags,event.percentage),false);
     if(typeof result.changed!=='boolean')throw new TypeError('Native skill notice result is required');
     skillChanged=result.changed;
    }else{
     if((isWrapper&&event.kind!=='skillTaskSync')||!HANDLERS.has(event.kind))throw new TypeError('Unknown native skill operation handler');
     if(++operations>maximum)throw new RangeError('Native skill operation budget exhausted');
     const operationId=`${flowId}:${operations}`;
     const operation={...event,operationId},expected=Object.entries(operation);
     const response=yield operation;
     const actual=Object.getOwnPropertyDescriptors(operation);
     if(Object.keys(actual).length!==expected.length||expected.some(([key,value])=>!actual[key]||!Object.hasOwn(actual[key],'value')||!Object.is(actual[key].value,value)))throw new TypeError('Replaced owned skill operation draft or arguments');
     reply=acknowledge(response,operationId);
    }
   }
  }finally{generator.return();}
 }
 const result=yield* execute(nativeSkill120ExpSteps(state,experience),true);
 if(typeof result.accepted!=='boolean')throw new TypeError('Native skill wrapper result is required');
 // Handler-held references must not be able to alter the result after evaluation.
 return {state:structuredClone(state),accepted:result.accepted,skillChanged};
}
export async function evaluateNativeSkillAward(input,experience,handlers={},options={}){
 if(!handlers||typeof handlers!=='object'||Array.isArray(handlers))throw new TypeError('Own native skill operation handlers are required');
 const dispatch=new Map();
 for(const [key,field] of Object.entries(Object.getOwnPropertyDescriptors(handlers))){
  if(!HANDLERS.has(key)||!Object.hasOwn(field,'value')||typeof field.value!=='function')throw new TypeError('Own native skill operation handlers are required');
  dispatch.set(key,field.value);
 }
 const flow=nativeSkillAwardFlow(input,experience,options);let reply;
 try{
  for(;;){
   const next=flow.next(reply);reply=undefined;if(next.done)return next.value;
   const event=next.value;
   const handler=dispatch.get(event.kind);if(!handler)throw new TypeError(`Missing native skill operation handler: ${event.kind}`);
   const value=await handler(event);
   reply={operationId:event.operationId,handled:true,value};
  }
 }finally{flow.return();}
}
