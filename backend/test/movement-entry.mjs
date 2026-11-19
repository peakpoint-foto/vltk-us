import assert from "node:assert/strict";
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {GameMap} from '../../src/game/map.js';
import {docFull} from '../../tools/chuan-hoa/lib.mjs';
import {initializeMovementAnchor,previousMovementAnchor,savedMovementPosition} from '../src/movement-anchor.js';
import {selectRevivalPoints} from '../../src/game/revival.js';
import {GH} from '../src/gioihan.js';
const root=new URL('../../',import.meta.url),read=p=>readFileSync(new URL(p,root)),hash=b=>createHash('sha256').update(b).digest('hex');
const entry=JSON.parse(read('backend/src/movement-entry.json')),main=read('src/game/main.js').toString(),contract=main.match(/function revivePoints\(zone, map\) \{[\s\S]*?\n\}/)?.[0],start=main.match(/const START_ZONE = (\d+);/)?.[0];
for(const [path,expected] of Object.entries(entry.sources))assert.equal(hash(path==='src/game/main.js#entry'?start+'\n'+contract:read(path)),expected,'source drift '+path);
const base=JSON.parse(read('assets/web/map/map.json')),full=docFull(),revive=JSON.parse(read('assets/data/revive.json'));
const maps={...base,maps:{...base.maps,...full.maps}},z=[...base.zones,...full.zones].find(z=>z.id===entry.initial.z),image=maps.maps[z.map],grid={...base.jmo,...full.jmo}[image.jmo],map=new GameMap(z.map,image,grid,null,base);
// main.js's revivePoints now delegates to the imported selectRevivalPoints; pass it into the sandbox.
const points=Function('P','zone','map','selectRevivalPoints','hero',contract+';return revivePoints(zone,map);')({maps,revive},z,map,selectRevivalPoints,{viTri:{...entry.initial,c:1},srv:{}});
assert.ok(points.some(([x,y])=>x===entry.initial.x&&y===entry.initial.y));assert.ok(map.walkable(entry.initial.x,entry.initial.y));
const enter=main.indexOf('async function vaoGame()'),opened=main.indexOf("const opened=await Net.call('POST','drink-stream'",enter),applied=main.indexOf('Object.assign(hero,opened.nv)',opened),loaded=main.indexOf('await gotoZone(zone, tkDi ?',enter);
assert.ok(enter<opened&&opened<applied&&applied<loaded,'real client must apply committed startup state before choosing its zone');
const hero={viTri:{...entry.initial,c:1},srv:{other:7}};assert.equal(initializeMovementAnchor(hero,1000).ok,true);assert.equal(hero.viTri.c,1);assert.equal(hero.srv.vt.credit,0);
const clock={...hero.srv.vt,credit:123};hero.srv.vt=clock;assert.equal(initializeMovementAnchor(hero,2000).changed,false);assert.deepEqual(hero.srv.vt,clock);
assert.deepEqual(previousMovementAnchor({...hero,srv:{vt:{...clock,t:'broken'}}},2000),{...entry.initial,t:2000,credit:GH.diChuyen.dungSai}); // legacy anchor now carries the burst tolerance
const bad={viTri:{z:580,x:-1,y:-1},srv:{other:7}};assert.equal(initializeMovementAnchor(bad,1000).ok,false);assert.deepEqual(bad,{viTri:{z:580,x:-1,y:-1},srv:{other:7}});
const mismatch={viTri:{z:580},srv:{vt:{...entry.initial,t:1,credit:0}}},mismatchBefore=structuredClone(mismatch);assert.equal(initializeMovementAnchor(mismatch,1000).ok,false);assert.deepEqual(mismatch,mismatchBefore,'private zone must not fall back to a stale public clock');
for(const declared of [53,319,380,580,853,0,53+2**32,'broken'])for(const stored of [53,319,380,580,853]){
  const legacy={viTri:{z:declared},srv:{vt:{z:stored,x:100,y:100,t:1,credit:0}}};
  assert.equal(savedMovementPosition(legacy)?.z??null,declared===stored?stored:null,'fallback cannot cross a declared map');
  if([380,580,853].includes(declared)){const before=structuredClone(legacy),result=initializeMovementAnchor(legacy,1000);if(!result.ok)assert.deepEqual(legacy,before);else assert.equal(result.position.z,declared);}
}
const repaired={viTri:{z:319,x:1e8,y:1e8}};assert.equal(initializeMovementAnchor(repaired,1000).ok,true);assert.deepEqual(repaired.viTri,entry.initial);
console.log('PASS source hashes, actual client revive consumer, startup ordering, preserved credit, legacy and private-anchor policy');
