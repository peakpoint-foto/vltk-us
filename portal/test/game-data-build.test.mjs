import test from 'node:test';
import assert from 'node:assert/strict';
import {buildGameEntries,GAME_SOURCES} from '../../tools/wiki/game-adapters.mjs';
import {buildCatalog,REQUIRED_SOURCES,verifySources,hash} from '../../tools/wiki/adapters.mjs';
import {validateCatalog,publicCatalog} from '../../backend/src/wiki/schema.js';
const time='2026-11-15T00:00:00Z';
const fixture=()=>({
  maps:{maps:{10:{w:100,h:100},30:{w:100,h:100}},zones:[{id:10,n:'Bãi A',map:'10',kind:'chính',lo:1,hi:10,m:[1,2,3]},{id:30,n:'Chiến trường',map:'30',kind:'tongkim',m:[4]}]},
  full:{maps:{c20:{w:100,h:100}},zones:[{id:20,n:'Thôn A',map:'c20',kind:'thôn',m:[1]}]},
  mapInfo:{maps:{10:{name:'Bãi A',type:'Field',autoLevel:[15,15]},20:{name:'Thôn A',type:'Village',autoLevel:null}}},
  zoneMobs:{10:[4]},names:{10:'Bãi A',20:'Thôn A'},validZones:{zone:[10,20,30]},levels:{bai:{10:[15,15]}},
  monsters:{mons:{1:{n:'Sói',anim:'private-animation-code'},2:{n:'Trùng'},3:{n:'Trùng'},4:{n:'Chưa gặp'}}},
  health:{maxLevel:50,mobs:Object.fromEntries([1,2,3,4].map(id=>[id,{life:[0,1,2,3,4]}])),pool:Object.fromEntries([0,1,2,3,4].map(n=>[n,Array.from({length:50},(_,i)=>(n+1)*100+i)]))},
  items:{items:{'townportal:1':{n:'Thổ địa phù',phu:1,intro:'PC text must not become a verified claim'}}},
  legacy:{nhom:[{id:'banDo',muc:[{id:'10'},{id:'99'}]},{id:'quai',muc:[{id:'1'},{id:'4'}]},{id:'vatPham',muc:[{id:'townportal:1'}]},{id:'huongDan',muc:[{id:'baiTrain'}]}]},
});
const build=game=>buildGameEntries({game,verifiedAt:time});
test('map facts use agreeing client/server levels, merge real towns and publish only resolvable relations',()=>{
  const r=build(fixture()),map=r.entries.find(e=>e.key==='map:10'),town=r.entries.find(e=>e.key==='map:20');
  assert.ok(map.facts.some(f=>f.label==='Cấp quái thường'&&f.value===15));assert.ok(!map.facts.some(f=>f.value==='1–10'));
  assert.deepEqual(map.relations,[{type:'Quái thường',targetKey:'monster:1'}]);assert.deepEqual(town.relations,[]);
  assert.deepEqual(r.entries.find(e=>e.key==='monster:1').relations,[{type:'Nơi gặp',targetKey:'map:10'}]);
  const c={schemaVersion:1,dataVersion:'a'.repeat(64),generatedAt:time,verifiedAt:time,sourceManifest:[{path:'fixture',sha256:'a'.repeat(64)}],entries:r.entries};assert.equal(validateCatalog(c).ok,true);assert.doesNotMatch(JSON.stringify(publicCatalog(c)),/private-animation|PC text|pool|sourceManifest/);
});
test('monster health is explicitly a level50 base comparison for five elements, not boss or live balanced health',()=>{
  const e=build(fixture()).entries.find(e=>e.key==='monster:1');assert.deepEqual(e.facts.map(f=>f.value),[149,249,349,449,549]);
  for(const fact of e.facts)assert.match(fact.label,/cấp 50/);assert.match(e.summary,/sinh lực gốc/i);
});
test('inactive legacy data, event zones and duplicate names are held with explicit reasons',()=>{
  const r=build(fixture());for(const key of ['map:99','map:30','monster:2','monster:3','monster:4','guide:baiTrain'])assert.ok(r.review.some(e=>e.key===key&&e.reason),key);
  assert.ok(!r.entries.some(e=>['monster:2','monster:3','map:30'].includes(e.key)));
  const item=r.entries.find(e=>e.key==='item:townportal:1');assert.ok(item.facts.some(f=>f.value===1));assert.doesNotMatch(item.summary,/PC text|tùy ý/i);
});
test('effective spawn rules use fallback only when needed and never spawn ordinary monsters in towns',()=>{
  const game=fixture();game.maps.zones[0].m=[999];game.zoneMobs[10]=[1];const r=build(game);assert.ok(r.entries.some(e=>e.key==='monster:1'));assert.deepEqual(r.entries.find(e=>e.key==='map:20').relations,[]);
});
test('conflicting levels/names, missing runtime geometry and unsupported sources never become confident public entries',()=>{
  for(const change of [g=>g.levels.bai[10]=[20,20],g=>g.names[10]='Tên khác',g=>delete g.maps.maps[10],g=>g.validZones.zone=[20,30]]){const g=fixture();change(g);const r=build(g);assert.ok(!r.entries.some(e=>e.key==='map:10'));assert.ok(r.review.some(e=>e.key==='map:10'));}
  const broken=fixture();broken.health.pool[0][49]=-1;assert.throws(()=>build(broken),/health|sinh lực/i);
});
test('world profile requires its complete consumer manifest and stable versioning',()=>{
  const sources={medicines:{items:{'potion:1':{n:'Thuốc'}}},heal:{heal:{'potion:1':{hp:[10,10]}}},game:fixture()};
  const manifest={profiles:['world-v1'],verifiedAt:time,sources:[...new Set([...REQUIRED_SOURCES,...GAME_SOURCES])].map(path=>({path,sha256:hash('fixture')}))};
  const first=buildCatalog({sources,manifest,generatedAt:time});assert.ok(first.entries.some(e=>e.kind==='map'));assert.equal(first.dataVersion,buildCatalog({sources,manifest,generatedAt:'2026-11-16T00:00:00Z'}).dataVersion);
  assert.throws(()=>buildCatalog({sources,manifest:{...manifest,sources:manifest.sources.filter(s=>s.path!=='src/game/world.js')},generatedAt:time}),/missing source/);
  const files=new Map(manifest.sources.map(s=>[s.path,'fixture']));verifySources(manifest,files);files.set('src/game/world.js','changed runtime');assert.throws(()=>verifySources(manifest,files),/changed source/);
});
test('known capital and village classifications are translated into Vietnamese',()=>{
  for(const [type,label] of [['Capital','Kinh thành'],['Country','Thôn trấn']]){const game=fixture();game.mapInfo.maps[20].type=type;const town=build(game).entries.find(e=>e.key==='map:20');assert.ok(town);assert.ok(town.facts.some(f=>f.value===label));}
});
