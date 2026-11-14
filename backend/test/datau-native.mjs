import assert from 'node:assert/strict';
import {NATIVE,datauTemplate,datauAllowed,datauContract,datauBound,datauComplete,datauExpGain,datauItemMatches} from '../src/datau-native.js';
let passed=0;
function test(name,fn){fn();passed++;console.log('PASS '+name);}
const item=(k='ring:1',s=0,magic=[])=>({u:44,k,s,n:1,pcNative:{version:4,magic}});
const req=(type,id,row)=>datauTemplate(type,id,row).req;
function bound(type,id,hero={lvl:10,exp:0,bag:[]},row){
 const q=datauTemplate(type,id,row),c=datauContract(hero,12,type,q);
 return {hero,b:datauBound(hero,12,{loai:type,id_nv:id,contract:JSON.stringify(c)}),c};
}
test('source table counts and exact native1001 properties',()=>{assert.deepEqual(Object.values(NATIVE.nv).map(rows=>rows.length),[35,480,45,333,45,11]);assert.deepEqual(req(1,1001),{Genre:0,Detail:0,Particular:0,Level:3,GoodsFive:0});});
test('type1 compares native base and exact series',()=>{assert.equal(datauItemMatches(1,req(1,1001),item('meleeweapon:3')),true);for(const it of [item('meleeweapon:21'),item('meleeweapon:3',1),{...item('meleeweapon:3'),s:undefined}])assert.equal(datauItemMatches(1,req(1,1001),it),false);});
test('native type2 n level is wildcard but explicit series still binds',()=>{assert.equal(datauItemMatches(2,req(2,2001),item('ring:10',0)),true);assert.equal(datauItemMatches(2,req(2,2001),item('amulet:1',0)),false);});
test('native type2 explicit level is checked without magic requirement',()=>{assert.equal(datauItemMatches(2,req(2,2006),item('ring:1',4)),true);assert.equal(datauItemMatches(2,req(2,2006),item('ring:2',4)),false);});
test('type2 numeric magic range is inclusive and checks base',()=>{for(const value of [1,40])assert.equal(datauItemMatches(2,req(2,2066),item('ring:10',4,[[85,value,0,0]])),true);for(const value of [0,41])assert.equal(datauItemMatches(2,req(2,2066),item('ring:10',4,[[85,value,0,0]])),false);assert.equal(datauItemMatches(2,req(2,2066),item('amulet:1',4,[[85,25,0,0]])),false);});
test('type2 magic branch ignores level and series even when constrained',()=>{const r={...req(2,2066),Level:1,GoodsFive:0};assert.equal(datauItemMatches(2,r,item('ring:10',4,[[85,25,0,0]])),true);});
test('type3 checks inclusive bounds and first six magic slots',()=>{for(const n of [1,50])assert.equal(datauItemMatches(3,req(3,3001),item('ring:1',0,[[85,n,0,0]])),true);assert.equal(datauItemMatches(3,req(3,3001),item('ring:1',0,[...Array(6).fill([1,0,0,0]),[85,25,0,0]])),false);});
test('client-style d labels and unknown native magic versions cannot prove attributes',()=>{for(const it of [{...item(),pcNative:undefined,d:[['lifemax_v',25]]},{...item(),pcNative:{version:3,magic:[[85,25,0,0]]}},{...item('potion:1'),genre:0,detail:3,particular:0,pcNative:{version:4,magic:[[85,25,0,0]]}}])assert.equal(datauItemMatches(3,req(3,3001),it),false);});
test('pcReward version4 native attributes also prove a show requirement',()=>{const it={...item(),pcNative:undefined,pcReward:{version:4,magic:[[85,25,0,0]]}};assert.equal(datauItemMatches(3,req(3,3001),it),true);});
test('ambiguous duplicate bag UID preserves both objects',()=>{const h={lvl:10,exp:0,bag:[item('meleeweapon:3'),item('meleeweapon:3')]},x=bound(1,1001,h),before=structuredClone(h);assert.equal(datauComplete(h,x.b,44),false);assert.deepEqual(h,before);});
test('singleton item count is required',()=>{for(const n of [0,2,1.5])assert.equal(datauItemMatches(1,req(1,1001),{...item('meleeweapon:3'),n}),false);});
test('type4 clears fulfilled protected map counter',()=>{const {hero,b}=bound(4,7001);hero.taskPc[1025]=9;assert.equal(datauComplete(hero,b),true);assert.equal(hero.taskPc[1025],0);});
test('type4 insufficient progress and wrong map context preserve state',()=>{const {hero,b,c}=bound(4,7001);hero.taskPc[1025]=4;const before=structuredClone(hero);assert.equal(datauComplete(hero,b),false);assert.deepEqual(hero,before);hero.taskPc[1031]=2;assert.equal(datauBound(hero,12,{loai:4,id_nv:7001,contract:JSON.stringify(c)}),null);});
test('type5 same-level EXP uses canonical difference',()=>{const {hero,b}=bound(5,5001,{lvl:10,exp:700,bag:[]});hero.exp=5699;assert.equal(datauComplete(hero,b),false);hero.exp=5700;assert.equal(datauComplete(hero,b),true);});
test('native EXP crossover uses raw base table rather than award modifiers',()=>{assert.equal(datauExpGain({lvl:1,exp:90},{lvl:2,exp:5}),15);assert.equal(datauExpGain({lvl:1,exp:90},{lvl:3,exp:5}),515);});
test('native same/lower-level EXP branch subtracts baseline directly',()=>{assert.equal(datauExpGain({lvl:3,exp:90},{lvl:2,exp:95}),5);assert.equal(datauExpGain({lvl:3,exp:90},{lvl:3,exp:5}),-85);});
test('invalid and unknown EXP levels fail without NaN success',()=>{for(const h of [{lvl:1000,exp:1},{lvl:2,exp:NaN},{lvl:2,exp:-1}])assert.equal(datauExpGain({lvl:1,exp:0},h),null);});
for(const [id,key,needed] of [[5013,'repute',1],[5021,151,1],[5039,747,100]])test('native numeric baseline '+id+' requires an earned difference',()=>{const h={lvl:60,exp:0,bag:[],repute:7,taskPc:{151:7,747:7}},x=bound(5,id,h);assert.equal(datauComplete(h,x.b),false);if(key==='repute')h.repute+=needed;else h.taskPc[key]+=needed;assert.equal(datauComplete(h,x.b),true);});
test('PK assignment is excluded by source configuration',()=>{assert.equal(datauAllowed(5,datauTemplate(5,5029),6),false);});
test('type6 subtracts protected count and preserves excess',()=>{const {hero,b}=bound(6,6001);hero.taskPc[1027]=8;assert.equal(datauComplete(hero,b),true);assert.equal(hero.taskPc[1027],7);});
test('type6 fractional/negative/missing counters cannot grant',()=>{for(const n of [undefined,-1,0,0.5]){const {hero,b}=bound(6,6001);hero.taskPc[1027]=n;assert.equal(datauComplete(hero,b),false);}});
test('source-row identity distinguishes duplicate native task IDs',()=>{const rows=NATIVE.nv[3],duplicate=rows.find((q,i)=>rows.findIndex(r=>r.id===q.id)!==i),first=rows.find(q=>q.id===duplicate.id);assert.notEqual(first.row,duplicate.row);assert.deepEqual(datauTemplate(3,duplicate.id,duplicate.row),duplicate);const {c}=bound(3,duplicate.id,undefined,duplicate.row);assert.equal(c.row,duplicate.row);});
test('legacy and mismatched source/CID/type/context contracts hold',()=>{const {hero,c}=bound(1,1001);for(const changed of [null,{...c,source:'old'},{...c,cid:13},{...c,type:2},{...c,row:9999},{...c,nonce:crypto.randomUUID()}])assert.equal(datauBound(hero,12,{loai:1,id_nv:1001,contract:changed===null?null:JSON.stringify(changed)}),null);});
console.log(`${passed} native requirement branch checks passed`);
