import assert from 'node:assert/strict';
let passed=0,failed=0;const test=async(name,fn)=>{try{await fn();passed++;console.log('PASS '+name);}catch(e){failed++;console.log('FAIL '+name+': '+e.message);}};
const api=()=>import('../src/pve-native-skill-exp.js');
const state=()=>{const skills=Array.from({length:80},()=>({id:0,level:0,currentLevel:0,experience:0}));skills[1]={id:709,level:1,currentLevel:1,experience:0};return {npcIndex:1,maxNpc:2000,npcKind:1,npcLevel:30,owner:{id:1,skillPoints:3},allSkillIncrease:2,maximumLevels:{709:20},skills};};
const definition=(patch={})=>({expSkill:1,threshold:100,style:0,requiredLevel:1,scriptId:42,...patch});
const run=(flow,options={})=>{const events=[];let reply;for(;;){const next=flow.next(reply);reply=undefined;if(next.done)return {value:next.value,events};const event=next.value;if(event.kind==='resolveSkill'){reply={skillId:event.skillId,level:event.level,definition:options.definition?options.definition(event):definition()};}else if(event.kind==='findPartner')reply={index:options.partnerIndex??0};else{const {state,...value}=event;events.push(value);}options.callback?.(event);}};
await test('raw EXP handles signed overflow negative loss and signed threshold comparison',async()=>{
 const {nativeSkillExpTransition:step}=await api();assert.deepEqual(step(90,50,100),{experience:100,reached:true});assert.deepEqual(step(10,-20,100),{experience:0,reached:false});assert.deepEqual(step(2147483640,100,100),{experience:100,reached:true});assert.deepEqual(step(1,1,4294967295),{experience:-1,reached:true});assert.deepEqual(step(-5,1,100),{experience:100,reached:true});
});
await test('percent uses1024scale uint16 and exact64bit percentage delta product',async()=>{
 const {nativeSkillExpPercent:pct,nativeSkillExpDelta:delta}=await api();assert.equal(pct(50,100),512);assert.equal(pct(1,0),1024);assert.equal(pct(0,0),0);assert.equal(pct(-1,100),0);assert.equal(delta(1000000000,10000,1),1000000000);assert.equal(delta(4294967295,2147483647,1),1566159824);assert.equal(delta(100,1,0),1);
});
await test('ordinary skill EXP syncs percent bucket without level notice and preserves caller',async()=>{
 const {nativeSkillExpFlow:flow}=await api(),s=state(),before=structuredClone(s);const got=run(flow(s,709,50,0,0));assert.equal(got.value.state.skills[1].experience,50);assert.equal(got.value.changed,false);assert.deepEqual(got.events,[{kind:'skillSync',npcKind:1,skillId:709,level:1,percent:512,skillPoints:3}]);assert.deepEqual(s,before);
});
await test('threshold increases one level discards remainder then scripts current base+1 before sync',async()=>{
 const {nativeSkillExpFlow:flow}=await api(),s=state();s.skills[1].experience=90;const got=run(flow(s,709,1000,0,0));assert.equal(got.value.state.skills[1].level,2);assert.equal(got.value.state.skills[1].experience,0);assert.equal(got.value.changed,true);assert.deepEqual(got.events.map(e=>e.kind),['updateSkillAddition','skillLevelScript','skillSync','skillLevelNotice']);assert.equal(got.events[1].level,3);assert.equal(got.events[1].entry,'OnLevelUp');assert.equal(got.events[1].scriptId,42);
});
await test('flagbit1 leaves level/EXP at threshold but still calls native level script',async()=>{
 const {nativeSkillExpFlow:flow}=await api();const got=run(flow(state(),709,100,1,0));assert.equal(got.value.state.skills[1].level,1);assert.equal(got.value.state.skills[1].experience,100);assert.deepEqual(got.events.map(e=>e.kind),['skillLevelScript','skillSync']);assert.equal(got.events[0].level,2);assert.equal(got.value.changed,false);
});
await test('native gates skip absent unlearned nonEXP capped and out-of-range slots',async()=>{
 const {nativeSkillExpFlow:flow}=await api();for(const patch of [{id:0},{level:0},{level:64}]){const s=state();Object.assign(s.skills[1],patch);const got=run(flow(s,709,50,0,0));assert.deepEqual(got.value.state,s);assert.deepEqual(got.events,[]);}const capped=state();capped.maximumLevels[709]=1;assert.deepEqual(run(flow(capped,709,50,0,0)).events,[]);for(const def of [null,definition({expSkill:0})])assert.deepEqual(run(flow(state(),709,50,0,0),{definition:()=>def}).events,[]);const s=state();s.skills[79]=s.skills[1];s.skills[1]={id:0,level:0,currentLevel:0,experience:0};assert.equal(run(flow(s,709,1,0,0)).value.state.skills[79].experience,1);
});
await test('global increase enters/leaves base0 and invalid post-write level is retained on false',async()=>{
 const {nativeIncreaseSkillLevelFlow:flow}=await api(),s=state();Object.assign(s.skills[1],{level:0,currentLevel:0});const up=run(flow(s,1,1));assert.equal(up.value.state.skills[1].level,1);assert.equal(up.value.state.skills[1].currentLevel,3);const down=run(flow(up.value.state,1,-1));assert.equal(down.value.state.skills[1].level,0);assert.equal(down.value.state.skills[1].currentLevel,0);assert.equal(down.events[0].oldCurrent,3);const bad=state();bad.skills[1].currentLevel=63;const got=run(flow(bad,1,1));assert.equal(got.value.ok,false);assert.equal(got.value.state.skills[1].currentLevel,64);assert.equal(got.value.state.skills[1].level,2);
});
await test('passive style3 uses current level requirement then casts or removes after addition',async()=>{
 const {nativeIncreaseSkillLevelFlow:flow}=await api();const got=run(flow(state(),1,1),{definition:()=>definition({style:3,requiredLevel:30})});assert.deepEqual(got.events.map(e=>e.kind),['updateSkillAddition','castPassiveSkill']);assert.deepEqual(got.events[1],{kind:'castPassiveSkill',skillId:709,definitionLevel:2,launcher:1,param1:-1,param2:1,waitTime:0,launcherType:0,force:1});const no=run(flow(state(),1,1),{definition:()=>definition({style:3,requiredLevel:31})});assert.deepEqual(no.events.map(e=>e.kind),['updateSkillAddition']);const s=state();s.allSkillIncrease=0;assert.deepEqual(run(flow(s,1,-1),{definition:()=>definition({style:3})}).events.map(e=>e.kind),['updateSkillAddition','removeSkillState']);
});
await test('style and final percent level are reread after addition and script callbacks',async()=>{
 const {nativeSkillExpFlow:flow}=await api(),def=definition({style:0});const got=run(flow(state(),709,100,0,0),{definition:()=>def,callback:e=>{if(e.kind==='updateSkillAddition')def.style=3;if(e.kind==='skillLevelScript'){e.state.skills[1].experience=50;e.state.owner.skillPoints=99;}}});assert.deepEqual(got.events.map(e=>e.kind),['updateSkillAddition','castPassiveSkill','skillLevelScript','skillSync','skillLevelNotice']);assert.equal(got.events.find(e=>e.kind==='skillSync').percent,512);assert.equal(got.events.find(e=>e.kind==='skillSync').skillPoints,99);
});
await test('passive cast retains the definition resolved before current-level changes in addition callback',async()=>{
 const {nativeIncreaseSkillLevelFlow:flow}=await api();const got=run(flow(state(),1,1),{definition:()=>definition({style:3}),callback:e=>{if(e.kind==='updateSkillAddition')e.state.skills[1].currentLevel=3;}});assert.equal(got.value.state.skills[1].currentLevel,3);assert.equal(got.events.find(e=>e.kind==='castPassiveSkill').definitionLevel,2);
});
await test('partner owner branch finds current partner and emits source dd level script',async()=>{
 const {nativeSkillExpFlow:flow}=await api(),s=state();s.npcKind=2;const got=run(flow(s,709,100,0,0),{partnerIndex:2});const script=got.events.find(e=>e.kind==='skillLevelScript');assert.equal(script.partnerIndex,3);assert.equal(script.format,'dd');assert.equal(script.level,3);assert.equal(got.events.find(e=>e.kind==='skillSync').npcKind,2);assert.equal(run(flow(s,709,100,0,0),{partnerIndex:-1}).events.some(e=>e.kind==='skillLevelScript'),false);
});
await test('no owner still changes EXP/level but produces no player notification or true result',async()=>{
 const {nativeSkillExpFlow:flow}=await api(),s=state();s.owner=null;const got=run(flow(s,709,100,0,0));assert.equal(got.value.state.skills[1].level,2);assert.equal(got.value.changed,false);assert.deepEqual(got.events.map(e=>e.kind),['updateSkillAddition']);
});
await test('small percent changes may mutate EXP without a sync or true notice result',async()=>{
 const {nativeSkillExpFlow:flow}=await api(),s=state();s.skills[1].experience=1;const got=run(flow(s,709,1,0,0),{definition:()=>definition({threshold:10000})});assert.equal(got.value.state.skills[1].experience,2);assert.equal(got.value.changed,false);assert.deepEqual(got.events,[]);
});
await test('resolved player owners must use canonical native player indices',async()=>{
 const {nativeSkillExpFlow:flow}=await api();for(const id of [0,-1,1200,NaN]){const s=state();s.owner.id=id;assert.throws(()=>run(flow(s,709,50,0,0)));}const s=state();s.owner.id=1199;assert.equal(run(flow(s,709,50,0,0)).value.state.skills[1].experience,50);
});
await test('unresolved or mismatched definitions replaced owner and changed skill identity abort clone',async()=>{
 const {nativeSkillExpFlow:flow}=await api();const f=flow(state(),709,1,0,0);assert.equal(f.next().value.kind,'resolveSkill');assert.throws(()=>f.next());const mismatch=flow(state(),709,1,0,0);mismatch.next();assert.throws(()=>mismatch.next({skillId:710,level:1,definition:definition()}));for(const mutate of [s=>s.npcIndex=2,s=>s.owner={...s.owner},s=>s.skills[1].id=710,s=>s.skills=[...s.skills]]){const s=state(),before=structuredClone(s);assert.throws(()=>run(flow(s,709,50,0,0),{callback:e=>{if(e.kind==='skillSync')mutate(e.state);}}));assert.deepEqual(s,before);}
});
console.log(`${passed} native skill EXP checks passed; ${failed} failed`);process.exitCode=failed?1:0;
