// Internal owned draft flow. Callbacks are staged, never delivered or committed here.
import {nativeX87Float32Add,nativeX87Float32Product,nativeX87Float32Ratio,nativeX87LinearProduct} from './pve-native-exp.js';
const int32=value=>{if(!Number.isInteger(value)||value< -2147483648||value>2147483647)throw new RangeError('Native partner int32 is required');return value|0;};
const id=value=>{value=int32(value);if(value<=0)throw new RangeError('Owned partner identity is required');return value;};
export const nativePartnerGrowth=nativeX87Float32Add;
export function nativePartnerLevelExp(table,level){
 level=int32(level);if(((level-1)>>>0)>99)return -1;
 return int32(table?.levels?.[level-1]);
}
export function nativePartnerResist(table,series,type,level,controlWord){
 series=int32(series);level=int32(level);type=int32(type);
 if(type<0||type>4)throw new RangeError('Native partner resistance type is required');
 if((series>>>0)>4||level<1||level>100)return 0;
 const pair=table?.resists?.[series]?.[type];if(!Array.isArray(pair)||pair.length!==2)throw new RangeError('Owned partner resistance table is required');
 if(pair.some(v=>typeof v!=='number'||!Number.isFinite(v)||!Object.is(Math.fround(v),v)))throw new RangeError('Owned native binary32 resistance coefficients are required');
 return nativeX87LinearProduct(1,level-1,pair[1],pair[0],controlWord);
}
export function nativePartnerRestoreRate(table,initializationControlWord){
 if(table?.restoreDivisor!==10000)throw new RangeError('Source partner restore divisor is required');
 return nativeX87Float32Ratio(int32(table.restoreNumerator),10000,initializationControlWord).stored;
}
const own=(object,key)=>{const field=object&&Object.getOwnPropertyDescriptor(object,key);if(!field||!Object.hasOwn(field,'value'))throw new TypeError('Owned native partner data fields are required');return field.value;};
// Drafts are bounded plain data graphs. Inspect descriptors before any clone/read:
// structuredClone otherwise invokes getters, including on unrelated custom fields.
function plainData(root){
 const pending=[root],seen=new WeakSet();let count=0;
 while(pending.length){
  const value=pending.pop();if(value===null||typeof value!=='object'){if(typeof value==='function'||typeof value==='symbol')throw new TypeError('Owned partner plain data is required');continue;}
  if(seen.has(value))continue;seen.add(value);
  const prototype=Object.getPrototypeOf(value);if(prototype!==Object.prototype&&prototype!==Array.prototype&&prototype!==null)throw new TypeError('Owned partner plain data is required');
  for(const field of Object.values(Object.getOwnPropertyDescriptors(value))){if(++count>100000)throw new RangeError('Owned partner data budget exhausted');if(!Object.hasOwn(field,'value'))throw new TypeError('Owned partner accessors are unsupported');pending.push(field.value);}
 }
}
function cloneData(state){plainData(state);return structuredClone(state);}
function nativeState(state){
 plainData(state);
 id(own(state,'id'));int32(own(state,'controlWord'));
 const owner=own(state,'owner');if(owner!==null)id(own(owner,'id'));
 const word=(object,key)=>int32(own(object,key));
 const floating=(object,key)=>{const value=own(object,key);if(typeof value!=='number'||!Object.is(Math.fround(value),value))throw new RangeError('Native partner binary32 field is required');};
 word(state,'currentExp');word(state,'nextLevelExp');word(state,'observerLock');
 for(const key of ['life','strength','hit','defence','speed','luck']){floating(own(state,'attrs'),key);floating(own(state,'growth'),key);}
 floating(own(state,'attrs'),'currentLuck');floating(state,'lifeRestore');floating(state,'restoreRate');
 const npc=own(state,'npc');if(npc===null)return;id(own(npc,'id'));
 for(const key of ['level','series','lifeMax','lifeMaxYin','lifeMaxYan','life','attackRating','currentAttackRating','defend','currentDefend','walkSpeed','runSpeed','currentWalkSpeed','currentRunSpeed'])word(npc,key);
 const damage=own(npc,'physicalDamage');word(damage,'type');
 for(const [object,key,size] of [[damage,'values',3],[npc,'baseResists',5],[npc,'yinResists',5]]){const values=own(object,key);if(!Array.isArray(values)||values.length!==size)throw new RangeError('Native partner word array is required');for(let i=0;i<size;i++)word(values,String(i));}
}
export {nativeState as validateNativePartnerState};
function binding(state){
 nativeState(state);
 const partner=id(state.id),npc=state.npc,npcId=npc===null?null:id(npc?.id),owner=state.owner,ownerId=owner===null?null:id(owner?.id),word=state.controlWord;
 return (missing=false,detached=null)=>{
  const value=detached??state;nativeState(value);
  if(value.id!==partner||value.controlWord!==word||!detached&&value.owner!==owner||(value.owner===null?ownerId!==null:value.owner.id!==ownerId)||!detached&&value.npc!==npc&&!(missing&&value.npc===null)||value.npc===null&&npcId!==null&&!missing||value.npc!==null&&value.npc.id!==npcId)throw new TypeError('Replaced owned partner, NPC, owner or runtime profile');
 };
}
function* levelSteps(state,table){
 if(state.npc===null||int32(state.npc.level)>99)return false;
 const stable=binding(state),npc=state.npc;
 npc.level=(npc.level+1)|0;state.currentExp=0;state.nextLevelExp=nativePartnerLevelExp(table,npc.level);
 const info=function*(width,subProtocol,value){yield{kind:'partnerInfo',width,subProtocol,value:width===2?value&65535:value>>>0,state};stable();};
 for(const [index,key] of ['life','strength','hit','defence','speed'].entries()){
  const grown=nativePartnerGrowth(state.attrs[key],state.growth[key],state.controlWord);state.attrs[key]=grown.stored;const value=grown.integer;
  if(index===0){npc.lifeMax=value;npc.lifeMaxYin=value;npc.lifeMaxYan=value;state.lifeRestore=nativeX87Float32Product(value,state.restoreRate,state.controlWord).stored;}
  if(index===1){if(!npc.physicalDamage||!Array.isArray(npc.physicalDamage.values)||npc.physicalDamage.values.length!==3)throw new RangeError('Owned native partner physical damage is required');const damage=(Math.trunc(value/5)+1)|0;npc.physicalDamage.values=[damage,0,damage];}
  if(index===2){npc.attackRating=value;npc.currentAttackRating=value;}
  if(index===3){npc.defend=value;npc.currentDefend=value;}
  if(index===4){npc.walkSpeed=value;npc.runSpeed=value;npc.currentWalkSpeed=value;npc.currentRunSpeed=value;}
  yield* info(index===0?4:2,13+index,value);
 }
 let grown=nativePartnerGrowth(state.attrs.luck,state.growth.luck,state.controlWord);state.attrs.luck=grown.stored;
 yield* info(2,18,grown.integer);
 state.attrs.currentLuck=state.attrs.luck;
 // FILD/FST/FISTP here reloads stored luck, unlike the preceding addition.
 grown=nativePartnerGrowth(state.attrs.currentLuck,0,state.controlWord);
 yield* info(2,34,grown.integer);
 if(!Array.isArray(npc.baseResists)||npc.baseResists.length!==5||!Array.isArray(npc.yinResists)||npc.yinResists.length!==5)throw new RangeError('Owned native partner resistance fields are required');
 for(let type=0;type<5;type++){const value=nativePartnerResist(table,npc.series,type,npc.level,state.controlWord);npc.baseResists[type]=value;npc.yinResists[type]=value;}
 yield{kind:'resetPartnerAttributes',flag:1,state};stable();
 yield{kind:'recalculatePartnerStates',state};stable();
 npc.life=Math.max(int32(npc.lifeMaxYin),int32(npc.lifeMaxYan));
 if(state.owner!==null){
  const index=int32(yield{kind:'findPartner',state});stable();
  if(index>=0){
   yield{kind:'partnerLevelScript',path:'\\script\\partner\\partner_levelup_server.lua',entry:'main',format:'dd',index:(index+1)|0,level:int32(npc.level),state};stable(true);
   yield{kind:'partnerBroadcastLevel',state};stable(true);
  }
 }
 if(state.npc!==null&&int32(state.observerLock)===0){
  yield{kind:'partnerLevelObservers',event:16,value:int32(state.npc.level),extra:0,state};stable(true);
 }
 return true;
}
export function* nativePartnerLevelUpFlow(input,table){
 const state=cloneData(input),stable=binding(state);yield* levelSteps(state,table);const result=cloneData(state);stable(true,result);return result;
}
export function* nativePartnerExpFlow(input,experience,stacking,table,options={}){
 experience=int32(experience);stacking=int32(stacking);partnerBudget(options);
 const state=cloneData(input),stable=binding(state),result=yield* nativePartnerExpSteps(state,experience,stacking,table,options);
 const detached=cloneData(state);stable(true,detached);return{...result,state:detached};
}
function partnerBudget(options){
 if(!options||typeof options!=='object'||Array.isArray(options)||Object.keys(options).some(k=>k!=='maxLevelCalls'))throw new RangeError('Owned partner flow budget is required');
 const maximum=options.maxLevelCalls??256;if(!Number.isInteger(maximum)||maximum<1||maximum>4096)throw new RangeError('Owned partner level budget1..4096 is required');return maximum;
}
// Requires an exclusively owned, uncommitted draft; clone API remains above.
export function* nativePartnerExpSteps(state,experience,stacking,table,options={}){
 experience=int32(experience);stacking=int32(stacking);
 const maximum=partnerBudget(options),stable=binding(state);let levelCalls=0;
 const finish=()=>({state,levelCalls});
 if(state.npc===null||int32(state.npc.level)>99&&experience>0)return finish();
 let remaining=(int32(state.currentExp)+experience)|0;state.currentExp=remaining;
 const level=function*(){if(++levelCalls>maximum)throw new RangeError('Native partner level budget exhausted');yield* levelSteps(state,table);stable(true);};
 if(stacking!==0){
  while(remaining>=int32(state.nextLevelExp)){remaining=(remaining-state.nextLevelExp)|0;yield* level();}
  state.currentExp=remaining;
 }else if(remaining>=int32(state.nextLevelExp))yield* level();
 yield{kind:'partnerInfo',width:4,subProtocol:19,value:int32(state.currentExp)>>>0,state};stable(true);
 return finish();
}
