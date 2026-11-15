// Internal multi-recipient evaluation. No delivery, persistence or death receipt.
import {nativeTeamExpSteps} from './pve-native-team-exp.js';
import {nativeLeadExpSteps} from './pve-native-secondary-exp.js';
import {nativeSelfAwardSteps,validateNativeSelfAwardState,bindNativeSelfAwardState} from './pve-native-self-award.js';
import {assertNativeDraftData} from './pve-native-direct-award.js';
const HANDLERS=new Set(['skillTaskSync','resolveSkill','updateSkillAddition','castPassiveSkill','removeSkillState','skillLevelScript','findPartner','skillSync','skillLevelNotice','experienceSync','updateCurrentData','setPhysicalDamage','syncLevel','teamLevel','tongLevel','levelScript','passiveTransLife','partnerInfo','resetPartnerAttributes','recalculatePartnerStates','partnerLevelScript','partnerBroadcastLevel','partnerLevelObservers','resolveLimitTimeState','leadSync']);
const own=(object,key)=>{const field=object&&Object.getOwnPropertyDescriptor(object,key);if(!field||!Object.hasOwn(field,'value'))throw new TypeError('Own native team award data is required');return field.value;};
const int32=value=>{if(!Number.isInteger(value)||value< -2147483648||value>2147483647)throw new RangeError('Native team award int32 is required');return value;};
const uint32=value=>{if(!Number.isInteger(value)||value<0||value>4294967295)throw new RangeError('Native team award uint32 is required');return value;};
function rows(scene,key,maximum,lower,upper){
 const list=own(scene,key);if(!Array.isArray(list)||list.length>maximum)throw new TypeError('Bounded native team award rows are required');const ids=new Map();
 for(let i=0;i<list.length;i++){const row=own(list,String(i)),id=int32(own(row,'id'));if(id<lower||id>upper||ids.has(id))throw new TypeError('Unique native scene identity is required');ids.set(id,row);}return{list,ids};
}
function storageOwnership(){
 const claims=new WeakMap();
 const claim=(value,owner,key)=>{if(value===null||typeof value!=='object')return;const previous=claims.get(value);if(previous&&(previous.owner!==owner||previous.key!==key))throw new TypeError('Native actor-local mutable storage cannot alias');claims.set(value,{owner,key});};
 const assets=(root,owner,key)=>{const pending=[[root,[key]]],seen=new WeakSet();while(pending.length){const [value,path]=pending.pop();if(value===null||typeof value!=='object')continue;claim(value,owner,JSON.stringify(path));if(seen.has(value))continue;seen.add(value);for(const [field,item] of Object.entries(value))pending.push([item,[...path,field]]);}};
 return{claim,assets};
}
function validate(scene){
 assertNativeDraftData(scene);uint32(own(scene,'rngSeed'));const word=int32(own(scene,'controlWord'));
 const players=rows(scene,'players',27,1,1199),teams=rows(scene,'teams',3,0,1199),worlds=rows(scene,'worlds',3,0,2147483647),partners=new Map(),npcs=new Map(),storage=storageOwnership();
 for(const p of players.list){if(Object.hasOwn(p,'rngSeed')||Object.hasOwn(p,'teamEnabled'))throw new TypeError('One canonical scene RNG and player teamFlag are required');
  validateNativeSelfAwardState(p,'teamFlag',scene);if(p.controlWord!==word)throw new TypeError('Owned scene runtime profile changed');
  if(npcs.has(p.npcIndex)&&npcs.get(p.npcIndex)!==p)throw new TypeError('Canonical scene NPC identity is required');npcs.set(p.npcIndex,p);
  for(const key of ['teamFlag','teamId','subworld','regionIndex','mapX','mapY','offX','offY'])int32(own(p,key));
  if(p.teamFlag!==0&&!teams.ids.has(p.teamId)||!worlds.ids.has(p.subworld))throw new TypeError('Incomplete owned team/world context');
  const lead=own(p,'leadership');uint32(own(lead,'level'));uint32(own(lead,'experience'));if(Object.hasOwn(lead,'action'))throw new TypeError('Leadership must read the canonical actor action');
  for(const key of ['leadership','skills','lifeMax','manaMax','resistance','resistanceBaseline','resistanceMax','currentResistanceMax','points','partnerPool','partnerController'])storage.claim(p[key],p,key);
  for(let i=0;i<80;i++)storage.claim(p.skills[i],p,`skill:${i}`);storage.claim(p.partnerController.entries,p,'partnerEntries');
  for(const key of ['bag','equip'])if(Object.hasOwn(p,key))storage.assets(p[key],p,key);
 }
 for(const p of players.list)for(const partner of p.partnerPool){
  if(partners.has(partner.id)&&partners.get(partner.id)!==partner)throw new TypeError('Canonical scene partner identity is required');partners.set(partner.id,partner);
  if(partner.owner!==null&&players.ids.get(partner.owner.id)!==partner.owner)throw new TypeError('Partner owner must alias canonical scene player');
  if(partner.className==='KFightPartner'){storage.claim(partner.attrs,partner,'attrs');storage.claim(partner.growth,partner,'growth');}
  if(partner.className==='KFightPartner'&&partner.npc!==null){const npc=partner.npc;if(npcs.has(npc.id)&&npcs.get(npc.id)!==npc)throw new TypeError('Canonical scene NPC identity is required');npcs.set(npc.id,npc);for(const key of ['physicalDamage','baseResists','yinResists'])storage.claim(npc[key],npc,key);storage.claim(npc.physicalDamage.values,npc,'physicalDamageValues');}
 }
 for(const team of teams.list){const captain=int32(own(team,'captain')),count=int32(own(team,'memberCount')),members=own(team,'members');if(!players.ids.has(captain)||count<0||count>7||!Array.isArray(members)||members.length!==7)throw new TypeError('Complete native team slots are required');const seen=new Set([captain]);
  storage.claim(members,team,'members');
  for(let i=0;i<7;i++){const id=int32(own(members,String(i)));if(id===-1)continue;if(!players.ids.has(id)||seen.has(id))throw new TypeError('Canonical native team member is required');seen.add(id);}
 }
 for(const world of worlds.list){const count=int32(own(world,'regionCount')),regions=own(world,'regions');int32(own(world,'cellWidth'));int32(own(world,'cellHeight'));if(count<0||count>4096||!Array.isArray(regions)||regions.length<count||regions.length>4096)throw new TypeError('Complete native world region rows are required');
  for(let i=0;i<regions.length;i++){const region=own(regions,String(i));int32(own(region,'originX'));int32(own(region,'originY'));}
 }
 return{players,teams,worlds,word,npcs,partners,storage};
}
function binding(scene){
 const initial=validate(scene),collections=['players','teams','worlds'].map(key=>({key,list:initial[key].list,rows:initial[key].list.map(row=>({row,id:row.id}))}));
 const actors=initial.players.list.map(p=>({p,lead:p.leadership,guard:bindNativeSelfAwardState(p,'teamFlag',scene)}));
 return(value=scene)=>{const current=validate(value),detached=value!==scene;if(current.word!==initial.word)throw new TypeError('Replaced scene runtime profile');
  for(const collection of collections){const list=current[collection.key].list;if(list.length!==collection.rows.length||!detached&&list!==collection.list)throw new TypeError('Replaced owned scene collection');collection.rows.forEach((row,index)=>{if(list[index].id!==row.id||!detached&&list[index]!==row.row)throw new TypeError('Replaced owned scene row');});}
  actors.forEach((actor,index)=>{const p=current.players.list[index];if(!detached&&p.leadership!==actor.lead)throw new TypeError('Replaced owned leadership fields');actor.guard(p,value);});
 };
}
export {validate as validateNativeTeamAwardScene,binding as bindNativeTeamAwardScene};
export const NATIVE_TEAM_AWARD_KINDS=Object.freeze([...HANDLERS]);
export function* nativeTeamAwardSteps(scene,receiverId,experience,targetLevel,attacker,tables){
 const stable=binding(scene),team=nativeTeamExpSteps(scene,receiverId,experience,targetLevel,attacker,tables?.player),dispatches=[];
 function* execute(inner,player,source){let reply;try{for(;;){const next=inner.next(reply);reply=undefined;if(next.done)return next.value;const event=next.value;
   if(!event||source==='self'&&event.root!==player||source==='lead'&&event.state!==player.leadership)throw new TypeError('Operation must retain owned team recipient');
   reply=yield{...event,source:source==='lead'?'lead':event.source,root:player,player:player.id,scene};stable();
  }}finally{inner.return();}}
 try{for(;;){const next=team.next();if(next.done){if(next.value!==scene)throw new TypeError('Team flow must retain owned scene');stable();return{state:scene,dispatches};}
  const event=next.value;if(!event||event.state!==scene||!['selfExp','leadExp'].includes(event.kind))throw new TypeError('Unexpected native team award dispatch');const {state,...call}=event;dispatches.push(call);
  const player=scene.players.find(p=>p.id===event.player);if(!player)throw new TypeError('Missing canonical team recipient');
  if(event.kind==='selfExp'){const result=yield* execute(nativeSelfAwardSteps(player,event.experience,event.targetLevel,tables,'teamFlag',scene),player,'self');if(result.state!==player)throw new TypeError('Self award must retain owned recipient');}
  else{const result=yield* execute(nativeLeadExpSteps(player.leadership,event.experience,tables?.lead,player),player,'lead');if(result!==player.leadership)throw new TypeError('Lead award must retain owned recipient');}
  stable();
 }}finally{team.return();}
}
function budget(options){
 if(!options||typeof options!=='object'||Array.isArray(options))throw new RangeError('Own team award budget is required');const fields=Object.getOwnPropertyDescriptors(options);for(const key of Reflect.ownKeys(fields))if(key!=='maxOperations'||!Object.hasOwn(fields[key],'value'))throw new RangeError('Own team award budget is required');
 const value=fields.maxOperations?.value??1024;if(!Number.isInteger(value)||value<1||value>4096)throw new RangeError('Team award budget1..4096 is required');return value;
}
function acknowledge(reply,operationId){
 if(!reply||typeof reply!=='object'||Array.isArray(reply))throw new TypeError('Matching explicit team award ACK is required');const fields=Object.getOwnPropertyDescriptors(reply);
 if(fields.operationId?.value!==operationId||fields.handled?.value!==true||Reflect.ownKeys(fields).some(key=>!['operationId','handled','value'].includes(key)||!Object.hasOwn(fields[key],'value')))throw new TypeError('Matching explicit team award ACK is required');return fields.value?.value;
}
export function* nativeTeamAwardFlow(input,receiverId,experience,targetLevel,attacker,tables,options={}){
 const limit=budget(options);validate(input);const scene=structuredClone(input),stable=binding(scene),id=crypto.randomUUID(),inner=nativeTeamAwardSteps(scene,receiverId,experience,targetLevel,attacker,tables);let reply,count=0;
 try{for(;;){const next=inner.next(reply);reply=undefined;if(next.done){if(next.value.state!==scene)throw new TypeError('Team award must retain owned scene');validate(scene);const detached=structuredClone(scene);stable(detached);return{...next.value,state:detached};}
  const event=next.value;if(!HANDLERS.has(event.kind)||event.scene!==scene)throw new TypeError('Unknown owned team award operation');if(++count>limit)throw new RangeError('Team award operation budget exhausted');
  const operationId=`${id}:${count}`,operation={...event,operationId},expected=Object.entries(operation),response=yield operation,fields=Object.getOwnPropertyDescriptors(operation);
  if(Reflect.ownKeys(fields).length!==expected.length||expected.some(([key,value])=>!fields[key]||!Object.hasOwn(fields[key],'value')||!Object.is(fields[key].value,value)))throw new TypeError('Replaced owned team award operation');reply=acknowledge(response,operationId);
 }}finally{inner.return();}
}
export async function evaluateNativeTeamAward(input,receiverId,experience,targetLevel,attacker,tables,handlers={},options={}){
 if(!handlers||typeof handlers!=='object'||Array.isArray(handlers))throw new TypeError('Own team award handlers are required');const dispatch=new Map();for(const key of Reflect.ownKeys(handlers)){const field=Object.getOwnPropertyDescriptor(handlers,key);if(!HANDLERS.has(key)||!Object.hasOwn(field,'value')||typeof field.value!=='function')throw new TypeError('Own team award handlers are required');dispatch.set(key,field.value);}
 const flow=nativeTeamAwardFlow(input,receiverId,experience,targetLevel,attacker,tables,options);let reply;
 try{for(;;){const next=flow.next(reply);reply=undefined;if(next.done)return next.value;const event=next.value,handler=dispatch.get(event.kind);if(!handler)throw new TypeError(`Missing native team award handler: ${event.kind}`);const value=await handler(event);reply={operationId:event.operationId,handled:true,value};}}finally{flow.return();}
}
