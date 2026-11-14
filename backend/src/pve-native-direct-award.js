// Internal evaluation only. Handlers stage effects; no delivery or commit here.
import {nativeDirectExpTransition} from './pve-native-direct-exp.js';
import {nativeLevelUpSteps} from './pve-native-level-up.js';

const HANDLERS=new Set(['experienceSync','updateCurrentData','setPhysicalDamage','syncLevel','teamLevel','tongLevel','levelScript','passiveTransLife']);
const own=(object,key)=>{const field=object&&Object.getOwnPropertyDescriptor(object,key);if(!field||!Object.hasOwn(field,'value'))throw new TypeError('Own native direct award data is required');return field.value;};
const int32=value=>{if(!Number.isInteger(value)||value< -2147483648||value>2147483647)throw new RangeError('Native direct award int32 is required');return value;};
const int64=value=>{if(typeof value!=='bigint'||value< -9223372036854775808n||value>9223372036854775807n)throw new RangeError('Native direct award signed64 is required');return value;};
function dataGraph(root){
 const pending=[root],seen=new WeakSet();let count=0;
 while(pending.length){const value=pending.pop();if(value===null||typeof value!=='object'){if(typeof value==='function'||typeof value==='symbol')throw new TypeError('Owned direct award plain data is required');continue;}
  if(seen.has(value))continue;seen.add(value);const prototype=Object.getPrototypeOf(value);if(prototype!==Object.prototype&&prototype!==Array.prototype&&prototype!==null)throw new TypeError('Owned direct award plain data is required');
  for(const field of Object.values(Object.getOwnPropertyDescriptors(value))){if(++count>100000)throw new RangeError('Direct award data budget exhausted');if(!Object.hasOwn(field,'value'))throw new TypeError('Own direct award data fields are required');pending.push(field.value);}
 }
}
const copy=state=>{dataGraph(state);return structuredClone(state);};
function validate(state,teamField='teamEnabled'){
 if(teamField!=='teamEnabled'&&teamField!=='teamFlag')throw new TypeError('Explicit native team flag field is required');
 dataGraph(state);
 const id=int32(own(state,'id')),npc=int32(own(state,'npcIndex'));if(id<1||id>1199||npc<1)throw new RangeError('Owned native player/NPC identity is required');
 for(const key of ['experience','nextLevelExp'])int64(own(state,key));
 for(const key of ['level','attributePoints','skillPoints','rebirth','series','sex','baseLife','baseMana','baseStamina','staminaMax','staminaSitAdd','staminaSitRate','rebirthResistanceFloor','camp','life','mana','stamina',teamField,'tongEnabled'])int32(own(state,key));
 if(state.rebirth<0||state.rebirth>255)throw new RangeError('Native rebirth byte is required');
 for(const [key,size] of [['lifeMax',2],['manaMax',2],['resistance',5],['resistanceBaseline',5],['resistanceMax',5],['currentResistanceMax',5]]){const values=own(state,key);if(!Array.isArray(values)||values.length!==size)throw new RangeError('Native direct award word array is required');for(let i=0;i<size;i++)int32(own(values,String(i)));}
 return {id,npc};
}
export {validate as validateNativeDirectAwardState,dataGraph as assertNativeDraftData};
function binding(state,teamField='teamEnabled'){
 const expected=validate(state,teamField);
 return(value=state)=>{const actual=validate(value,teamField);if(actual.id!==expected.id||actual.npc!==expected.npc)throw new TypeError('Replaced owned direct award player or NPC');};
}
// Mutable Steps are for exclusive, uncommitted drafts used by native orchestration.
export function* nativeDirectAwardSteps(state,delta,table,teamField='teamEnabled'){
 const stable=binding(state,teamField),transition=nativeDirectExpTransition(state,delta);
 const finish=()=>({state,ignored:transition.ignored,levelUp:transition.levelUp,synced:transition.sync});
 if(transition.ignored)return finish();state.experience=transition.experience;
 if(transition.levelUp){
  const inner=nativeLevelUpSteps(state,1,table,teamField);
  try{for(;;){const next=inner.next();if(next.done){if(next.value!==state)throw new TypeError('Level flow must retain owned draft');break;}yield next.value;stable();}}finally{inner.return();}
 }else{yield{kind:'experienceSync',opcode:198,length:9,experience:state.experience,state};stable();}
 stable();return finish();
}
function maximum(options){
 if(!options||typeof options!=='object'||Array.isArray(options))throw new RangeError('Own direct operation budget is required');
 const fields=Object.getOwnPropertyDescriptors(options);for(const key of Reflect.ownKeys(fields))if(key!=='maxOperations'||!Object.hasOwn(fields[key],'value'))throw new RangeError('Own direct operation budget is required');
 const value=fields.maxOperations?.value??128;if(!Number.isInteger(value)||value<1||value>4096)throw new RangeError('Direct operation budget1..4096 is required');return value;
}
function acknowledge(response,operationId){
 if(!response||typeof response!=='object'||Array.isArray(response))throw new TypeError('Matching explicit direct operation ACK is required');
 const fields=Object.getOwnPropertyDescriptors(response);
 if(!fields.operationId||!fields.handled||fields.operationId.value!==operationId||fields.handled.value!==true||Reflect.ownKeys(fields).some(key=>!['operationId','handled','value'].includes(key)||!Object.hasOwn(fields[key],'value')))throw new TypeError('Matching explicit direct operation ACK is required');
}
export function* nativeDirectAwardFlow(input,delta,table,options={}){
 const limit=maximum(options),state=copy(input),stable=binding(state),flowId=crypto.randomUUID(),inner=nativeDirectAwardSteps(state,delta,table);let count=0;
 try{for(;;){const next=inner.next();if(next.done){const result=next.value;if(result.state!==state)throw new TypeError('Direct flow must retain owned draft');const detached=copy(state);stable(detached);return{...result,state:detached};}
  const event=next.value;if(!event||event.state!==state||!HANDLERS.has(event.kind))throw new TypeError('Unknown owned direct operation');
  if(++count>limit)throw new RangeError('Direct operation budget exhausted');const operationId=`${flowId}:${count}`,operation={...event,operationId},expected=Object.entries(operation);
  const reply=yield operation,actual=Object.getOwnPropertyDescriptors(operation);
  if(Reflect.ownKeys(actual).length!==expected.length||expected.some(([key,value])=>!actual[key]||!Object.hasOwn(actual[key],'value')||!Object.is(actual[key].value,value)))throw new TypeError('Replaced owned direct operation draft or arguments');
  acknowledge(reply,operationId);
 }}finally{inner.return();}
}
export async function evaluateNativeDirectAward(input,delta,table,handlers={},options={}){
 if(!handlers||typeof handlers!=='object'||Array.isArray(handlers))throw new TypeError('Own direct operation handlers are required');
 const dispatch=new Map();for(const [key,field] of Object.entries(Object.getOwnPropertyDescriptors(handlers))){if(!HANDLERS.has(key)||!Object.hasOwn(field,'value')||typeof field.value!=='function')throw new TypeError('Own direct operation handlers are required');dispatch.set(key,field.value);}
 const flow=nativeDirectAwardFlow(input,delta,table,options);let reply;
 try{for(;;){const next=flow.next(reply);reply=undefined;if(next.done)return next.value;const event=next.value,handler=dispatch.get(event.kind);if(!handler)throw new TypeError(`Missing native direct operation handler: ${event.kind}`);await handler(event);reply={operationId:event.operationId,handled:true};}}finally{flow.return();}
}
