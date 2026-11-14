import assert from 'node:assert/strict';
import {QUAI_CHUNG as QC} from '../src/phong/quai-chung.js';
import PROFILES from '../src/quai-chung-config.json';
import {validQcSpawn} from '../src/quai-chung-spawn.js';
import {svInfo} from '../src/util.js';
import {QC_ENABLED_ZONES,qcZoneEnabled} from '../src/quai-chung-rules.js';

const enabled=svInfo({}).luat.quaiChung.bai;
const disabled=Object.keys(PROFILES.zones).map(Number).filter(zone=>!enabled.includes(zone));
assert.ok(disabled.length,'fixture must include profiles which are not enabled');
function point(profile){
  for(let y=0;y<profile.bounds.height;y+=profile.walkable.ch)
    for(let x=0;x<profile.bounds.width;x+=profile.walkable.cw)if(validQcSpawn(profile,x,y))return [x,y];
  throw Error('profile has no valid spawn');
}
function setup(zone,legacy=false){
  const messages=[],sock={uid:1,characterId:1,o:0,ten:'Owner',tk:'owner',zone,lvl:75,chiso:{dmg:[100000,100000]},ws:{send:value=>messages.push(JSON.parse(value))}};
  const ph={env:{},socks:new Set([sock]),qc:new Map()};
  if(legacy)ph.qc.set(zone,{seq:1,t:1,chu:sock.ten,bossCredit:250,mobs:new Map([[1,{u:1,tpl:PROFILES.zones[zone].normal[0],lvl:75,se:0,hpMax:10,hp:10,x:1,y:1,boss:0,ta:0,dmg:new Map()}]])});
  return {ph,sock,messages};
}
let failed=0;
function test(name,fn){try{fn();console.log('PASS '+name);}catch(error){failed++;console.error('FAIL '+name,error.message);}}
test('all disabled profiles return an empty inactive view without creating a room',()=>{
  for(const zone of disabled){
    const {ph,sock,messages}=setup(zone);QC.vao(ph,sock,zone);
    assert.equal(ph.qc.size,0,'disabled join cannot appoint a host or create QC state at '+zone);
    assert.equal(messages.at(-1)?.p.cap,0);assert.deepEqual(messages.at(-1)?.p.q,[]);
  }
});
test('a valid host and walkable spawn cannot activate a disabled profile',()=>{
  for(const zone of disabled){
    const {ph,sock}=setup(zone,true),before=structuredClone(ph.qc),profile=PROFILES.zones[zone],[x,y]=point(profile);
    QC.sinh(ph,zone,[[profile.normal[0],profile.level,0,1,x,y,0,0]],sock);
    assert.deepEqual(ph.qc,before,'disabled spawn must retain legacy state at '+zone);
    assert.equal(QC.laChu(ph,zone,sock),false);
  }
});
test('disabled attacks cannot alter legacy HP, budget, boss credit or rewards',()=>{
  for(const zone of disabled){
    const {ph,sock}=setup(zone,true),before=structuredClone(ph.qc);
    const pending={_grants:[{id:'already-earned',kn:5}],kn:5,tin:[]};ph.qcCho=new Map([['earlier',pending]]);
    const oldRewards=structuredClone(ph.qcCho);
    QC.dam(ph,sock,zone,{d:[[1,1]]});
    assert.deepEqual(ph.qc,before);assert.equal(ph.qcDon,undefined);
    assert.deepEqual(ph.qcCho,oldRewards);
  }
});
test('disabled cleanup and broadcasts preserve legacy monsters without exposing them',()=>{
  for(const zone of disabled){
    const {ph,sock,messages}=setup(zone,true),before=structuredClone(ph.qc);
    QC.bo(ph,zone,[1],sock);QC.gui(ph,zone);
    assert.deepEqual(ph.qc,before);assert.equal(messages.length,0);
  }
});
test('the advertised enabled zone retains host, spawn and combat behavior',()=>{
  assert.deepEqual(enabled,[319]);
  const {ph,sock,messages}=setup(319),profile=PROFILES.zones[319],[x,y]=point(profile);
  QC.vao(ph,sock,319);assert.equal(ph.qc.get(319).chu,sock.ten);assert.ok(messages.at(-1).p.cap>0);
  QC.sinh(ph,319,[[profile.normal[0],profile.level,0,1,x,y,0,0]],sock);
  const q=ph.qc.get(319),mob=[...q.mobs.values()][0];assert.ok(mob);
  const hp=mob.hp;sock.chiso={dmg:[1,1]};QC.dam(ph,sock,319,{d:[[mob.u,1]]});assert.equal(mob.hp,hp-1);
});
test('mutating a client rules response cannot change the enabled-zone policy',()=>{
  const rules=svInfo({}).luat.quaiChung;rules.bai.push(disabled[0]);
  assert.deepEqual(svInfo({}).luat.quaiChung.bai,[319]);
  const {ph,sock}=setup(disabled[0]);QC.vao(ph,sock,disabled[0]);assert.equal(ph.qc.size,0);
});
test('the policy is immutable and does not coerce malformed zone identifiers',()=>{
  assert.equal(Object.isFrozen(QC_ENABLED_ZONES),true);
  assert.throws(()=>QC_ENABLED_ZONES.push(disabled[0]),TypeError);
  for(const value of ['319',319.5,NaN,Infinity,null,undefined,{},[],true])assert.equal(qcZoneEnabled(value),false);
  assert.equal(qcZoneEnabled(319),true);
});
test('ordinary, hedgehog and scenery rooms retain a stateless QC read reply',()=>{
  for(const zone of [0,37,53]){
    const {ph,sock,messages}=setup(zone);QC.vao(ph,sock,zone);
    assert.equal(ph.qc.size,0);assert.equal(messages.length,1);
    assert.deepEqual({...messages[0].p,gio:0},{bai:zone,gio:0,sv:0,chu:'',cap:0,q:[],hp:[]});
  }
});
if(failed)throw Error(failed+' enabled-zone checks failed');
