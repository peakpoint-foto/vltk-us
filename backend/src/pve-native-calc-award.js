// Internal live CalcExp composition; no death authority, financial commit or delivery.
import {nativeContributionSnapshot} from './pve-native-contribution.js';
import {nativeNpcDistanceSquare} from './pve-native-distance.js';
import {nativeExpShareWord} from './pve-native-exp.js';
import {nativeTeamAwardSteps,validateNativeTeamAwardScene,bindNativeTeamAwardScene,NATIVE_TEAM_AWARD_KINDS} from './pve-native-team-award.js';

const KINDS=new Set(NATIVE_TEAM_AWARD_KINDS);
const own=(object,key)=>{
 const field=object&&Object.getOwnPropertyDescriptor(object,key);
 if(!field||!Object.hasOwn(field,'value'))throw new TypeError('Own native CalcExp data is required');
 return field.value;
};
const int32=value=>{
 if(!Number.isInteger(value)||value< -2147483648||value>2147483647)throw new RangeError('Native CalcExp int32 is required');
 return value;
};
const playerId=value=>{value=int32(value);if(value<1||value>1199)throw new RangeError('Owned CalcExp player identity is required');return value;};

function validate(scene){
 const base=validateNativeTeamAwardScene(scene),max=int32(own(scene,'maxNpc')),victim=own(scene,'victim');
 if(max<=0)throw new RangeError('Owned CalcExp runtime bound is required');
 const index=int32(own(victim,'index')),generation=own(victim,'generation');
 if(index<=0||index>=max||base.npcs.has(index)||!Number.isSafeInteger(generation)||generation<=0)throw new TypeError('Unique owned CalcExp victim lifetime is required');
 nativeExpShareWord(0,0,1,base.word);
 const claim=base.storage.claim;
 for(const key of ['players','teams','worlds']){
  claim(scene[key],scene,key);
  for(const row of scene[key])claim(row,row,'root');
 }
 for(const partner of base.partners.values())claim(partner,partner,'root');
 for(const p of base.players.list)if(p.maxNpc!==max)throw new TypeError('One owned CalcExp runtime bound is required');
 for(const npcIndex of base.npcs.keys())if(npcIndex<=0||npcIndex>=max)throw new TypeError('Owned CalcExp NPC index exceeds runtime bound');
 for(const world of base.worlds.list){
  claim(world.regions,world,'regions');
  for(const region of world.regions){
   claim(region,region,'root');const packed=own(region,'regionId');
   if(!Number.isInteger(packed)||packed<0||packed>4294967295)throw new RangeError('Owned packed region DWORD is required');
  }
 }
 claim(victim,victim,'root');
 for(const field of ['level','experience','maximumYin','maximumYan','subworld','regionIndex','mapX','mapY','offX','offY'])int32(own(victim,field));
 if(!base.worlds.ids.has(victim.subworld))throw new TypeError('Owned victim subworld is required');
 const ledger=own(victim,'contribution'),snapshot=nativeContributionSnapshot(ledger);
 if(snapshot.npcIndex!==index)throw new TypeError('CalcExp ledger victim changed');
 claim(ledger,victim,'contribution');claim(ledger.entries,victim,'contributionEntries');
 for(let slot=0;slot<3;slot++)claim(ledger.entries[slot],victim,`contribution:${slot}`);
 const inactive=own(scene,'inactivePlayers'),lookup=new Map(base.players.ids);
 if(!Array.isArray(inactive)||inactive.length>27)throw new TypeError('Bounded owned inactive CalcExp players are required');
 claim(inactive,scene,'inactivePlayers');
 for(let i=0;i<inactive.length;i++){
  const row=own(inactive,String(i)),id=playerId(own(row,'id')),flag=int32(own(row,'teamFlag')),team=int32(own(row,'teamId'));
  if(own(row,'npcIndex')!==0||lookup.has(id)||flag!==0&&team>=0&&!base.teams.ids.has(team))throw new TypeError('Unique owned inactive CalcExp player is required');
  claim(row,row,'root');lookup.set(id,row);
 }
 for(const entry of snapshot.entries)if(entry.player&&!lookup.has(entry.player))throw new TypeError('Incomplete owned CalcExp player lookup');
 return{...base,max,victim,lookup,inactive};
}

function binding(scene){
 const base=bindNativeTeamAwardScene(scene),initial=validate(scene),victim=initial.victim,ledger=victim.contribution,index=victim.index,generation=victim.generation;
 const entries=ledger.entries,slots=[...entries],inactive=initial.inactive.map(row=>({row,id:row.id}));
 return(value=scene)=>{
  base(value);const current=validate(value),detached=value!==scene,v=current.victim;
  if(current.max!==initial.max||v.index!==index||v.generation!==generation||!detached&&(v!==victim||v.contribution!==ledger||v.contribution.entries!==entries))throw new TypeError('Replaced CalcExp lifetime or runtime context');
  for(let i=0;i<3;i++)if(!detached&&v.contribution.entries[i]!==slots[i])throw new TypeError('Replaced owned CalcExp contribution slot');
  if(current.inactive.length!==inactive.length||!detached&&current.inactive!==initial.inactive)throw new TypeError('Replaced owned inactive CalcExp collection');
  inactive.forEach((entry,i)=>{if(current.inactive[i].id!==entry.id||!detached&&current.inactive[i]!==entry.row)throw new TypeError('Replaced owned inactive CalcExp identity');});
  return current;
 };
}

