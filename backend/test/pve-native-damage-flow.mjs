import assert from 'node:assert/strict';
import {state,npc,attack,handlers} from './pve-damage-flow-fixture.mjs';
const api=()=>import('../src/pve-native-damage-flow.js');let passed=0,failed=0;
const test=async(name,fn)=>{try{await fn();passed++;console.log('PASS '+name);}catch(e){failed++;console.log('FAIL '+name+': '+e.message);}};
await test('normal damage commits draft HP contribution last attacker and hurt RNG only',async()=>{
 const {evaluateNativeDamage:run}=await api(),s=state(),a=attack(),before=structuredClone({s,a});const got=await run(s,a,{}),target=got.state.npcs[1];assert.equal(target.life,90);assert.equal(target.lastDamageIndex,11);assert.deepEqual(target.contribution.entries[0],{player:1,damage:10,ticks:1200});assert.equal(got.attack.realDamage.value,10);assert.equal(got.nativeResult,1);assert.equal(got.state.rngSeed,33450);assert.deepEqual({s,a},before);
});
await test('entry failure consumes no RNG but ignoreDamage rejects after raw roll',async()=>{
 const {evaluateNativeDamage:run}=await api();for(const change of [s=>{s.npcs[1].action=10;},s=>{s.npcs[1].action=21;},s=>{s.npcs[1].regionIndex=-1;},s=>{s.npcs[0].nativeIndex=0;}]){const s=state();change(s);const got=await run(s,{...attack(),maximum:20},{});assert.equal(got.nativeResult,0);assert.equal(got.state.rngSeed,1);}const s=state();s.npcs[1].ignoreDamage=1;const got=await run(s,{...attack(),maximum:20},{});assert.equal(got.nativeResult,0);assert.equal(got.state.rngSeed,33450);assert.equal(got.attack.realDamage.value,-99);
});
await test('nonpositive raw range or roll has native true return without mutation',async()=>{
 const {evaluateNativeDamage:run}=await api();for(const [minimum,maximum] of [[0,0],[-5,5],[-5,8]]){const got=await run(state(),{...attack(),minimum,maximum},{});assert.equal(got.nativeResult,1);assert.equal(got.state.npcs[1].life,100);assert.equal(got.attack.realDamage.value,-99);}
});
await test('static covered shield returns early while break removes effects reverse and reads live stats',async()=>{
 const {evaluateNativeDamage:run}=await api();let s=state();s.npcs[1].staticShield=20;let got=await run(s,attack(),{});assert.equal(got.state.npcs[1].staticShield,10);assert.equal(got.state.npcs[1].life,100);assert.equal(got.state.rngSeed,1);s=state();s.npcs[1].staticShield=5;s.shieldSkills=[10,20];const seen=[];got=await run(s,{...attack(),totalDamage:{value:100}},handlers(e=>{if(e.kind==='removeStateSkillEffect'){seen.push(e.skillId);assert.equal(e.target.staticShield,0);e.target.dynamicShield=20;e.attack.totalDamage.value=100;if(e.skillId===20)e.scene.shieldSkills[0]=30;}}));assert.deepEqual(seen,[20,30]);assert.equal(got.state.npcs[1].life,97);
});
await test('reflection executes complete child before parent resource and contribution effects',async()=>{
 const {evaluateNativeDamage:run}=await api(),s=state(),events=[];s.npcs[1].reflection.melee.percent=50;s.npcs[0].life=5;const got=await run(s,attack(),handlers(e=>{events.push([e.kind,e.target.index,e.depth]);if(e.kind==='killedByNpc'){assert.equal(e.scene.npcs[1].life,100);e.scene.npcs[1].effects.absorbYin=500;}}));assert.deepEqual(events,[['killedByNpc',11,1]]);assert.equal(got.state.npcs[0].life,0);assert.equal(got.state.npcs[1].life,95);assert.equal(got.state.npcs[1].contribution.entries[0].damage,5);assert.equal(got.state.rngSeed,129715223);
});
await test('reflection type6 cannot reflect again and obeys child static shield',async()=>{
 const {evaluateNativeDamage:run}=await api(),s=state();s.npcs[1].reflection.range.flat=10;s.npcs[0].reflection.range.flat=100;s.npcs[0].staticShield=20;const got=await run(s,{...attack(),isMelee:0},{});assert.equal(got.state.npcs[0].life,100);assert.equal(got.state.npcs[0].staticShield,10);assert.equal(got.state.npcs[1].life,90);assert.equal(got.state.rngSeed,33450);
});
await test('contribution clamps overkill and resolves live captain or partner player ownership',async()=>{
 const {evaluateNativeDamage:run}=await api();let s=state();s.npcs[1].life=5;let got=await run(s,attack(),handlers());assert.equal(got.nativeResult,0);assert.equal(got.state.npcs[1].life,-5);assert.equal(got.state.npcs[1].contribution.entries[0].damage,5);s=state();const captain=npc(12,1);captain.playerId=2;s.npcs.push(captain);s.players.push({id:2,npcIndex:12,teamFlag:1,teamId:0,damageCounter:0,damageCount:0});s.players[0].teamFlag=1;s.players[0].teamId=0;s.teams=[{id:0,captain:2}];got=await run(s,attack(),{});assert.equal(got.state.npcs[1].contribution.entries[0].player,2);const partner=npc(13,2);partner.partner={type:1,player:s.players[0]};s.npcs.push(partner);got=await run(s,{...attack(),attacker:13},{});assert.equal(got.state.npcs[1].contribution.entries[0].player,2);
});
await test('PvP counter observes scaled pre-absorb damage and player target has no contribution',async()=>{
 const {evaluateNativeDamage:run}=await api(),s=state();s.npcs[1].kind=1;s.npcs[1].playerId=2;s.players.push({id:2,npcIndex:100,teamFlag:0,teamId:-1,damageCounter:1,damageCount:7});s.npcs[1].effects.absorbYin=500;const got=await run(s,attack(),{});assert.equal(got.state.players[1].damageCount,12);assert.equal(got.state.npcs[1].life,97);assert.equal(got.state.npcs[1].contribution.entries[0].player,0);
});
await test('low life autocast runs before hurt draw and live hurt argument then final HP check',async()=>{
 const {evaluateNativeDamage:run}=await api(),s=state(),events=[];s.npcs[1].life=30;const got=await run(s,{...attack(),doHurt:100},handlers(e=>{events.push([e.kind,e.argument]);if(e.kind==='autoCast'){e.scene.npcs[0].hurtArgument=99;e.target.life=150;}if(e.kind==='doHurt')e.target.lifeMax[0]=e.target.lifeMax[1]=120;}));assert.deepEqual(events,[['autoCast',100],['doHurt',99]]);assert.equal(got.state.npcs[1].life,120);assert.equal(got.nativeResult,1);
});
await test('zero final resource damage does not consume hurt RNG but still updates attribution',async()=>{
 const {evaluateNativeDamage:run}=await api(),s=state();s.npcs[1].effects.manaShield=100;const got=await run(s,attack(),{});assert.equal(got.state.npcs[1].life,100);assert.equal(got.state.npcs[1].mana,90);assert.equal(got.state.npcs[1].lastDamageIndex,11);assert.equal(got.state.npcs[1].contribution.entries[0].damage,0);assert.equal(got.state.rngSeed,1);assert.equal(got.attack.realDamage.value,0);
});
await test('all callback failures keep original actor assets ledger and global RNG untouched',async()=>{
 const {evaluateNativeDamage:run}=await api(),s=state(),a={...attack(),minimum:40,maximum:40,doHurt:100,totalDamage:{value:100}};s.shieldSkills=[10,20];s.npcs[1].staticShield=1;s.npcs[1].life=30;s.npcs[0].life=1;s.npcs[1].reflection.melee.flat=10;const before=structuredClone({s,a});let count=0;await run(s,a,handlers(()=>{count++;}));assert.ok(count>=5);for(let fail=0;fail<count;fail++){let n=0;await assert.rejects(run(s,a,handlers(e=>{if(n++===fail){e.scene.rngSeed=0;e.target.life=0;throw Error('damage injected');}})),/damage injected/);assert.deepEqual({s,a},before);}console.log('  damage callback failure boundaries: '+count);
});
await test('callback lifetime storage and parameter retargeting is rejected at last boundary',async()=>{
 const {evaluateNativeDamage:run}=await api();for(const change of [e=>{e.target.generation++;},e=>{e.target.contribution.entries=[...e.target.contribution.entries];},e=>{e.attack.minimum++;},e=>{e.scene.npcs=[...e.scene.npcs];},e=>{e.target.effects=e.scene.npcs[0].effects;},e=>{e.target.mana=.5;}]){const s=state();await assert.rejects(run(s,{...attack(),doHurt:100},handlers(e=>{if(e.kind==='doHurt')change(e);})));}
});
await test('missing owned context aliases handler ACK header and budget cannot publish draft',async()=>{
 const {evaluateNativeDamage:run,nativeDamageFlow:flow}=await api();let s=state();s.npcs[1].effects=s.npcs[0].effects;await assert.rejects(run(s,attack(),{}));s=state();await assert.rejects(run(s,{...attack(),attacker:99},{}));await assert.rejects(run(s,{...attack(),doHurt:100},{}),/handler/i);s.shieldSkills=[1,2];s.npcs[1].staticShield=1;await assert.rejects(run(s,attack(),handlers(),{maxOperations:1}),/budget/i);let f=flow(s,attack()),g=flow(s,attack());const a=f.next().value,b=g.next().value;assert.notEqual(a.operationId,b.operationId);assert.throws(()=>f.next({operationId:b.operationId,handled:true}),/ACK/i);g.return();f=flow(s,attack());const e=f.next().value;e.skillId=99;assert.throws(()=>f.next({operationId:e.operationId,handled:true}),/operation/i);
});
await test('two player rows cannot claim one native NPC slot or a partner slot',async()=>{
 const {evaluateNativeDamage:run}=await api();for(const change of [s=>{s.players.push({id:2,npcIndex:11,teamFlag:0,teamId:-1,damageCounter:0,damageCount:0});},s=>{s.npcs[0].kind=2;s.npcs[0].playerId=0;}]){const s=state();change(s);await assert.rejects(run(s,attack(),handlers()));}
});
await test('inactive target passes native index0 to autocast and reflection uses owned slot0',async()=>{
 const {evaluateNativeDamage:run}=await api(),s=state(),zero=npc(0);zero.nativeIndex=0;zero.regionIndex=-1;s.npcs.push(zero);s.npcs[1].nativeIndex=0;s.npcs[1].life=30;s.npcs[1].reflection.melee.flat=10;const events=[];const got=await run(s,attack(),handlers(e=>{events.push([e.kind,e.argument]);}));assert.deepEqual(events,[['autoCast',0]]);assert.equal(got.state.npcs[0].life,100);assert.equal(got.state.npcs[1].life,20);assert.equal(got.state.rngSeed,33450);
});
await test('native false return is not a death certificate and final result is detached from fixed handlers',async()=>{
 const {evaluateNativeDamage:run}=await api(),s=state();s.npcs[1].life=5;s.npcs[1].staticShield=1;s.shieldSkills=[10];let retained,request;const h=handlers(e=>{retained=e.scene;request=e.attack;if(e.kind==='killedByNpc')e.target.life=50;});h.removeStateSkillEffect=e=>{h.killedByNpc=()=>{throw Error('replaced registry');};};const got=await run(s,attack(),h);assert.equal(got.nativeResult,0);assert.equal(got.state.npcs[1].life,50);assert.equal(got.attack.realDamage.value,9);retained.npcs[1].life=0;request.realDamage.value=0;assert.equal(got.state.npcs[1].life,50);assert.equal(got.attack.realDamage.value,9);const missing=state();missing.npcs[1].nativeIndex=0;await assert.rejects(run(missing,attack(),handlers()),/slot/i);
});
await test('resistance stays captured before shield removal while later shield stats are live',async()=>{
 const {evaluateNativeDamage:run}=await api(),s=state();s.npcs[1].staticShield=5;s.npcs[1].resistance.current[0]=50;s.shieldSkills=[10];const got=await run(s,{...attack(),minimum:20,maximum:20},handlers(e=>{if(e.kind==='removeStateSkillEffect')e.target.resistance.current[0]=0;}));assert.equal(got.attack.realDamage.value,7);assert.equal(got.state.npcs[1].life,93);assert.equal(got.state.npcs[1].resistance.current[0],0);
});
console.log(`${passed} native damage flow groups passed; ${failed} failed`);process.exitCode=failed?1:0;
