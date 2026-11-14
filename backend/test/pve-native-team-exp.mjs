import assert from 'node:assert/strict';
import fs from 'node:fs';
let passed=0,failed=0;
const test=async(name,fn)=>{try{await fn();passed++;console.log('PASS '+name);}catch(e){failed++;console.log('FAIL '+name+': '+e.message);}};
const api=()=>import('../src/pve-native-team-exp.js');
const table=()=>JSON.parse(fs.readFileSync(new URL('../src/data/native-level-up.json',import.meta.url)));
const player=(id,level=30)=>({id,level,series:0,teamFlag:1,teamId:0,subworld:0,regionIndex:0,mapX:0,mapY:0,offX:0,offY:0});
const snapshot=()=>({players:[player(1),player(2)],teams:[{id:0,captain:1,members:[2,-1,-1,-1,-1,-1,-1],memberCount:1}],worlds:[{id:0,regionCount:1,cellWidth:32,cellHeight:32,regions:[{originX:0,originY:0}]}]});
const run=(flow,callback=()=>{})=>{const events=[];for(;;){const next=flow.next();if(next.done)return {state:next.value,events};const {state,...event}=next.value;events.push(event);callback(next.value);}};
await test('Map2Mps uses region origin cell product and signed fixed1024 offsets',async()=>{
 const {nativeMap2Mps:map}=await api(),s=snapshot(),p=s.players[0],w=s.worlds[0];Object.assign(p,{mapX:5,mapY:7,offX:-1,offY:2047});w.regions[0]={originX:1000,originY:2000};assert.deepEqual(map(p,w),{x:1159,y:2225});p.regionIndex=-1;assert.deepEqual(map(p,{}),{x:0,y:0});p.regionIndex=1;assert.deepEqual(map(p,w),{x:0,y:0});p.regionIndex=0;p.mapX=2147483647;assert.equal(map(p,w).x,967);
});
await test('team range includes1024 boundary differs from CalcExp and preserves native overflow sign',async()=>{
 const {nativeTeamExpDistance:distance,nativeTeamExpFlow:flow}=await api();assert.equal(distance({x:0,y:0},{x:1024,y:0}),1048576);assert.ok(distance({x:0,y:0},{x:50000,y:0})<0);const s=snapshot();s.players[1].mapX=32;assert.equal(run(flow(s,1,1000,30,2,table())).events.length,3);s.players[1].offX=1024;assert.deepEqual(run(flow(s,1,1000,30,2,table())).events,[{kind:'selfExp',player:1,experience:1000,targetLevel:30}]);
});
await test('negative EXP has no callbacks while solo0 still calls receiver',async()=>{
 const {nativeTeamExpFlow:flow}=await api(),s=snapshot();assert.deepEqual(run(flow(s,1,-1,30,2,table())).events,[]);s.players[0].teamFlag=0;assert.deepEqual(run(flow(s,1,0,30,2,table())).events,[{kind:'selfExp',player:1,experience:0,targetLevel:30}]);
});
await test('two-member flow grants captain then leadership then attacker with source arithmetic',async()=>{
 const {nativeTeamExpFlow:flow}=await api(),s=snapshot(),before=structuredClone(s);assert.deepEqual(run(flow(s,1,1000,30,2,table())).events,[{kind:'selfExp',player:1,experience:600,targetLevel:30},{kind:'leadExp',player:1,experience:162},{kind:'selfExp',player:2,experience:1020,targetLevel:30}]);assert.deepEqual(s,before);
});
await test('sqrt factor for1..8 and wrapped capped member shares match native',async()=>{
 const {nativeTeamExpFactor:factor,nativeTeamMemberExp:share,nativeTeamLeadExp:lead}=await api();assert.deepEqual(Array.from({length:8},(_,i)=>factor(i+1)),[100,141,173,200,223,244,264,282]);assert.equal(share(1000,30,60,2,false),600);assert.equal(share(1000,30,60,2,true),1020);assert.equal(share(0,30,60,2,false),1);assert.equal(share(2147483647,30,60,2,true),1);assert.equal(lead(1000,30,60,2,25),162);assert.throws(()=>lead(1000,1,268435456,2,25),/division/i);
});
await test('single eligible slot still calls original receiver',async()=>{
 const {nativeTeamExpFlow:flow}=await api(),s=snapshot();s.players[1].subworld=1;s.worlds.push({...s.worlds[0],id:1});assert.deepEqual(run(flow(s,2,1000,30,1,table())).events,[{kind:'selfExp',player:2,experience:1000,targetLevel:30}]);
});
await test('captain outside range skips captain and leadership while members receive shares',async()=>{
 const {nativeTeamExpFlow:flow}=await api(),s=snapshot();s.players.push(player(3));s.teams[0].members=[2,3,-1,-1,-1,-1,-1];s.teams[0].memberCount=2;s.players[0].mapX=100;s.players[1].mapX=0;s.players[2].mapX=1;assert.deepEqual(run(flow(s,2,1000,30,3,table())).events,[{kind:'selfExp',player:2,experience:600,targetLevel:30},{kind:'selfExp',player:3,experience:1020,targetLevel:30}]);
});
await test('source member count stops eligibility collection after enough eligible slots',async()=>{
 const {nativeTeamExpFlow:flow}=await api(),s=snapshot();s.players.push(player(3));s.teams[0].members=[2,3,-1,-1,-1,-1,-1];s.teams[0].memberCount=1;assert.equal(run(flow(s,1,1000,30,3,table())).events.some(e=>e.player===3),false);s.teams[0].memberCount=0;assert.deepEqual(run(flow(s,1,1000,30,3,table())).events,[{kind:'selfExp',player:1,experience:1000,targetLevel:30}]);
});
await test('callbacks reread receiver level series and captain before leadership then current member levels',async()=>{
 const {nativeTeamExpFlow:flow}=await api(),s=snapshot();s.players.push(player(3,10));s.teams[0].members=[2,3,-1,-1,-1,-1,-1];s.teams[0].memberCount=2;const t=table();t.series[1].leadExpShare=50;const got=run(flow(s,1,1000,30,99,t),e=>{if(e.kind==='selfExp'&&e.player===1){e.state.players[0].level=40;e.state.players[0].series=1;e.state.teams[0].captain=3;e.state.teams[0].members[1]=1;}if(e.kind==='leadExp'){assert.equal(e.player,3);assert.equal(e.experience,310);e.state.players[1].level=1;}});assert.deepEqual(got.events.map(e=>[e.kind,e.player,e.experience]),[['selfExp',1,600],['leadExp',3,310],['selfExp',2,20],['selfExp',1,600]]);
});
await test('eligibility flags stay captured but member identity is read from current team after callback',async()=>{
 const {nativeTeamExpFlow:flow}=await api(),s=snapshot();s.players.push(player(3,10));const got=run(flow(s,1,1000,30,2,table()),e=>{if(e.kind==='leadExp')e.state.teams[0].members[0]=3;});assert.equal(got.events.at(-1).player,3);assert.equal(got.events.at(-1).experience,230);
});
await test('replacement of owned collections on the final callback invalidates the whole draft',async()=>{
 const {nativeTeamExpFlow:flow}=await api();for(const field of ['players','teams','worlds']){const s=snapshot(),before=structuredClone(s);assert.throws(()=>run(flow(s,1,1000,30,2,table()),e=>{if(e.kind==='selfExp'&&e.player===2)e.state[field]=structuredClone(e.state[field]);}));assert.deepEqual(s,before);}
 const s=snapshot();assert.throws(()=>run(flow(s,1,1000,30,2,table()),e=>{if(e.kind==='selfExp'&&e.player===2)e.state.players[0].id=3;}));
});
await test('malformed current references arithmetic traps and callback failures never mutate caller',async()=>{
 const {nativeTeamExpFlow:flow}=await api(),s=snapshot(),before=structuredClone(s);assert.throws(()=>run(flow(s,1,1000,30,2,table()),e=>{if(e.kind==='selfExp')e.state.teams[0].members[0]=-1;}));assert.deepEqual(s,before);assert.throws(()=>run(flow(s,1,1000,30,2,table()),()=>{throw Error('lost callback');}));assert.deepEqual(s,before);const bad=snapshot();bad.teams[0].members[0]=0;assert.throws(()=>run(flow(bad,1,1000,30,2,table())));assert.throws(()=>run(flow(s,1,1.5,30,2,table())));
});
console.log(`${passed} native team EXP checks passed; ${failed} failed`);process.exitCode=failed?1:0;
