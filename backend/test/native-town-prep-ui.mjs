import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const code=fs.readFileSync('src/game/main.js','utf8').replaceAll('\r\n','\n');
const start=code.indexOf('  if (thanh.buoc === "di")'),end=code.indexOf('\n}\n',start);
assert.ok(start>0&&end>start);
const fragment='(function(){'+code.slice(start,end)+'})()';
const hero={locDo:0,bag:[]},pharmacy={script:'pharmacy'},general={script:'general'},w={npcs:[pharmacy,general]};
const calls=[],walks=[];let resolve,walking=false;
const scripts={pharmacy:{nodes:{yes:{acts:[['Sale',99,1]]}}},general:{nodes:{yes:{acts:[['Sale',38]]}}}};
const context=vm.createContext({hero,world:w,w,thanh:{buoc:'di',t0:0},
 T:{ban:false,mua:[{on:true,k:'potion:1',n:2}],sua:{thanh:false},phu:{on:true,n:1},cat:{on:false},catDo:false},
 A:{nhat:{kieu:'none'}},P:{npcDlg:{scripts}},
 ItemDB:{shops:{99:[{k:'potion:1'}],38:[{k:'townportal:1'}]}},performance:{now:()=>100},
 shopNpc:()=>pharmacy,chayToi:n=>{walks.push(n);return walking;},doItem:b=>{calls.push(JSON.parse(JSON.stringify(b)));return new Promise(r=>{resolve=r;});},
 freeCells:()=>50,hpPotions:()=>0,mpPotions:()=>0,potCount:()=>1,quickAdd:()=>{},ruongNpc:()=>null,nghiThanh:()=>{context.thanh.buoc='nghi';},giuLai:()=>false,
});
// Load only actual new helpers, if present; the old branch still executes for RED.
for(const name of ['xongMuaThanh','tapHoaNpc']){
 const at=code.indexOf('function '+name+'(');if(at>=0){const stop=code.indexOf('\n}',at);vm.runInContext(code.slice(at,stop+2),context);}
}
const tick=()=>new Promise(r=>setImmediate(r));
vm.runInContext(fragment,context);
assert.deepEqual(calls[0].mua,[['potion:1',2]],'pharmacy request must not contain town portals');
resolve({});await tick();assert.equal(context.thanh.buoc,'tapHoa');
walking=true;vm.runInContext(fragment,context);assert.equal(calls.length,1);assert.equal(walks.at(-1),general);
walking=false;vm.runInContext(fragment,context);
assert.deepEqual(calls[1],{act:'thanh',ban:0,mua:[['townportal:1',1]]});
resolve({});await tick();assert.equal(context.thanh.buoc,'nghi');
// An old response must not advance a newly selected character's town state.
context.thanh={buoc:'di',t0:0};vm.runInContext(fragment,context);
context.hero={locDo:0,bag:[]};const next={buoc:'di',t0:999};context.thanh=next;
resolve({});await tick();assert.equal(context.thanh,next);assert.equal(next.buoc,'di');
// Turning portal purchases off ends after the pharmacy without another request.
context.hero=hero;context.thanh={buoc:'di',t0:0};context.T.phu.on=false;
const before=calls.length;vm.runInContext(fragment,context);resolve({});await tick();
assert.equal(calls.length,before+1);assert.equal(context.thanh.buoc,'nghi');
// The general-store response also stays with its original actor and workflow.
context.T.phu.on=true;context.thanh={buoc:'tapHoa',t1:0};vm.runInContext(fragment,context);
context.hero={locDo:0,bag:[]};const switched={buoc:'di',t0:321};context.thanh=switched;
resolve({});await tick();assert.equal(context.thanh,switched);assert.equal(switched.buoc,'di');
console.log('OK actual town-prep UI: pharmacy then general store, walks before buying, stale actor response ignored');
