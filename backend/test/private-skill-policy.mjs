import assert from 'node:assert/strict';
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
import {privateSkillPolicy} from '../src/private-skill-policy.js';
import {installVoCong,suaVoCong,kindOf} from '../../src/game/vocong.js';
const json=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url),'utf8'));
const raw=json('../../assets/web/skill/skills.json'),db=suaVoCong(structuredClone(raw.skills)),pack=json('../../assets/web/vocong/vocong.json'),limits=json('../src/skill-gioi-han.json');
class World{}installVoCong(World);
let checked=0,unsupported=0;
for(const [id,g]of Object.entries(limits.chieu)){
 const s=db[id],k=pack.sk[id];
 if(!k){unsupported++;assert.throws(()=>privateSkillPolicy({lvl:200,skills:{[id]:1}},+id),/private-skill-unavailable/);continue;}
 for(let lv=1;lv<=g.max;lv++){
  const hero={lvl:200,skills:{[id]:lv}},world=new World();
  Object.assign(world,{hero,P:{skillDb:db,vc:{sk:id=>pack.sk[id]}},player:{mp:100000,hp:100001,st:100000,cd:{}},time:5});
  const p=privateSkillPolicy(hero,+id),cost=world.skCost(+id,lv),range=world.skRange(+id,lv);
  world.castPay(+id,lv);
  assert.equal(p.id,+id);assert.equal(p.level,lv);assert.equal(p.kind,kindOf(s,db));
  assert.equal(p.cost,cost);assert.equal(p.costType,s.cost?.type||0);assert.equal(p.range,range);
  assert.ok(Math.abs(p.cooldownMs-((world.player.cd[id]||5)-5)*1000)<1e-8);
  assert.equal(p.eqt,s.eqt??-2);assert.equal(p.horse,s.horse||0);assert.equal(p.form,k.form);assert.equal(p.phys,!!s.phys);
  for(const [field,start,type]of [['mp',100000,0],['st',100000,1],['hp',100001,2]])assert.equal(world.player[field],start-(p.costType===type?cost:0));
  checked++;
 }
 assert.throws(()=>privateSkillPolicy({lvl:200,skills:{[id]:g.max+1}},+id),/private-skill-level/);
 if(g.req>1)assert.throws(()=>privateSkillPolicy({lvl:g.req-1,skills:{[id]:1}},+id),/private-skill-level/);
}
for(const id of [0,-1,1.5,'10',999999])assert.throws(()=>privateSkillPolicy({lvl:200,skills:{[id]:1}},id),/private-skill-id/);
for(const level of [undefined,0,-1,1.5,'1',Infinity,NaN])assert.throws(()=>privateSkillPolicy({lvl:200,skills:{10:level}},10),/private-unlearned-skill/);
for(const level of [undefined,0,-1,1.5,'200',201,Infinity,NaN])assert.throws(()=>privateSkillPolicy({lvl:level,skills:{10:1}},10),/private-skill-level/);
const p=privateSkillPolicy({lvl:200,skills:{10:1}},10);p.cost=999999;assert.notEqual(privateSkillPolicy({lvl:200,skills:{10:1}},10).cost,999999);
const parity=spawnSync(process.execPath,['tools/chuan-hoa/private-skill-policy.mjs','--kiem'],{encoding:'utf8'});assert.equal(parity.status,0,parity.stdout+parity.stderr);
assert.ok(checked>4000);assert.equal(unsupported,63);
console.log(`Private cast policy: ${checked} supported skill/level snapshots match actual client resource payment, cooldown and range; ${unsupported} unavailable roots fail closed; ids/learning/caps/character levels and generated parity checked. No cast ledger or hit activation implied.`);
