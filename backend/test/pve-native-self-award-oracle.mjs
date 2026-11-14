// Test-only composition reference: old cloned component APIs + Python amounts.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {state,TABLE,handlers} from './pve-self-award-fixture.mjs';
import {evaluateNativeSelfAward} from '../src/pve-native-self-award.js';
import {evaluateNativeSkillAward} from '../src/pve-native-skill-award.js';
import {evaluateNativeDirectAward} from '../src/pve-native-direct-award.js';
import {nativePartnerExpFlow} from '../src/pve-native-partner-exp.js';
const SKILL=['skillTaskSync','resolveSkill','updateSkillAddition','castPassiveSkill','removeSkillState','skillLevelScript','findPartner','skillSync','skillLevelNotice'];
const DIRECT=['experienceSync','updateCurrentData','setPhysicalDamage','syncLevel','teamLevel','tongLevel','levelScript','passiveTransLife'];
const eventValue=event=>{const {state,root,operationId,...fields}=event;return fields;};
function fixture(patch){const s=state();Object.assign(s,patch.root);s.experience=BigInt(patch.experience);s.nextLevelExp=BigInt(patch.nextLevelExp);s.skills[1].experience=patch.skillExperience;
 const p=s.partnerPool[0];p.controlWord=s.controlWord;p.npc.level=patch.partnerLevel;p.currentExp=patch.partnerExperience;p.className=patch.className;if(patch.ownerless)p.owner=null;if(patch.missingNpc)p.npc=null;
 s.partnerController.currentIndex=patch.index;s.partnerController.callOut=patch.callOut;return s;}
const cases=JSON.parse(readFileSync(0,'utf8'));let count=0;
for(const {patch,raw,target,plan} of cases){
 const original=fixture(patch),before=structuredClone(original),actualEvents=[];
 const actual=await evaluateNativeSelfAward(original,raw,target,TABLE,handlers(e=>{actualEvents.push(eventValue(e));}));assert.deepEqual(original,before);
 let expectedState=fixture(patch);const expectedEvents=[];
 const record=(event,source)=>{expectedEvents.push(eventValue({...event,source}));};
 if(plan.accepted){
  expectedState.npcLevel=expectedState.level;
  const skillHandlers=handlers(e=>{record(e,'skill');});
  expectedState=(await evaluateNativeSkillAward(expectedState,plan.skillAmount,Object.fromEntries(SKILL.map(k=>[k,skillHandlers[k]])))).state;
  delete expectedState.npcLevel;expectedState.rngSeed=plan.finalSeed;
  if((expectedState.worldFlags&4)===0)expectedEvents.push({kind:'resolveLimitTimeState',source:'self'});
  const directHandlers=handlers(e=>{record(e,'direct');});
  expectedState=(await evaluateNativeDirectAward(expectedState,BigInt(plan.playerExp),TABLE.player,Object.fromEntries(DIRECT.map(k=>[k,directHandlers[k]])))).state;
  if(plan.partnerExp>0){const partner=expectedState.partnerPool[0],flow=nativePartnerExpFlow(partner,plan.partnerExp,0,TABLE.partner);let reply;
   for(;;){const next=flow.next(reply);if(next.done){for(const key of Object.keys(next.value.state))if(key!=='owner')partner[key]=next.value.state[key];break;}
    record(next.value,'partner');reply=next.value.kind==='findPartner'?0:undefined;
   }
  }
 }
 assert.deepEqual(actual,{state:expectedState,accepted:plan.accepted,playerExp:plan.playerExp,partnerExp:plan.partnerExp},`whole graph case ${count}`);
 assert.deepEqual(actualEvents,expectedEvents,`ordered event case ${count}`);assert.equal(actual.state.owner,actual.state);if(!patch.ownerless)assert.equal(actual.state.partnerPool[0].owner,actual.state);count++;
}
process.stdout.write(JSON.stringify({completeSelfAwardCases:count}));
