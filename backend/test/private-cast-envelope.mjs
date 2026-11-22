import assert from 'node:assert/strict';
import fs from 'node:fs';
import {compilePrivateCastEnvelope} from '../../tools/chuan-hoa/private-cast-envelope.mjs';
import {VoCongPack,suaVoCong,installVoCong,lvAttrs,LAP_LAI} from '../../src/game/vocong.js';
import {privateSkillPolicy} from '../src/private-skill-policy.js';
const read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url),'utf8'));
const raw=read('../../assets/web/skill/skills.json'),db=suaVoCong(structuredClone(raw.skills)),pack=new VoCongPack('',read('../../assets/web/vocong/vocong.json')),limits=read('../src/skill-gioi-han.json');
const compile=compilePrivateCastEnvelope(db,pack,raw.factions,41);
let checked=0;
for(const [id,g]of Object.entries(limits.chieu))if(pack.sk(id))for(let level=1;level<=g.max;level++){
 const p=privateSkillPolicy({lvl:200,skills:{[id]:level}},+id),e=compile(+id,level);
 assert.deepEqual(p.envelope,e);assert.equal(e.v,1);assert.ok(Number.isSafeInteger(e.windowMs)&&e.windowMs>=0);assert.ok(Number.isSafeInteger(e.perTarget)&&e.perTarget>=0);assert.ok(Number.isSafeInteger(e.total)&&e.total>=e.perTarget);checked++;
}
// Independent synthetic source fixtures: one projectile, a grid, pulse, trap,
// recursive events and a multi-swing parent must never collapse to one hit.
function fixture(sk,mi,skills){return compilePrivateCastEnvelope(skills,new VoCongPack('',{sk,mi}),[],41);}
const skill=(id,extra={})=>({id,target:{enemy:1},style:0,lv:{physicsdamage_v:[[1,0,1]]},...extra});
const node=(extra={})=>({style:0,form:1,num:1,gen:0,genData:0,ev:{},...extra});
const missile=(extra={})=>({move:1,life:18,colVanish:1,range:0,dmgInt:0,...extra});
let c=fixture({1:node({mis:1})},{1:missile()},{1:skill(1)});assert.equal(c(1,1).perTarget,1);assert.equal(c(1,1).total,1);
c=fixture({1:node({mis:1})},{1:missile({colVanish:0})},{1:skill(1)});assert.equal(c(1,1).perTarget,1,'piercing permits other victims, not repeated hits on the same victim without DmgInterval');
c=fixture({1:node({mis:1,form:6,num:3})},{1:missile({range:1})},{1:skill(1)});assert.equal(c(1,1).perTarget,9);assert.equal(c(1,1).total,9*41);
c=fixture({1:node({mis:1})},{1:missile({move:0,colVanish:0,range:1,life:35,dmgInt:9})},{1:skill(1)});assert.ok(c(1,1).perTarget>=4);assert.ok(c(1,1).windowMs>=35/18*1000);
c=fixture({1:node({mis:1,ev:{vanish:2}}),2:node({mis:2})},{1:missile({move:0,life:1800}),2:missile({range:1,life:18})},{1:skill(1),2:skill(2)});assert.ok(c(1,1).windowMs>=101000);assert.ok(c(1,1).perTarget>=2);
c=fixture({1:node({kid:2,num:5,genData:9,style:1,form:12}),2:node({mis:2})},{2:missile()},{1:skill(1,{style:1}),2:skill(2)});assert.equal(c(1,1).perTarget,5);assert.ok(c(1,1).windowMs>=3000);
c=fixture({1:node({mis:1,ev:{start:1}})},{1:missile()},{1:skill(1)});assert.equal(c(1,1).perTarget,7,'actual fire depth0..6 terminates source cycles');
c=fixture({1:node({mis:1,show:1,ev:{collide:2}}),2:node({mis:2})},{1:missile({colVanish:0}),2:missile()},{1:skill(1),2:skill(2,{lv:{}})});assert.equal(c(1,1).perTarget,0,'conservative collision bounds cannot invent damage for visual/state-only graphs');
c=fixture({1:node({mis:1,form:6,num:5,p:[1,0]})},{1:missile({range:1})},{1:skill(1)});assert.equal(c(1,1).perTarget,21);
c=fixture({1:node({mis:1,ev:{fly:2}}),2:node({mis:2})},{1:missile(),2:missile()},{1:skill(1,{lv:{physicsdamage_v:[[1,0,1]],skill_flyevent:[[1,3,2]]}}),2:skill(2)});assert.equal(c(1,1).perTarget,7);
// The actual client emitter independently verifies grid/sequence/multi-child
// projectile counts and latest generated time for every supported level.
class World{}installVoCong(World);
let emissions=0;
for(const [id,g]of Object.entries(limits.chieu))if(pack.sk(id))for(let level=1;level<=g.max;level++){
 const world=new World();Object.assign(world,{hero:{},player:{x:0,y:0},P:{vc:pack,skillDb:db,factions:raw.factions},time:0,mis:[],vcLater:[],misSnd(){},vfxAt(){}});
 const emit=world.emit;world.emit=function(...args){const before=this.mis.length;emit.apply(this,args);for(const m of this.mis.slice(before))m.born=this.time;};
 world.fire(+id,level,{root:+id,x:0,y:0,pt:[100,0]});
 let latest=0;
 for(let n=0;world.vcLater.length&&n<1000;n++){world.time=Math.min(...world.vcLater.map(x=>x.at));const due=world.vcLater.filter(x=>x.at<=world.time);world.vcLater=world.vcLater.filter(x=>x.at>world.time);for(const event of due)event.fn();}
 assert.equal(world.vcLater.length,0);
 let direct=0;for(const m of world.mis){const a=lvAttrs(db[m.src.id],m.src.lv);if(m.src.enemy&&!m.src.k.show&&Object.keys(a).some(k=>/^(physicsenhance_p|physicsdamage_v|colddamage_v|firedamage_v|lightingdamage_v|poisondamage_v|magicdamage_v)$/.test(k))){emissions++;direct++;}latest=Math.max(latest,m.born*18+m.life-m.t);}
 // Root dash/move/aura/passive use separate producers rather than normal fire.
 const root=pack.sk(id);if(![2,3].includes(root.style)&&root.form!==11&&root.form!==13){assert.ok(compile(+id,level).windowMs+1>=latest/18*1000,`emission window ${id}/${level}`);assert.ok(compile(+id,level).perTarget>=direct,`emission count ${id}/${level}`);}
}
assert.ok(compile(14,1).perTarget>1);assert.equal(compile(10,1).total,1);assert.equal(compile(75,1).total,0);assert.ok(compile(363,16).perTarget>compile(363,15).perTarget);assert.equal(LAP_LAI[363](16),2);
const p=privateSkillPolicy({lvl:200,skills:{10:1}},10);p.envelope.total=999;assert.equal(privateSkillPolicy({lvl:200,skills:{10:1}},10).envelope.total,1);
assert.ok(emissions>1000);console.log(`Private source cast envelopes: ${checked} level snapshots and actual client emitter windows, basic/grid/pulses/trap chains/multi-swing/depth/event/repeat boundaries checked; collision geometry uses explicit conservative bounds, poison/triggered/aura producer still separate.`);

assert.ok(compile(10,1).windowMs>=5834,'payment before castStart must cover max engine windup at -90 speed plus source projectile lifetime');assert.equal(compile(10,1).total,1,'windup allowance must not mint extra hit quota');