export function* nativeCalcAwardSteps(scene,attacker,tables){
 attacker=int32(attacker);if(attacker<0||attacker>1199)throw new RangeError('Native CalcExp attacker identity is required');
 const stable=binding(scene),result={state:scene,owner:0,calls:[]};let highest=0;
 if(Math.max(scene.victim.maximumYin,scene.victim.maximumYan)<=0)return result;
 for(let slot=0;slot<3;slot++){
  const current=stable(),victim=current.victim,entry=victim.contribution.entries[slot];
  if(entry.player===0)continue;
  const source=current.lookup.get(entry.player);
  const distance=id=>{
   const p=current.lookup.get(id);if(!p)throw new TypeError('Missing owned CalcExp recipient');
   return nativeNpcDistanceSquare(victim,{...p,index:p.npcIndex},current.worlds.ids.get(victim.subworld),current.max);
  };
  let recipient=0;
  if(source.teamFlag!==0&&source.teamId>=0){
   const team=current.teams.ids.get(source.teamId);if(!team)throw new TypeError('Missing owned CalcExp team');
   let best=1048576;
   for(const id of [team.captain,...team.members]){
    if(id<=0)continue;const range=distance(id);
    if(range>=0&&range<best){best=range;recipient=id;}
   }
  }else{const range=distance(source.id);if(range>=0&&range<=1048575)recipient=source.id;}
  if(!recipient)continue;
  if(entry.damage>highest){highest=entry.damage;result.owner=recipient;}
  const experience=nativeExpShareWord(victim.experience,entry.damage,Math.max(victim.maximumYin,victim.maximumYan),scene.controlWord);
  const call={slot,player:recipient,experience,targetLevel:victim.level,attacker,dispatches:[]};result.calls.push(call);
  const child=nativeTeamAwardSteps(scene,recipient,experience,victim.level,attacker,tables);let reply;
  try{for(;;){
   const next=child.next(reply);reply=undefined;
   if(next.done){if(next.value.state!==scene)throw new TypeError('CalcExp child must retain owned scene');call.dispatches=next.value.dispatches;stable();break;}
   if(next.value.scene!==scene)throw new TypeError('CalcExp operation must retain owned scene');
   reply=yield{...next.value,contributionSlot:slot};stable();
  }}finally{child.return();}
 }
 stable();return result;
}

function budget(options){
 if(!options||typeof options!=='object'||Array.isArray(options))throw new RangeError('Own CalcExp budget is required');
 const fields=Object.getOwnPropertyDescriptors(options);
 for(const key of Reflect.ownKeys(fields))if(key!=='maxOperations'||!Object.hasOwn(fields[key],'value'))throw new RangeError('Own CalcExp budget is required');
 const max=fields.maxOperations?.value??1024;
 if(!Number.isInteger(max)||max<1||max>4096)throw new RangeError('CalcExp operation budget1..4096 is required');return max;
}
function acknowledge(reply,operationId){
 if(!reply||typeof reply!=='object'||Array.isArray(reply))throw new TypeError('Matching explicit CalcExp ACK is required');
 const fields=Object.getOwnPropertyDescriptors(reply);
 if(fields.operationId?.value!==operationId||fields.handled?.value!==true||Reflect.ownKeys(fields).some(key=>!['operationId','handled','value'].includes(key)||!Object.hasOwn(fields[key],'value')))throw new TypeError('Matching explicit CalcExp ACK is required');
 return fields.value?.value;
}
export function* nativeCalcAwardFlow(input,attacker,tables,options={}){
 const limit=budget(options);validate(input);const scene=structuredClone(input),stable=binding(scene),id=crypto.randomUUID(),inner=nativeCalcAwardSteps(scene,attacker,tables);let reply,count=0;
 try{for(;;){
  const next=inner.next(reply);reply=undefined;
  if(next.done){if(next.value.state!==scene)throw new TypeError('CalcExp must retain owned scene');const detached=structuredClone(scene);stable(detached);return{...next.value,state:detached};}
  const event=next.value;if(!KINDS.has(event.kind)||event.scene!==scene)throw new TypeError('Unknown owned CalcExp operation');
  if(++count>limit)throw new RangeError('CalcExp operation budget exhausted');
  const operationId=`${id}:${count}`,operation={...event,operationId},expected=Object.entries(operation),response=yield operation,fields=Object.getOwnPropertyDescriptors(operation);
  if(Reflect.ownKeys(fields).length!==expected.length||expected.some(([key,value])=>!fields[key]||!Object.hasOwn(fields[key],'value')||!Object.is(fields[key].value,value)))throw new TypeError('Replaced owned CalcExp operation');
  reply=acknowledge(response,operationId);
 }}finally{inner.return();}
}
export async function evaluateNativeCalcAward(input,attacker,tables,handlers={},options={}){
 if(!handlers||typeof handlers!=='object'||Array.isArray(handlers))throw new TypeError('Own CalcExp handlers are required');
 const dispatch=new Map();
 for(const key of Reflect.ownKeys(handlers)){const field=Object.getOwnPropertyDescriptor(handlers,key);if(!KINDS.has(key)||!Object.hasOwn(field,'value')||typeof field.value!=='function')throw new TypeError('Own CalcExp handlers are required');dispatch.set(key,field.value);}
 const flow=nativeCalcAwardFlow(input,attacker,tables,options);let reply;
 try{for(;;){const next=flow.next(reply);reply=undefined;if(next.done)return next.value;
  const event=next.value,handler=dispatch.get(event.kind);if(!handler)throw new TypeError(`Missing native CalcExp handler: ${event.kind}`);
  const value=await handler(event);reply={operationId:event.operationId,handled:true,value};
 }}finally{flow.return();}
}
