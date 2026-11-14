import assert from 'node:assert/strict';
import {state,solo,player,TABLE,handlers} from './pve-calc-award-fixture.mjs';
let passed=0,failed=0;const test=async(name,fn)=>{try{await fn();passed++;console.log('PASS '+name);}catch(e){failed++;console.log('FAIL '+name+': '+e.message);}};
const api=()=>import('../src/pve-native-calc-award.js');
await test('two contribution slots run separate complete team calls on one canonical scene',async()=>{
 const {evaluateNativeCalcAward:run}=await api(),s=state(),before=structuredClone(s),events=[];const got=await run(s,2,TABLE,handlers(e=>{events.push(e);}));assert.equal(got.owner,1);assert.deepEqual(got.calls.map(c=>[c.slot,c.player,c.experience,c.targetLevel,c.attacker]),[[0,1,500,30,2],[1,1,500,30,2]]);assert.deepEqual(got.calls.map(c=>c.dispatches.map(d=>d.kind)),[['selfExp','leadExp','selfExp'],['selfExp','leadExp','selfExp']]);assert.ok(events.every(e=>e.scene===events[0].scene));assert.ok(events.some(e=>e.contributionSlot===0)&&events.some(e=>e.contributionSlot===1));assert.deepEqual(s,before);for(const p of got.state.players)assert.equal(p.owner,p);
});
await test('next slot uses live NPC EXP maxHP level and contribution damage',async()=>{
 const {evaluateNativeCalcAward:run}=await api(),s=solo();const got=await run(s,2,TABLE,handlers(e=>{if(e.kind==='experienceSync'&&e.contributionSlot===0){e.scene.victim.experience=2000;e.scene.victim.maximumYin=200;e.scene.victim.maximumYan=200;e.scene.victim.level=40;e.scene.victim.contribution.entries[1].damage=75;}}));assert.deepEqual(got.calls.map(c=>[c.player,c.experience,c.targetLevel]),[[1,500,30],[2,750,40]]);assert.equal(got.owner,2);
});
await test('next slot reselects team and current positions after full earlier callbacks',async()=>{
 const {evaluateNativeCalcAward:run}=await api(),s=solo();s.players.push(player(3));s.players[2].teamFlag=0;s.players[2].mapX=1;const got=await run(s,2,TABLE,handlers(e=>{if(e.kind==='experienceSync'&&e.contributionSlot===0){e.scene.players[1].teamFlag=1;e.scene.teams[0].captain=3;e.scene.teams[0].members=[2,-1,-1,-1,-1,-1,-1];e.scene.players[1].mapX=100;}}));assert.deepEqual(got.calls.map(c=>c.player),[1,3]);assert.equal(got.calls[1].dispatches[0].player,3);
});
await test('nearest tie keeps captain and first contributor wins equal positive damage',async()=>{
 const {evaluateNativeCalcAward:run}=await api(),s=state();s.victim.contribution.entries[0].damage=0;const got=await run(s,2,TABLE,handlers());assert.equal(got.owner,1);assert.deepEqual(got.calls.map(c=>c.player),[1,1]);const zero=solo();zero.victim.contribution.entries[0].damage=0;zero.victim.contribution.entries[1].damage=-1;assert.equal((await run(zero,2,TABLE,handlers())).owner,0);
});
await test('owned inactive contributor is skipped without blocking other eligible slots',async()=>{
 const {evaluateNativeCalcAward:run}=await api(),s=solo();s.victim.contribution.entries[0].player=99;s.inactivePlayers=[{id:99,npcIndex:0,teamFlag:0,teamId:-1}];const got=await run(s,2,TABLE,handlers());assert.deepEqual(got.calls.map(c=>c.player),[2]);assert.equal(got.owner,2);s.inactivePlayers[0].teamFlag=1;s.inactivePlayers[0].teamId=0;assert.deepEqual((await run(s,2,TABLE,handlers())).calls.map(c=>c.player),[1,2]);
});
await test('strict outer radius rejects exact1024 and negative distance despite inner team policy',async()=>{
 const {evaluateNativeCalcAward:run}=await api(),s=solo();s.players[0].mapX=32;s.players[1].mapX=1563;const got=await run(s,2,TABLE,{});assert.deepEqual(got.calls,[]);assert.equal(got.owner,0);
});
await test('initial maxHP gate is once only and later zero or negative max retains masked x87 result',async()=>{
 const {evaluateNativeCalcAward:run}=await api();let s=solo();s.victim.maximumYin=s.victim.maximumYan=0;assert.deepEqual((await run(s,2,TABLE,{})).calls,[]);for(const max of [0,-100]){s=solo();const got=await run(s,2,TABLE,handlers(e=>{if(e.kind==='experienceSync'&&e.contributionSlot===0)e.scene.victim.maximumYin=e.scene.victim.maximumYan=max;}));assert.equal(got.calls[1].experience,max===0?-2147483648:-500);assert.deepEqual(got.calls[1].dispatches,[]);assert.equal(got.owner,1);}
});
await test('signed share API preserves positive wrapper and all masked profiles handle zero',async()=>{
 await api();const {nativeExpShareWord:word,nativeExpShare:positive}=await import('../src/pve-native-exp.js');for(const pc of [0,2,3])for(let rc=0;rc<4;rc++){const cw=63|(pc<<8)|(rc<<10);assert.equal(word(1000,50,-100,cw),positive(1000,-50,100,cw));for(const damage of [0,1,-1,-2147483648,2147483647])assert.equal(word(0,damage,0,cw),-2147483648);}assert.throws(()=>word(1,1,0));assert.throws(()=>positive(1,1,-1,0x37f));
});
await test('failure at every callback leaves source scene and all assets unchanged',async()=>{
 const {evaluateNativeCalcAward:run}=await api(),s=state(),before=structuredClone(s);let count=0;await run(s,2,TABLE,handlers(()=>{count++;}));assert.ok(count>40);for(let fail=0;fail<count;fail++){let n=0;await assert.rejects(run(s,2,TABLE,handlers(e=>{if(n++===fail){e.scene.players[0].gold=0;e.scene.players[1].bag=[];e.scene.rngSeed=0;throw Error('calc injected');}})),/calc injected/);assert.deepEqual(s,before);}console.log('  callback failure boundaries: '+count);
});
await test('late callback cannot replace lifetime runtime ledger identity or corrupt typed words',async()=>{
 const {evaluateNativeCalcAward:run}=await api();for(const change of [s=>{s.victim.generation++;},s=>{s.victim.index++;},s=>{s.maxNpc++;},s=>{s.victim=structuredClone(s.victim);},s=>{s.victim.contribution=structuredClone(s.victim.contribution);},s=>{s.victim.contribution.entries[0]=structuredClone(s.victim.contribution.entries[0]);},s=>{s.victim.experience=.5;},s=>{s.worlds[0].regions[0].regionId=-1;},s=>{s.inactivePlayers=[];}]){const s=solo(),before=structuredClone(s);await assert.rejects(run(s,2,TABLE,handlers(e=>{if(e.kind==='experienceSync'&&e.contributionSlot===1)change(e.scene);})));assert.deepEqual(s,before);}
});
await test('incomplete lookup duplicate NPC identities and cross-owner storage aliases fail closed',async()=>{
 const {evaluateNativeCalcAward:run}=await api();for(const change of [s=>{s.victim.contribution.entries[0].player=99;},s=>{s.victim.index=s.players[0].npcIndex;s.victim.contribution.npcIndex=s.victim.index;},s=>{s.victim.index=s.players[0].partnerPool[0].npc.id;s.victim.contribution.npcIndex=s.victim.index;},s=>{s.players[0].maxNpc=1000;},s=>{s.inactivePlayers=[{id:1,npcIndex:0,teamFlag:0,teamId:-1}];},s=>{s.players[0].bag.push(s.victim.contribution.entries[0]);},s=>{s.victim.contribution.entries[2]=s.victim.contribution.entries[0];}]){const s=solo();change(s);await assert.rejects(run(s,2,TABLE,handlers()));}
});
await test('cloned flow uses fixed handlers scoped ACK header and bounded total operations',async()=>{
 const {evaluateNativeCalcAward:run,nativeCalcAwardFlow:flow}=await api(),s=solo(),before=structuredClone(s);await assert.rejects(run(s,2,TABLE,{}),/handler/i);await assert.rejects(run(s,2,TABLE,handlers(),{maxOperations:1}),/budget/i);let retained;const h=handlers(e=>{retained=e.scene;});h.skillTaskSync=e=>{retained=e.scene;h.experienceSync=()=>{throw Error('replaced');};};const got=await run(s,2,TABLE,h);retained.players[0].gold=0;assert.equal(got.state.players[0].gold,123);assert.deepEqual(s,before);let f=flow(s,2,TABLE),g=flow(s,2,TABLE);const a=f.next().value,b=g.next().value;assert.notEqual(a.operationId,b.operationId);assert.throws(()=>f.next({operationId:b.operationId,handled:true}),/ACK/i);g.return();f=flow(s,2,TABLE);const e=f.next().value;e.contributionSlot=99;assert.throws(()=>f.next({operationId:e.operationId,handled:true}),/operation/i);
});
await test('callbacks cannot swap the contribution array or retarget both ledger and victim index',async()=>{
 const {evaluateNativeCalcAward:run}=await api();for(const change of [s=>{s.victim.contribution.entries=[...s.victim.contribution.entries];},s=>{s.victim.index=s.victim.contribution.npcIndex=101;}]){const s=solo(),before=structuredClone(s);await assert.rejects(run(s,2,TABLE,handlers(e=>{if(e.kind==='skillTaskSync')change(e.scene);})));assert.deepEqual(s,before);}
});
console.log(`${passed} native CalcExp award groups passed; ${failed} failed`);process.exitCode=failed?1:0;
