import assert from 'node:assert/strict';
import fs from 'node:fs';
let passed=0,failed=0;const test=async(name,fn)=>{try{await fn();passed++;console.log('PASS '+name);}catch(e){failed++;console.log('FAIL '+name+': '+e.message);}};
const api=()=>import('../src/pve-native-secondary-exp.js');
const table=()=>JSON.parse(fs.readFileSync(new URL('../src/data/native-lead-exp.json',import.meta.url)));
const run=(flow,callback=()=>{})=>{const events=[];for(;;){const next=flow.next();if(next.done)return {value:next.value,events};const {state,...event}=next.value;events.push(event);callback(next.value);}};
const skill=()=>({npcIndex:1,maxNpc:2000,skillId:709,dailyExp:80,lastDay:2,serverStart:1,seconds:172800,timeDelta:0,maxDailyExp:100});
await test('lead catalog uses actual native signed32 table parser saturation',async()=>{
 const t=table();assert.equal(t.rows.length,100);assert.equal(t.source.sha256,'dfeda1e33b8923a3f828ccef75a359b6ff7a9b1280f625fb25cc7c980c6b6e95');assert.deepEqual(t.rows[0],{experience:100,members:3});assert.deepEqual(t.rows.slice(96).map(r=>r.experience),[2147483647,2147483647,2147483647,2147483647]);
});
await test('lead threshold/member getters and cached-level scan match source boundaries',async()=>{
 const {nativeLeadLevel:level,nativeLeadLevelExp:exp,nativeLeadMemberCount:members}=await api(),t=table();assert.equal(exp(t,1),100);assert.equal(exp(t,0),0);assert.equal(members(t,0),1);assert.equal(members(t,1),3);assert.equal(level(t,0,99),1);assert.equal(level(t,99,0),1);assert.equal(level(t,100,1),2);assert.equal(level(t,2500,1),4);assert.equal(level(t,1,30),30);assert.equal(level(t,1,100),100);assert.equal(level(t,2147483647,96),100);
});
await test('lead EXP remains cumulative unsigned32 and synchronizes only EXP opcode127',async()=>{
 const {nativeLeadExpFlow:flow}=await api(),s={level:1,experience:0,action:0},before=structuredClone(s);const got=run(flow(s,162,table()));assert.deepEqual(got.value,{level:2,experience:162,action:0});assert.deepEqual(got.events,[{kind:'leadSync',opcode:127,experience:162}]);assert.deepEqual(s,before);const wrap=run(flow({...s,experience:4294967290},10,table()));assert.equal(wrap.value.experience,4);assert.equal(wrap.value.level,1);
});
await test('lead cap dead actions and nonpositive delta do not mutate or sync',async()=>{
 const {nativeLeadExpFlow:flow}=await api();for(const [level,action,delta] of [[100,0,1],[4294967295,0,1],[1,10,1],[1,21,1],[1,0,0],[1,0,-1]]){const s={level,experience:10,action};const got=run(flow(s,delta,table()));assert.deepEqual(got.value,s);assert.deepEqual(got.events,[]);}
});
await test('skill day uses source unsigned32 time offset and disabled clock returns day0',async()=>{
 const {nativeSkillExpDay:day}=await api();assert.equal(day({serverStart:0}),0);assert.equal(day(skill()),2);assert.equal(day({...skill(),seconds:-1}),49710);assert.equal(day({...skill(),seconds:0,timeDelta:-1}),49710);assert.equal(day({...skill(),seconds:2147483647,timeDelta:1}),24855);
});
await test('positive skill EXP clamps to remaining budget then syncs before captured skill callback',async()=>{
 const {nativeSkill120ExpFlow:flow}=await api(),s=skill(),before=structuredClone(s);const got=run(flow(s,50),e=>{if(e.kind==='skillTaskSync')e.state.skillId=710;});assert.equal(got.value.accepted,true);assert.equal(got.value.state.dailyExp,100);assert.deepEqual(got.events,[{kind:'skillTaskSync',task:2464,value:100},{kind:'skillExp',magicType:73,skillId:709,experience:20,flags:0,percentage:0}]);assert.deepEqual(s,before);
});
await test('skill daily reset is committed in returned draft even if new cap0 rejects reward',async()=>{
 const {nativeSkill120ExpFlow:flow}=await api(),s={...skill(),lastDay:1,maxDailyExp:0};const got=run(flow(s,10));assert.equal(got.value.accepted,false);assert.equal(got.value.state.lastDay,2);assert.equal(got.value.state.dailyExp,0);assert.deepEqual(got.events,[]);
});
await test('negative skill EXP bypasses positive budget but does not subtract daily counter',async()=>{
 const {nativeSkill120ExpFlow:flow}=await api();const got=run(flow({...skill(),dailyExp:100},-10));assert.equal(got.value.state.dailyExp,100);assert.equal(got.events.at(-1).experience,-10);assert.equal(got.value.accepted,true);const reset=run(flow({...skill(),lastDay:1},-1));assert.equal(reset.value.state.dailyExp,0);assert.equal(reset.value.state.lastDay,2);
});
await test('skill zero invalid NPC invalid skill and exhausted cap preserve native early guards',async()=>{
 const {nativeSkill120ExpFlow:flow}=await api();for(const [s,delta] of [[{},0],[{...skill(),npcIndex:0},1],[{...skill(),npcIndex:2000},1],[{...skill(),skillId:0},1],[{...skill(),skillId:2000},1],[{...skill(),dailyExp:100},1]]){const got=run(flow(s,delta));assert.equal(got.value.accepted,false);assert.deepEqual(got.events,[]);assert.deepEqual(got.value.state,s);}
});
await test('unsigned cap and signed remaining comparison preserve native high-bit behavior',async()=>{
 const {nativeSkill120ExpFlow:flow}=await api();const got=run(flow({...skill(),dailyExp:1,maxDailyExp:-1},1));assert.equal(got.value.state.dailyExp,4294967295);assert.equal(got.events.at(-1).experience,-2);assert.throws(()=>run(flow({...skill(),maxDailyExp:4294967295},1)));
});
await test('lossy input malformed callback state and replaced NPC cannot complete a draft',async()=>{
 const {nativeSkill120ExpFlow:flow,nativeLeadExpFlow:lead}=await api();for(const bad of ['1',1.5,NaN,4294967296,-1])assert.throws(()=>run(flow({...skill(),dailyExp:bad},1)));assert.throws(()=>run(flow(skill(),1),e=>{e.state.npcIndex=2;}));assert.throws(()=>run(lead({level:1,experience:1,action:0},1,table()),e=>{e.state.experience=-1;}));const s=skill(),before=structuredClone(s);assert.throws(()=>run(flow(s,10),()=>{throw Error('callback failed');}));assert.deepEqual(s,before);
});
console.log(`${passed} native secondary EXP checks passed; ${failed} failed`);process.exitCode=failed?1:0;
