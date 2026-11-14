import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {evaluateNativeDamage} from '../src/pve-native-damage-flow.js';
import {handlers} from './pve-damage-flow-fixture.mjs';
let count=0;
for(const row of JSON.parse(readFileSync(0,'utf8'))){
 const {scene,attack,config}=row;for(const n of scene.npcs)if(n.partner?.player)n.partner.player=scene.players.find(p=>p.id===n.partner.player.id);
 const before=structuredClone({scene,attack}),events=[];
 const got=await evaluateNativeDamage(scene,attack,handlers(e=>{
  const event={kind:e.kind,target:e.target.index,attacker:e.attacker.index,depth:e.depth};if(e.kind==='removeStateSkillEffect'){event.skillId=e.skillId;event.remove=e.remove;}else event.argument=e.argument;events.push(event);
  if(!config.mutate)return;
  if(e.kind==='removeStateSkillEffect'){e.target.dynamicShield=config.dynamic;e.target.effects.manaShield=config.manaShield;e.scene.shieldSkills[0]=33;if(e.attack.totalDamage)e.attack.totalDamage.value=config.total;}
  if(e.kind==='autoCast'){e.target.life=(e.target.life+config.heal)|0;e.attacker.hurtArgument=19;e.scene.rngSeed=(e.scene.rngSeed^0xa57017)>>>0;}
  if(e.kind==='doHurt')e.target.life=(e.target.life+config.hurtHeal)|0;
  if(e.kind==='killedByNpc'){if(config.killHeal!==null)e.target.life=config.killHeal;for(const n of e.scene.npcs)if(n!==e.target)n.effects.absorbYin=config.absorb;}
 }));
 assert.deepEqual(JSON.parse(JSON.stringify(got)),row.expected,`full damage state ${count}`);assert.deepEqual(events,row.events,`full damage events ${count}`);assert.deepEqual({scene,attack},before);
 for(const n of got.state.npcs)if(n.partner?.player)assert.equal(n.partner.player,got.state.players.find(p=>p.id===n.partner.player.id));count++;
}
console.log(JSON.stringify({completeDamageFlowCases:count}));
