// Independent selection/geometry plus separately reviewed cloned team-award API.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {solo,player,TABLE,handlers} from './pve-calc-award-fixture.mjs';
import {evaluateNativeCalcAward} from '../src/pve-native-calc-award.js';
import {evaluateNativeTeamAward} from '../src/pve-native-team-award.js';
import {nativeExpShare} from '../src/pve-native-exp.js';
const normalized=event=>{const{state,root,scene,operationId,...fields}=event;return fields;};
function fixture(config){
 const s=solo();s.rngSeed=config.seed;s.players=config.players.map((patch,i)=>{const p=player(i+1);Object.assign(p,patch);return p;});
 s.teams[0].memberCount=s.players.length-1;s.teams[0].members=Array.from({length:7},(_,i)=>i+2<=s.players.length?i+2:-1);
 s.worlds[0].regionCount=2;s.worlds[0].regions=[{originX:0,originY:0,regionId:0},{originX:512,originY:0,regionId:1}];s.worlds.push({...structuredClone(s.worlds[0]),id:1});
 s.victim.experience=config.experience;s.victim.maximumYin=s.victim.maximumYan=config.maximum;s.victim.contribution.entries=config.entries;
 s.inactivePlayers=config.inactive;return s;
}
function squared(origin,target,world){
 if(!target.npcIndex||origin.subworld!==target.subworld||origin.regionIndex<0||target.regionIndex<0)return -1;
 const word=x=>BigInt.asIntN(32,x),op=x=>BigInt(x),a=world.regions[origin.regionIndex].regionId,b=world.regions[target.regionIndex].regionId;
 let x=word(op(origin.mapX)-op(target.mapX)),y=word(op(origin.mapY)-op(target.mapY));
 if(origin.regionIndex!==target.regionIndex){x=word(x+(op(a&65535)-op(b&65535))*16n);y=word(y+(op(a>>>16)-op(b>>>16))*32n);}
 x=word(word(x*op(world.cellWidth))+(word(op(origin.offX)-op(target.offX))>>10n));y=word(word(y*op(world.cellHeight))+(word(op(origin.offY)-op(target.offY))>>10n));const n=word(word(x*x)+word(y*y));return origin.regionIndex!==target.regionIndex&&n<0n?-1:Number(n);
}
function effects(config,slot,events){let done=false;return handlers(e=>{
 events.push(normalized({...e,contributionSlot:slot}));if(done||!config.mutate)return;done=true;
 e.scene.victim.experience=2000;e.scene.victim.maximumYin=e.scene.victim.maximumYan=150;e.scene.victim.level=40;
 const next=e.scene.victim.contribution.entries[slot+1];if(next?.player)next.damage=75;
 if(e.scene.players.length>1){e.scene.players[1].mapX=33;e.scene.players[0].offX=1;}
});}
let count=0;
for(const config of JSON.parse(readFileSync(0,'utf8'))){
 const input=fixture(config),before=structuredClone(input),actualEvents=[],fired=new Map();
 const actual=await evaluateNativeCalcAward(input,config.attacker,TABLE,handlers(e=>{
  const slot=e.contributionSlot;actualEvents.push(normalized(e));if(fired.has(slot)||!config.mutate)return;fired.set(slot,true);
  e.scene.victim.experience=2000;e.scene.victim.maximumYin=e.scene.victim.maximumYan=150;e.scene.victim.level=40;
  const next=e.scene.victim.contribution.entries[slot+1];if(next?.player)next.damage=75;
  if(e.scene.players.length>1){e.scene.players[1].mapX=33;e.scene.players[0].offX=1;}
 }));
 let scene=fixture(config),owner=0,highest=0;const calls=[],expectedEvents=[];
 if(Math.max(scene.victim.maximumYin,scene.victim.maximumYan)>0)for(let slot=0;slot<3;slot++){
  const v=scene.victim,entry=v.contribution.entries[slot];if(!entry.player)continue;
  const lookup=new Map([...scene.players,...scene.inactivePlayers].map(p=>[p.id,p])),source=lookup.get(entry.player),world=scene.worlds.find(w=>w.id===v.subworld);let recipient=0;
  if(source.teamFlag!==0&&source.teamId>=0){const team=scene.teams.find(t=>t.id===source.teamId);const candidates=[team.captain,...team.members].filter(id=>id>0).map((id,order)=>({id,order,d:squared(v,lookup.get(id),world)})).filter(row=>row.d>=0&&row.d<1048576).sort((a,b)=>a.d-b.d||a.order-b.order);recipient=candidates[0]?.id??0;}
  else{const d=squared(v,source,world);if(d>=0&&d<1048576)recipient=source.id;}
  if(!recipient)continue;if(entry.damage>highest){highest=entry.damage;owner=recipient;}
  const exp=nativeExpShare(v.experience,entry.damage,Math.max(v.maximumYin,v.maximumYan),scene.controlWord),target=v.level;
  const result=await evaluateNativeTeamAward(scene,recipient,exp,target,config.attacker,TABLE,effects(config,slot,expectedEvents));scene=result.state;calls.push({slot,player:recipient,experience:exp,targetLevel:target,attacker:config.attacker,dispatches:result.dispatches});
 }
 assert.deepEqual(actual,{state:scene,owner,calls},`CalcExp composition ${count}`);assert.deepEqual(actualEvents,expectedEvents,`ordered operations ${count}`);assert.deepEqual(input,before);count++;
}
console.log(JSON.stringify({completeCalcAwardCases:count}));
