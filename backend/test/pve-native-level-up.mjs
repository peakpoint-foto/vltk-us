import assert from 'node:assert/strict';
import fs from 'node:fs';
let passed=0,failed=0;
const test=async(name,fn)=>{try{await fn();passed++;console.log('PASS '+name);}catch(e){failed++;console.log('FAIL '+name+': '+e.message);}};
const api=()=>import('../src/pve-native-level-up.js');
const tables=()=>JSON.parse(fs.readFileSync(new URL('../src/data/native-level-up.json',import.meta.url),'utf8'));
const state=()=>({level:30,experience:999n,nextLevelExp:1000n,attributePoints:10,skillPoints:3,rebirth:0,series:0,sex:0,baseLife:100,baseMana:50,baseStamina:200,lifeMax:[110,120],manaMax:[60,70],staminaMax:210,staminaSitAdd:2,staminaSitRate:10,resistance:[1,2,3,4,5],resistanceBaseline:[6,7,8,9,10],resistanceMax:[75,75,75,75,75],currentResistanceMax:[70,70,70,70,70],rebirthResistanceFloor:0,camp:2,life:1,mana:1,stamina:1,teamEnabled:0,tongEnabled:0});
const run=(flow,callback=()=>{})=>{const events=[];for(;;){const next=flow.next();if(next.done)return {state:next.value,events};events.push(next.value.kind);callback(next.value);}};
await test('native catalog binds all200levels five elements and original file digests',async()=>{
 const t=tables();assert.equal(t.levels.length,200);assert.equal(t.series.length,5);assert.equal(t.source.exp.sha256,'4d670657d7d7f895a3be9271b5b34b50f3bf7d6902824c96416f7f87ed064504');assert.equal(t.source.add.sha256,'0e95a38c1534eb86bf86aa5bedf4763ece3406b8f6311250ab0568f10c6cd01c');assert.deepEqual(t.levels[0],{base:100,extra:0,rebirth:['0','0','0','0','0']});assert.equal(t.series[0].lifePerLevel,4);assert.equal(t.series[0].staminaMalePerLevel,9);assert.equal(t.series[0].staminaFemalePerLevel,8);
});
await test('level EXP selects source row and native10000units without Number rounding',async()=>{
 const {nativeLevelExp:exp}=await api(),t=tables();assert.equal(exp(t,1,0),100n);assert.equal(exp(t,2,0),500n);assert.equal(exp(t,200,0),2000000000n);assert.equal(exp(t,130,1),BigInt(t.levels[129].base)+160000000n);assert.equal(exp(t,130,5),BigInt(t.levels[129].base)+1440000000n);const custom=structuredClone(t);custom.levels[0]={base:-1,extra:-2147483648,rebirth:['9223372036854775807','0','0','0','0']};assert.equal(exp(custom,1,0),-21474836480001n);assert.equal(exp(custom,1,1),9223372036854775806n);
});
await test('getter preserves unsigned native sentinel for rebirth6 and rejects malformed rows',async()=>{
 const {nativeLevelExp:exp}=await api(),t=tables();for(const [l,r] of [[0,0],[201,0],[-2147483648,0],[1,-1],[1,6],[1,7]])assert.equal(exp(t,l,r),4294967295n);assert.throws(()=>exp(t,'1',0));const bad=structuredClone(t);bad.levels[0].rebirth[0]=9007199254740992;assert.throws(()=>exp(bad,1,1));
});
await test('level cap and floor still zero EXP with no resource changes or callback',async()=>{
 const {nativeLevelUpFlow:flow}=await api(),t=tables();for(const [level,up] of [[200,1],[1,0]]){const s=state();s.level=level;const got=run(flow(s,up,t));assert.equal(got.state.experience,0n);assert.equal(got.state.level,level);assert.deepEqual(got.events,[]);assert.equal(s.experience,999n);assert.equal(got.state.baseLife,100);}
});
await test('nonzero bUp changes exactly one level resets EXP and adds5attribute1skill',async()=>{
 const {nativeLevelUpFlow:flow}=await api(),t=tables();for(const up of [1,2,-1,2147483647]){const got=run(flow(state(),up,t));assert.equal(got.state.level,31);assert.equal(got.state.experience,0n);assert.equal(got.state.nextLevelExp,BigInt(t.levels[30].base));assert.equal(got.state.attributePoints,15);assert.equal(got.state.skillPoints,4);assert.deepEqual(got.events,['updateCurrentData','setPhysicalDamage','syncLevel','levelScript']);}
});
await test('down-level decrements points and all three base resources without script callback',async()=>{
 const {nativeLevelUpFlow:flow}=await api(),s=state();s.sex=1;const got=run(flow(s,0,tables()));assert.equal(got.state.level,29);assert.equal(got.state.attributePoints,5);assert.equal(got.state.skillPoints,2);assert.equal(got.state.baseLife,96);assert.equal(got.state.baseMana,49);assert.equal(got.state.baseStamina,192);assert.deepEqual(got.events,['updateCurrentData','setPhysicalDamage','syncLevel']);
});
await test('native resource resets occur before current-data callback and refill uses rebuilt maxima',async()=>{
 const {nativeLevelUpFlow:flow}=await api();const got=run(flow(state(),1,tables()),e=>{if(e.kind==='updateCurrentData'){assert.equal(e.value,1);assert.deepEqual(e.state.lifeMax,[104,104]);assert.deepEqual(e.state.manaMax,[51,51]);assert.equal(e.state.staminaMax,209);assert.equal(e.state.staminaSitAdd,2);e.state.lifeMax=[500,600];e.state.manaMax=[400,300];e.state.staminaMax=777;e.state.camp=9;}if(e.kind==='setPhysicalDamage')e.state.camp=8;if(e.kind==='syncLevel'){assert.equal(e.state.camp,2);assert.equal(e.state.life,600);assert.equal(e.state.mana,400);assert.equal(e.state.stamina,777);}});assert.equal(got.state.camp,2);
});
await test('native resist growth caps negative coefficient atlevel120 and applies owned rebirth floor',async()=>{
 const {nativeLevelResist:res}=await api(),t=tables();assert.equal(res(t,0,0,200,0,50),-30);assert.equal(res(t,0,0,200,1,50),50);assert.equal(res(t,2,0,200,0,50),50);assert.equal(res(t,0,0,0,1,50),0);assert.equal(res(t,-1,0,200,1,50),0);const got=run((await api()).nativeLevelUpFlow(state(),1,t));assert.deepEqual(got.state.resistance,[-7,0,7,0,0]);assert.deepEqual(got.state.resistanceBaseline,got.state.resistance);assert.deepEqual(got.state.currentResistanceMax,[75,75,75,75,75]);
});
await test('native callback ordering rereads team tong level and rebirth after prior effects',async()=>{
 const {nativeLevelUpFlow:flow}=await api();const got=run(flow(state(),1,tables()),e=>{if(e.kind==='syncLevel'){e.state.teamEnabled=1;e.state.level=40;}if(e.kind==='teamLevel'){assert.equal(e.level,40);e.state.tongEnabled=1;e.state.level=41;}if(e.kind==='tongLevel'){assert.equal(e.level,41);e.state.level=42;}if(e.kind==='levelScript'){assert.equal(e.level,42);assert.equal(e.path,'\\script\\global\\server_playerlevelup.lua');assert.equal(e.entry,'main');e.state.rebirth=1;}if(e.kind==='passiveTransLife')assert.equal(e.state.rebirth,1);});assert.deepEqual(got.events,['updateCurrentData','setPhysicalDamage','syncLevel','teamLevel','tongLevel','levelScript','passiveTransLife']);
});
await test('signed32 point/base changes and sit regeneration retain multiply-wrap-then-divide',async()=>{
 const {nativeLevelUpFlow:flow}=await api(),s=state();s.attributePoints=2147483647;s.skillPoints=2147483647;s.baseLife=2147483647;s.baseStamina=2147483647;s.staminaSitRate=2147483647;const got=run(flow(s,1,tables())).state;assert.equal(got.attributePoints,-2147483644);assert.equal(got.skillPoints,-2147483648);assert.equal(got.baseLife,-2147483645);assert.equal(got.baseStamina,-2147483640);assert.equal(got.staminaSitAdd,2147483);s.staminaSitRate=1;assert.equal(run(flow(s,1,tables())).state.staminaSitAdd,1);
});
await test('malformed or sparse callback resource arrays cannot produce a completed corrupt draft',async()=>{
 const {nativeLevelUpFlow:flow}=await api();for(const field of ['lifeMax','manaMax'])for(const value of [new Array(2),[1,NaN],[1,'2'],[1],null])assert.throws(()=>run(flow(state(),1,tables()),e=>{if(e.kind==='updateCurrentData')e.state[field]=value;}));const sparse=state();sparse.resistanceMax=new Array(5);assert.throws(()=>run(flow(sparse,1,tables())));
});
await test('live rebirth reread after callback must remain an owned native byte',async()=>{
 const {nativeLevelUpFlow:flow}=await api();for(const value of [256,-1,1.5,'1',null])assert.throws(()=>run(flow(state(),1,tables()),e=>{if(e.kind==='levelScript')e.state.rebirth=value;}));
});
await test('unknown element gives zero growth and errors or incomplete draft never change caller',async()=>{
 const {nativeLevelUpFlow:flow}=await api(),s=state(),before=structuredClone(s);s.series=-1;const got=run(flow(s,1,tables())).state;assert.equal(got.baseLife,100);assert.deepEqual(got.resistance,[0,0,0,0,0]);s.series=0;assert.throws(()=>run(flow(s,1,tables()),()=>{throw Error('callback failed');}));assert.deepEqual(s,before);const pending=flow(s,1,tables());pending.next();pending.return();assert.deepEqual(s,before);
});
console.log(`${passed} native level-up checks passed; ${failed} failed`);process.exitCode=failed?1:0;
