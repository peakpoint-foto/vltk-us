import assert from 'node:assert/strict';
import test from 'node:test';
import {createVaState} from '../src/pve-va-state.js';
import {applyVaCast} from '../src/va-cast.js';
import {heroDamage} from '../../src/game/rules.js';
import {vaTargetStats} from '../src/va-combat-stats.js';
const load=()=>import('../src/va-combat-resolver.js');
// Deterministic fixtures: any internal random draw must not change shot timing.
Math.random = () => 0.5;
const NOW=1800000000000,hash='b'.repeat(64);
const terrain={bounds:{width:3600,height:2400},walkable:{gw:300,gh:400,cw:12,ch:6,bits:Buffer.alloc(15000,255).toString('base64')}};
function fixture(skill=0,ranged=false){
  const hero={name:'Resolver',sex:'m',series:0,fac:0,lvl:60,start:{str:35,dex:25,vit:25,eng:15},attr:{str:100},skills:{10:1},equip:ranged?{Weapon:{k:'rangeweapon:1',d:[]}}:{},srv:{vt:{z:464,x:1704,y:1464},mau:{hp:300,mp:50,t:NOW}}};
  let state=createVaState(1,{uid:1,slot:0,characterId:1,name:hero.name,sex:hero.sex,series:hero.series,lvl:60},NOW,'resolver-fixture',()=>0);
  state.targets=state.targets.filter(t=>t.uid===1010);state.combat={version:3,seq:0,readyAt:0,skillReady:{},proofs:[]};
  state=applyVaCast(state,{v:3,epoch:state.runId,stream:state.runId,castSeq:1,skill,targetUid:1010,wave:1},hero,state.startAt,hash).state;
  return {hero,state,at:state.startAt};
}
const resolve=(fn,f,offset,random=()=>0)=>fn(f.state,f.hero,f.at+offset,{terrain,random});

test('melee resolves at native fire frame from server stats exactly once without consuming the legacy hit ACK',async()=>{
  const {resolveVaCombat}=await load(),f=fixture(),before=structuredClone(f);
  let r=resolve(resolveVaCombat,f,500);assert.equal(r.state.targets[0].hp,18000);
  f.state=r.state;f.hero=r.hero;r=resolve(resolveVaCombat,f,1000);
  const expected=heroDamage(f.state.combat.proofs[0].profile.stats,vaTargetStats(f.state.targets[0]),()=>0).v;
  assert.equal(r.state.targets[0].hp,18000-expected);assert.equal(r.state.seq,0);assert.equal(r.state.combat.proofs[0].status,'resolved');
  assert.deepEqual(resolveVaCombat(r.state,r.hero,f.at+1000,{terrain,random:()=>{throw Error('reroll');}}),{state:r.state,hero:r.hero,baseExp:0});
  assert.deepEqual(fixture(),before);
});

test('dead actors, stale waves, expired casts, moved actors and walls cancel before spending resources',async()=>{
  const {resolveVaCombat}=await load();
  for(const change of ['dead','wave','expired','moved','wall']){
    const f=fixture(10);let field=terrain,now=1000;
    if(change==='dead')f.hero.srv.mau.hp=0;
    if(change==='wave')f.state.combat.proofs[0].wave=2;
    if(change==='expired')now=5000;
    if(change==='moved')f.hero.srv.vt.x=1296;
    if(change==='wall'){
      const bits=Buffer.alloc(15000,255);for(let x=0;x<300;x++){const i=246*300+x;bits[i>>3]&=~(1<<(i&7));}field={...terrain,walkable:{...terrain.walkable,bits:bits.toString('base64')}};
    }
    const r=resolveVaCombat(f.state,f.hero,f.at+now,{terrain:field,random:()=>0});
    assert.equal(r.hero.srv.mau.mp,50,change);assert.equal(r.state.targets[0].hp,18000,change);
    assert.equal(r.state.combat.proofs[0].status,'cancelled',change);
  }
});

