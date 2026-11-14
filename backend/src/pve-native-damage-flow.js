// Internal CalcDamage draft only. Callbacks stage effects; no delivery or death authority.
import {assertNativeDraftData} from './pve-native-direct-award.js';
import {nativeRandomStep,nativeRollDamage,nativeStaticShield,nativeDynamicShield,nativeResistedDamage} from './pve-native-damage.js';
import {nativeDamageResistance} from './pve-native-resistance.js';
import {nativeReflectDamage,nativePvPDamage,nativeResourceDamage,nativeLowLifeTrigger,nativeFinalizeLife} from './pve-native-resources.js';
import {nativeContributionSnapshot,nativeContributionOwner,nativeContributionAdd,nativeContributionDamage} from './pve-native-contribution.js';
const KINDS=new Set(['removeStateSkillEffect','autoCast','doHurt','killedByNpc']);
const WORDS=['kind','action','regionIndex','ignoreDamage','playerId','lastDamageIndex','hurtArgument','life','mana','staticShield','dynamicShield'];
const REQUEST=['target','attacker','minimum','maximum','type','isMelee','totalDamage','realDamage','doHurt','stateHurt'];
const INLINE=['lifeMax','manaMax','resistance','resistance.current','resistance.minimum','resistance.maximum','anti','anti.current','anti.maximum','reflection','reflection.melee','reflection.range','reflection.poison','effects','contribution','contribution.entries','contribution.entries.0','contribution.entries.1','contribution.entries.2'];
const path=(root,key)=>key.split('.').reduce((value,part)=>value[part],root);
const own=(object,key)=>{const field=object&&Object.getOwnPropertyDescriptor(object,key);if(!field||!Object.hasOwn(field,'value'))throw new TypeError('Own native damage data is required');return field.value;};
const int32=value=>{if(!Number.isInteger(value)||value< -2147483648||value>2147483647)throw new RangeError('Native damage flow int32 is required');return value;};
const uint32=value=>{if(!Number.isInteger(value)||value<0||value>4294967295)throw new RangeError('Native damage flow uint32 is required');return value;};
const vector=(value,size)=>{if(!Array.isArray(value)||value.length!==size)throw new TypeError('Dense native damage vector is required');for(let i=0;i<size;i++)int32(own(value,String(i)));};
function rows(scene,key,max,lower,upper){
 const list=own(scene,key);if(!Array.isArray(list)||list.length>max)throw new TypeError('Bounded native damage rows are required');const map=new Map();
 for(let i=0;i<list.length;i++){const row=own(list,String(i)),id=int32(own(row,key==='npcs'?'index':'id'));if(id<lower||id>upper||map.has(id))throw new TypeError('Unique owned damage identity is required');map.set(id,row);}return{list,map};
}
function validate(scene,attack){
 assertNativeDraftData({scene,attack});const max=int32(own(scene,'maxNpc'));if(max<=1)throw new RangeError('Explicit owned damage MAX_NPC is required');
 uint32(own(scene,'rngSeed'));int32(own(scene,'pvpRate'));
 const npcs=rows(scene,'npcs',4096,0,max-1),players=rows(scene,'players',1200,1,1199),teams=rows(scene,'teams',1200,0,1199),claims=new WeakMap();
 const claim=(value,owner,key)=>{if(value===null)return;const prior=claims.get(value);if(prior&&(prior.owner!==owner||prior.key!==key))throw new TypeError('Native damage inline storage cannot alias');claims.set(value,{owner,key});};
 for(const key of ['npcs','players','teams']){claim(scene[key],scene,key);for(const row of scene[key])claim(row,row,'root');}
 for(const p of players.list){for(const key of ['npcIndex','teamFlag','teamId','damageCounter','damageCount'])int32(own(p,key));const n=npcs.map.get(p.npcIndex);if(p.npcIndex<0||p.npcIndex>=max||p.npcIndex>0&&(!n||n.kind!==1||n.playerId!==p.id)||p.teamFlag!==0&&!teams.map.has(p.teamId))throw new TypeError('Complete owned damage player context is required');}
 for(const team of teams.list){const captain=int32(own(team,'captain'));if(captain!==0&&!players.map.has(captain))throw new TypeError('Owned damage captain is required');}
 for(const n of npcs.list){
  const generation=own(n,'generation'),nativeIndex=int32(own(n,'nativeIndex'));
  if(!Number.isSafeInteger(generation)||generation<=0||nativeIndex!==0&&nativeIndex!==n.index)throw new TypeError('Owned native damage lifetime is required');
  for(const key of WORDS)int32(own(n,key));
  if(n.playerId<0||n.playerId>1199||n.playerId>0&&!players.map.has(n.playerId)||n.kind===1&&(!players.map.has(n.playerId)||players.map.get(n.playerId).npcIndex!==n.index))throw new TypeError('Owned native player NPC is required');
  vector(own(n,'lifeMax'),2);vector(own(n,'manaMax'),2);
  for(const key of ['resistance','anti']){const v=own(n,key);vector(own(v,'current'),5);vector(own(v,'maximum'),5);if(key==='resistance'){vector(own(v,'minimum'),5);int32(own(v,'returned'));}}
  const reflection=own(n,'reflection');for(const key of ['melee','range','poison']){const v=own(reflection,key);int32(own(v,'percent'));int32(own(v,'flat'));}
  const effects=own(n,'effects');for(const key of ['poisonToMana','absorbYin','absorbYan','manaShield','damageToMana'])int32(own(effects,key));
  const ledger=nativeContributionSnapshot(own(n,'contribution'));if(ledger.npcIndex!==n.index)throw new TypeError('Owned damage ledger index changed');
  for(const key of INLINE)claim(path(n,key),n,key);
  const partner=own(n,'partner');if(partner!==null){claim(partner,n,'partner');int32(own(partner,'type'));const p=own(partner,'player');if(p!==null&&players.map.get(p.id)!==p)throw new TypeError('Canonical native partner player is required');}
 }
 const skills=own(scene,'shieldSkills');if(!Array.isArray(skills)||skills.length>4096)throw new TypeError('Owned native shield effect vector is required');claim(skills,scene,'shieldSkills');for(let i=0;i<skills.length;i++)int32(own(skills,String(i)));
 if(!attack||Object.keys(attack).length!==REQUEST.length||!REQUEST.every(key=>Object.hasOwn(attack,key)))throw new TypeError('Exact owned damage request is required');claim(attack,attack,'root');
 for(const key of REQUEST){const value=own(attack,key);if(key==='totalDamage'||key==='realDamage'){if(value!==null){int32(own(value,'value'));claim(value,attack,key);}}else int32(value);}
 if(!npcs.map.has(attack.target)||!npcs.map.has(attack.attacker)||attack.type<0||attack.type>6)throw new TypeError('Known owned native damage endpoints and type are required');
 return{max,npcs,players,teams};
}
function binding(scene,attack){
 const initial=validate(scene,attack),collections=['npcs','players','teams'].map(key=>({key,list:scene[key],rows:scene[key].map(row=>({row,id:row[key==='npcs'?'index':'id']}))}));
 const actors=initial.npcs.list.map(n=>({index:n.index,nativeIndex:n.nativeIndex,generation:n.generation,refs:[...INLINE,'partner'].map(key=>[key,path(n,key)])})),playerSlots=initial.players.list.map(p=>p.npcIndex),header=Object.entries(attack);
 return(value=scene,request=attack)=>{
  const current=validate(value,request),detached=value!==scene;
  if(current.max!==initial.max)throw new TypeError('Replaced native damage runtime bound');
  for(const c of collections){const list=value[c.key];if(list.length!==c.rows.length||!detached&&list!==c.list)throw new TypeError('Replaced owned damage collection');c.rows.forEach((r,i)=>{if(list[i][c.key==='npcs'?'index':'id']!==r.id||!detached&&list[i]!==r.row)throw new TypeError('Replaced owned damage row');});}
  actors.forEach((a,i)=>{const n=value.npcs[i];if(n.index!==a.index||n.nativeIndex!==a.nativeIndex||n.generation!==a.generation||!detached&&a.refs.some(([key,ref])=>path(n,key)!==ref))throw new TypeError('Replaced native damage lifetime or inline storage');});
  if(value.players.some((p,i)=>p.npcIndex!==playerSlots[i]))throw new TypeError('Replaced owned damage player slot');
  for(const [key,expected] of header){const actual=request[key];if(key==='totalDamage'||key==='realDamage'){if((actual===null)!==(expected===null)||!detached&&actual!==expected)throw new TypeError('Replaced native damage pointer');}else if(actual!==expected)throw new TypeError('Replaced native damage parameter');}
  return current;
 };
}
function addContribution(target,attacker,owned,damage){
 if(target.kind===1||target.kind===2)return;
 let id=0;if(attacker.kind===1&&attacker.playerId>0)id=attacker.playerId;
 else if(attacker.kind===2&&attacker.partner?.type===1&&attacker.partner.player!==null)id=attacker.partner.player.id;
 if(!id)return;const p=owned.players.map.get(id);if(!p)throw new TypeError('Missing owned damage contribution player');
 let captain=0,slot=0;if(p.teamFlag!==0){const team=owned.teams.map.get(p.teamId);if(!team)throw new TypeError('Missing owned damage contribution team');captain=team.captain;slot=owned.players.map.get(captain)?.npcIndex??0;}
 const owner=nativeContributionOwner(id,p.npcIndex,p.teamFlag,captain,slot),next=nativeContributionAdd(target.contribution,target.kind,owner,nativeContributionDamage(target.life,damage));
 next.entries.forEach((entry,i)=>Object.assign(target.contribution.entries[i],entry));
}
export function* nativeDamageSteps(scene,attack){
 const stable=binding(scene,attack);
 const draw=bound=>{const next=nativeRandomStep(scene.rngSeed,bound);scene.rngSeed=next.seed;return next.roll;};
 function* execute(request,depth){
  let owned=stable(),target=owned.npcs.map.get(request.target),attacker=owned.npcs.map.get(request.attacker);
  if(!target||!attacker)throw new TypeError('Missing owned reflected NPC slot');
  function* operation(event){yield{...event,scene,target,attacker,attack,depth};owned=stable();}
  if(target.action===10||target.action===21||target.regionIndex<0||attacker.nativeIndex===0)return 0;
  if(((request.minimum+request.maximum)|0)<=0)return 1;
  const raw=nativeRollDamage(request.minimum,request.maximum,draw);if(raw<=0)return 1;
  if(target.ignoreDamage!==0)return 0;
  const resistance=nativeDamageResistance(request.type,target.resistance,attacker.anti),shield=nativeStaticShield(raw,target.staticShield);let damage=shield.damage;
  target.staticShield=shield.shield;if(shield.covered)return 1;
  if(shield.broken){const count=scene.shieldSkills.length;for(let i=count-1;i>=0;i--){if(i>=scene.shieldSkills.length)throw new TypeError('Missing owned live shield effect');yield* operation({kind:'removeStateSkillEffect',skillId:scene.shieldSkills[i],remove:1});}}
  damage=nativeDynamicShield(damage,request.minimum,request.maximum,target.dynamicShield,request.totalDamage===null?null:request.totalDamage.value).damage;
  damage=nativeResistedDamage(damage,resistance);if(damage===0)return 1;
  if(request.attacker>0&&request.type!==6){const reflected=nativeReflectDamage(request.type,damage,request.isMelee,request.stateHurt,target.reflection);yield* execute({target:request.attacker,attacker:target.nativeIndex,minimum:reflected,maximum:reflected,type:6,isMelee:0,totalDamage:null,realDamage:null,doHurt:0,stateHurt:0},depth+1);owned=stable();}
  damage=nativePvPDamage(damage,target.kind,attacker.kind,scene.pvpRate);
  if(damage>0&&target.kind===1){const p=owned.players.map.get(target.playerId);if(!p)throw new TypeError('Missing owned damage counter');if(p.damageCounter!==0)p.damageCount=(p.damageCount+damage)|0;}
  target.lastDamageIndex=request.attacker;
  const resources=nativeResourceDamage(request.type,damage,{life:target.life,mana:target.mana,manaMaxYin:target.manaMax[0],manaMaxYan:target.manaMax[1]},target.effects);damage=resources.damage;
  addContribution(target,attacker,owned,damage);
  if(request.realDamage!==null)request.realDamage.value=damage;
  target.life=resources.life;target.mana=resources.mana;
  if(damage>0){
   if(nativeLowLifeTrigger(target.life,damage,...target.lifeMax))yield* operation({kind:'autoCast',argument:target.nativeIndex});
   if(request.doHurt>draw(100))yield* operation({kind:'doHurt',argument:attacker.hurtArgument});
  }
  const final=nativeFinalizeLife(target.life,...target.lifeMax);
  if(final.kill){yield* operation({kind:'killedByNpc',argument:request.attacker});return 0;}
  target.life=final.life;return 1;
 }
 const nativeResult=yield* execute(attack,0);stable();return{state:scene,attack,nativeResult};
}
function budget(options){
 if(!options||typeof options!=='object'||Array.isArray(options))throw new RangeError('Own native damage budget is required');const fields=Object.getOwnPropertyDescriptors(options);for(const key of Reflect.ownKeys(fields))if(key!=='maxOperations'||!Object.hasOwn(fields[key],'value'))throw new RangeError('Own native damage budget is required');
 const value=fields.maxOperations?.value??1024;if(!Number.isInteger(value)||value<1||value>4096)throw new RangeError('Native damage budget1..4096 is required');return value;
}
function acknowledge(reply,id){
 if(!reply||typeof reply!=='object'||Array.isArray(reply))throw new TypeError('Matching native damage ACK is required');const fields=Object.getOwnPropertyDescriptors(reply);
 if(fields.operationId?.value!==id||fields.handled?.value!==true||Reflect.ownKeys(fields).some(key=>!['operationId','handled','value'].includes(key)||!Object.hasOwn(fields[key],'value')))throw new TypeError('Matching native damage ACK is required');
}
export function* nativeDamageFlow(input,request,options={}){
 const limit=budget(options);validate(input,request);const {scene,attack}=structuredClone({scene:input,attack:request}),stable=binding(scene,attack),flow=crypto.randomUUID(),inner=nativeDamageSteps(scene,attack);let count=0;
 try{for(;;){const next=inner.next();if(next.done){if(next.value.state!==scene||next.value.attack!==attack)throw new TypeError('Damage flow must retain owned draft');const detached=structuredClone({scene,attack});stable(detached.scene,detached.attack);return{state:detached.scene,attack:detached.attack,nativeResult:next.value.nativeResult};}
  const event=next.value;if(!KINDS.has(event.kind)||event.scene!==scene||event.attack!==attack)throw new TypeError('Unknown owned native damage operation');if(++count>limit)throw new RangeError('Native damage operation budget exhausted');
  const operationId=`${flow}:${count}`,operation={...event,operationId},expected=Object.entries(operation),reply=yield operation,fields=Object.getOwnPropertyDescriptors(operation);
  if(Reflect.ownKeys(fields).length!==expected.length||expected.some(([key,value])=>!fields[key]||!Object.hasOwn(fields[key],'value')||!Object.is(fields[key].value,value)))throw new TypeError('Replaced owned native damage operation');acknowledge(reply,operationId);
 }}finally{inner.return();}
}
export async function evaluateNativeDamage(input,request,handlers={},options={}){
 if(!handlers||typeof handlers!=='object'||Array.isArray(handlers))throw new TypeError('Own native damage handlers are required');const dispatch=new Map();for(const key of Reflect.ownKeys(handlers)){const field=Object.getOwnPropertyDescriptor(handlers,key);if(!KINDS.has(key)||!Object.hasOwn(field,'value')||typeof field.value!=='function')throw new TypeError('Own native damage handlers are required');dispatch.set(key,field.value);}
 const flow=nativeDamageFlow(input,request,options);let reply;
 try{for(;;){const next=flow.next(reply);reply=undefined;if(next.done)return next.value;const event=next.value,handler=dispatch.get(event.kind);if(!handler)throw new TypeError(`Missing native damage handler: ${event.kind}`);await handler(event);reply={operationId:event.operationId,handled:true};}}finally{flow.return();}
}
