// Reference uses separately source-verified cloned APIs, not the new composer.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {state,player,TABLE,handlers,KINDS} from './pve-team-award-fixture.mjs';
import {evaluateNativeTeamAward} from '../src/pve-native-team-award.js';
import {nativeTeamExpFlow} from '../src/pve-native-team-exp.js';
import {evaluateNativeSelfAward} from '../src/pve-native-self-award.js';
import {nativeLeadExpFlow} from '../src/pve-native-secondary-exp.js';
const normalize=event=>{const {state,root,scene,operationId,...fields}=event;return fields;};
function fixture(config){const s=state();s.rngSeed=config.seed;s.players=config.players.map((patch,index)=>{const p=player(index+1);Object.assign(p,patch.root);p.experience=BigInt(patch.experience);p.nextLevelExp=BigInt(patch.nextLevelExp);p.skills[1].experience=patch.skillExperience;Object.assign(p.leadership,patch.leadership);Object.assign(p.partnerPool[0].npc,{level:patch.partnerLevel});p.partnerPool[0].className=patch.className;p.partnerController.currentIndex=patch.index;p.partnerController.callOut=patch.callOut;return p;});s.teams[0].memberCount=s.players.length-1;s.teams[0].members=Array.from({length:7},(_,i)=>i+2<=s.players.length?i+2:-1);s.worlds.push({...structuredClone(s.worlds[0]),id:1});return s;}
let count=0;
for(const config of JSON.parse(readFileSync(0,'utf8'))){
 const input=fixture(config),before=structuredClone(input),events=[];
 const actual=await evaluateNativeTeamAward(input,config.receiver,config.raw,config.target,config.attacker,TABLE,handlers(e=>{events.push(normalize(e));}));assert.deepEqual(input,before);
 const expectedEvents=[],dispatches=[],flow=nativeTeamExpFlow(fixture(config),config.receiver,config.raw,config.target,config.attacker,TABLE.player);let expectedState;
 for(;;){const next=flow.next();if(next.done){expectedState=next.value;break;}const {state:scene,...call}=next.value;dispatches.push(call);const p=scene.players.find(row=>row.id===call.player);
  if(call.kind==='selfExp'){
   // Legacy API has one private RNG/team projection; hydrate from canonical scene.
   const legacy=structuredClone(p);legacy.rngSeed=scene.rngSeed;legacy.teamEnabled=legacy.teamFlag;
   const h=handlers(e=>{expectedEvents.push(normalize({...e,player:p.id}));});delete h.leadSync;
   const result=(await evaluateNativeSelfAward(legacy,call.experience,call.targetLevel,TABLE,h)).state;
   scene.rngSeed=result.rngSeed;delete result.rngSeed;delete result.teamEnabled;Object.assign(p,result);
   p.owner=p;p.partnerController.owner=p;for(const partner of p.partnerPool)if(partner.owner?.id===p.id)partner.owner=p;
  }else{
   const lead=nativeLeadExpFlow({...p.leadership,action:p.action},call.experience,TABLE.lead);
   for(;;){const step=lead.next();if(step.done){p.leadership.level=step.value.level;p.leadership.experience=step.value.experience;break;}expectedEvents.push(normalize({...step.value,source:'lead',player:p.id}));}
  }
 }
 assert.deepEqual(actual,{state:expectedState,dispatches},`whole scene ${count}`);assert.deepEqual(events,expectedEvents,`ordered scene operations ${count}`);
 for(const p of actual.state.players){assert.equal(p.owner,p);assert.equal(p.partnerPool[0].owner,p);assert.equal(p.partnerController.entries[0],p.partnerPool[0]);}count++;
}
process.stdout.write(JSON.stringify({completeTeamAwardCases:count}));