test('native physical child uses per-level speed/lifetime and pays MP once at fire, including missed attacks',async()=>{
  const {resolveVaCombat}=await load(),f=fixture(10);
  let r=resolve(resolveVaCombat,f,500);assert.equal(r.hero.srv.mau.mp,50);
  f.state=r.state;r=resolve(resolveVaCombat,f,600);
  assert.equal(r.hero.srv.mau.mp,48);assert.equal(r.state.combat.proofs[0].costConsumedAt,f.at+556);
  assert.equal(r.state.combat.shots[0].speed,243);assert.equal(r.state.combat.shots[0].expiresAt,f.at+556+Math.ceil(4*1000/18));
  f.state=r.state;f.hero=r.hero;r=resolve(resolveVaCombat,f,1000,()=>.999);
  assert.equal(r.hero.srv.mau.mp,48);assert.equal(r.state.combat.proofs[0].status,'resolved');
  assert.equal(r.state.combat.proofs[0].outcome.miss,true);assert.equal(r.state.targets[0].hp,18000);
  assert.deepEqual(resolveVaCombat(r.state,r.hero,f.at+1000,{terrain}),{state:r.state,hero:r.hero,baseExp:0});
});

test('a fired ranged shot follows its server target after caster movement, and cannot survive expiry, walls or a new wave',async()=>{
  const {resolveVaCombat}=await load();
  for(const variant of ['hit','expired','wave','dead-target','wall']){
    const f=fixture(0,true);f.state.targets[0].y=1548;
    let r=resolve(resolveVaCombat,f,500);f.state=r.state;f.hero=r.hero;r=resolve(resolveVaCombat,f,600);
    assert.equal(r.state.combat.shots.length,1);assert.equal(r.state.targets[0].hp,18000);
    f.state=r.state;f.hero=r.hero;f.hero.srv.vt.x=1296;
    if(variant==='wave')f.state.combat.shots[0].wave=2;
    if(variant==='dead-target')f.state.targets[0].hp=0;
    let field=terrain,now=1100;
    if(variant==='expired')now=5000;
    if(variant==='wall'){
      const bits=Buffer.alloc(15000,255);for(let x=0;x<300;x++){const i=252*300+x;bits[i>>3]&=~(1<<(i&7));}
      field={...terrain,walkable:{...terrain.walkable,bits:bits.toString('base64')}};
    }
    r=resolveVaCombat(f.state,f.hero,f.at+now,{terrain:field,random:()=>0});
    if(variant==='hit')assert.ok(r.state.targets[0].hp<18000,'launch remains authorized after caster moves');
    else assert.ok(r.state.targets[0].hp===18000||variant==='dead-target');
    if(variant!=='hit')assert.equal(r.state.combat.shots.length,0,variant);
  }
});

test('native basic poison ticks six times, slow affects only v3 server motion, and idle time never banks damage',async()=>{
  const {resolveVaCombat}=await load(),f=fixture();
  f.state.combat.proofs[0].profile.stats.elem={poison:10,cold:5};
  let r=resolve(resolveVaCombat,f,500);f.state=r.state;r=resolve(resolveVaCombat,f,1000);
  const hp=r.state.targets[0].hp;assert.ok(r.state.targets[0].combatEffects.slowUntil>f.at+1000);
  for(let t=1500;t<=4500;t+=500)r=resolveVaCombat(r.state,r.hero,f.at+t,{terrain,random:()=>0});
  const poison=Math.floor(10*(100-vaTargetStats(f.state.targets[0]).res.poison)/100);
  assert.equal(r.state.targets[0].hp,hp-poison*6);
  assert.equal(r.state.targets[0].combatEffects.poison.length,0);
  const idle=fixture();const skipped=resolve(resolveVaCombat,idle,60000);
  assert.equal(skipped.state.targets[0].hp,18000);assert.equal(skipped.state.combat.proofs[0].status,'cancelled');
  assert.deepEqual(resolveVaCombat(skipped.state,skipped.hero,idle.at+59000,{terrain}),{state:skipped.state,hero:skipped.hero,baseExp:0});
});

