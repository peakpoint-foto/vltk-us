import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
const modulePath = new URL('../../src/game/sonhap-hud.js', import.meta.url).href;
const api = await import(modulePath).catch(() => ({}));
test('Sơ nhập exposes a read-only HUD projection', () => assert.equal(typeof api.soNhapHud, 'function'));
const view = h => api.soNhapHud(h);
test('new character and collection progress come from Task1000/1065', () => {
  assert.match(JSON.stringify(view({})), /Long Ngũ/);
  const h={taskPc:{1000:10,1065:2},gold:5,exp:7,bag:[]}, before=structuredClone(h);
  const task=view(h);assert.deepEqual(task.td,[2,3]);assert.equal(task.trang,'lam');
  assert.deepEqual(h,before);assert.equal(view({...h,taskPc:{1000:10,1065:3}}).trang,'tra');
});
test('legacy already-collected stages do not request meat again', () => {
  for(const stage of [20,30,190])assert.equal(view({taskPc:{1000:stage}}).trang,'tra');
  assert.deepEqual(view({taskPc:{1000:180,1065:4}}).td,[4,5]);
});
test('server level gates survive reload without a local completion flag', () => {
  for(const [stage,need] of [[60,3],[70,3],[160,5],[170,5],[220,10],[230,10],[280,20],[290,20]]){
    const h={lvl:need-1,taskPc:{1000:stage}};
    assert.equal(view(h).trang,'lam');assert.deepEqual(view(h).td,[need-1,need]);
    assert.equal(view(JSON.parse(JSON.stringify({...h,lvl:need}))).trang,'tra');
  }
});
test('merchants, faction admission and post-admission steps have distinct actions', () => {
  for(const [stage,npc] of [[80,'duocsi'],[90,'duocsi'],[100,'theren'],[110,'theren'],[120,'taphoa'],[130,'taphoa'],[240,'join'],[250,'join'],[360,'tientrang'],[380,'thoren'],[400,'thoren']])
    assert.equal(view({taskPc:{1000:stage}}).guide.npc,npc);
});
test('guide follows faction grouping and reports unknown faction rather than choosing one', () => {
  for(const [fac,npc,zone] of [[0,'aoyunzong',1],[1,'liunanyun',176],[3,'tuoba',37],[9,'liunanyun',176]]){
    const task=view({lastFaction:fac,taskPc:{1000:300}});assert.equal(task.guide.npc,npc);assert.equal(task.guide.zone,zone);
  }
  assert.equal(view({taskPc:{1000:300}}).guide,null);
});
test('letter steps 420/430 point at the faction guide, 440 reports the received bag', () => {
  for(const [fac,npc] of [[0,'aoyunzong'],[1,'liunanyun'],[3,'tuoba']]){
    const v=view({lastFaction:fac,taskPc:{1000:420}});assert.equal(v.guide.npc,npc);assert.equal(v.trang,'tra');
    assert.equal(view({lastFaction:fac,taskPc:{1000:430}}).guide.npc,npc);
  }
  assert.equal(view({taskPc:{1000:420}}).guide,null);
  const done=view({taskPc:{1000:440}});assert.match(JSON.stringify(done),/túi thư/);assert.equal(done.guide,null);
  for(const value of [-1,NaN,Infinity,999,{},'bad',450])assert.match(JSON.stringify(view({taskPc:{1000:value}})),/chưa xác minh/);
});
test('navigation uses existing NPC walking and never executes reward actions', () => {
  assert.equal(typeof api.navigateSoNhap,'function');
  const h={taskPc:{1000:80}},before=structuredClone(h),calls=[],messages=[];
  const npc={name:'Chủ dược điếm'},world={zone:{id:53},npcs:[npc],clickNpc:n=>calls.push(n)};
  api.navigateSoNhap(h,world,s=>messages.push(s));assert.deepEqual(calls,[npc]);assert.deepEqual(h,before);
  world.zone.id=37;api.navigateSoNhap(h,world,s=>messages.push(s));assert.equal(calls.length,1);assert.match(messages.at(-1),/Ba Lăng/);
});
test('faction admission asks for a choice without choosing a faction', () => {
  const calls=[],messages=[];api.navigateSoNhap({taskPc:{1000:240}},{zone:{id:53},npcs:[],clickNpc:n=>calls.push(n)},s=>messages.push(s));
  assert.equal(calls.length,0);assert.match(messages[0],/môn phái/);
});
test('actual Main consumes projection and routes only the new guidance action',()=>{
  const main=readFileSync(new URL('../../src/game/main.js',import.meta.url),'utf8');
  assert.ok(/soNhapHud\(hero\)/.test(main));assert.ok(/navigateSoNhap\(hero,\s*world/.test(main));
  assert.ok(/ten: "Sơ nhập"/.test(main));
});

test('doctor navigation resolves actual committed Ba Lang catalog identity',()=>{
 const catalog=JSON.parse(readFileSync(new URL('../../assets/data/mapnpcs.json',import.meta.url),'utf8'));
 const doctor=catalog.maps[53].talk.find(n=>n.name==='Ngô thần y');assert.ok(doctor);
 const calls=[];api.navigateSoNhap({taskPc:{1000:80}},{zone:{id:53},npcs:[doctor],clickNpc:n=>calls.push(n)},()=>{});
 assert.deepEqual(calls,[doctor]);
});