test('wave completion produces a separate server award sequence without assigning castSeq to hit ACK or award identity',async()=>{
  const {resolveVaCombat}=await load(),f=fixture();f.state.targets[0].hp=1;
  let r=resolve(resolveVaCombat,f,500);f.state=r.state;r=resolve(resolveVaCombat,f,1000);
  assert.equal(r.state.kills,1);assert.equal(r.state.wave,2);assert.equal(r.state.combat.awardSeq,1);assert.equal(r.state.seq,0);
  assert.ok(r.baseExp>0);assert.equal(r.state.baseExpEarned,r.baseExp);assert.equal(r.state.combat.shots.length,0);
  assert.deepEqual(resolveVaCombat(r.state,r.hero,f.at+1000,{terrain}),{state:r.state,hero:r.hero,baseExp:0});
});

test('resource loss at fire cancels without overdraft; HP/ST stores and leech are bounded server values',async()=>{
  const {resolveVaCombat}=await load();
  for(const [resource,amount,available,accepted] of [['mp',2,1,false],['hp',300,300,false],['hp',299,300,true],['st',10,9,false],['st',10,10,true]]){
    const f=fixture(10);f.state.combat.proofs[0].cost={resource,amount};
    if(resource==='st')f.hero.srv.stamina={value:available};else f.hero.srv.mau[resource]=available;
    const r=resolve(resolveVaCombat,f,600),store=resource==='st'?r.hero.srv.stamina.value:r.hero.srv.mau[resource];
    assert.equal(store,accepted?available-amount:available);assert.equal(r.state.combat.proofs[0].status,accepted?'fired':'cancelled');
  }
  const f=fixture();Object.assign(f.state.combat.proofs[0].profile.stats,{lifeSteal:10000,hutNoi:10000});
  const r=resolve(resolveVaCombat,f,1000);assert.equal(r.hero.srv.mau.hp,f.state.combat.proofs[0].profile.stats.hpMax);assert.equal(r.hero.srv.mau.mp,f.state.combat.proofs[0].profile.stats.mpMax);
});

test('unsupported recipes never charge, invalid clocks/state/rolls fail closed, and terminal runs do no work',async()=>{
  const {resolveVaCombat,vaPhysicalRecipe}=await load(),f=fixture(10);
  assert.equal(vaPhysicalRecipe({...f.state.combat.proofs[0],skill:99999}),null);
  f.state.combat.proofs[0].skill=99999;let r=resolve(resolveVaCombat,f,1000);
  assert.equal(r.hero.srv.mau.mp,50);assert.equal(r.state.combat.proofs[0].outcome.reason,'unsupported-skill');
  const basic=fixture();assert.throws(()=>resolveVaCombat(basic.state,basic.hero,NaN),/pve-combat-state/);
  assert.throws(()=>resolveVaCombat({...basic.state,combat:{}},basic.hero,basic.at),/pve-combat-state/);
  assert.throws(()=>resolve(resolveVaCombat,basic,1000,()=>1),/pve-random/);
  for(const phase of ['finished','expired','abandoned']){const s={...basic.state,phase};assert.deepEqual(resolveVaCombat(s,basic.hero,basic.at+1000),{state:s,hero:basic.hero,baseExp:0});}
  r=resolveVaCombat(basic.state,basic.hero,basic.state.deadline,{terrain});assert.equal(r.state.phase,'expired');assert.equal(r.state.combat.proofs[0].status,'cancelled');assert.equal(r.state.targets[0].hp,18000);
});

test('poison survives receipt pruning but skips missed intervals rather than delivering a reconnect burst',async()=>{
  const {resolveVaCombat}=await load(),f=fixture();f.state.combat.proofs[0].profile.stats.elem.poison=10;
  let r=resolve(resolveVaCombat,f,1000),hp=r.state.targets[0].hp;r.state.combat.proofs=[];
  r=resolveVaCombat(r.state,r.hero,f.at+1500,{terrain});assert.ok(r.state.targets[0].hp<hp);
  hp=r.state.targets[0].hp;r=resolveVaCombat(r.state,r.hero,f.at+3500,{terrain});
  const value=Math.floor(10*(100-vaTargetStats(f.state.targets[0]).res.poison)/100);
  assert.ok(hp-r.state.targets[0].hp<=value,'missed poison intervals do not backfill');
});
