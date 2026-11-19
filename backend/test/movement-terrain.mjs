import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {GameMap} from '../../src/game/map.js';
import {docFull} from '../../tools/chuan-hoa/lib.mjs';
import {serverRoute} from '../src/server-geometry.js';
import {serverTransfer} from '../src/server-transfer.js';
const {movementTerrain,movementLanding}=await import('../src/movement-terrain.js');
const read=path=>readFileSync(new URL('../../'+path,import.meta.url));
const base=JSON.parse(read('assets/web/map/map.json')),full=docFull();
const source=read('src/game/main.js').toString(),merge=source.match(/function mergeFullMaps\(maps, hud, full\) \{[\s\S]*?\n\}/)?.[0];assert.ok(merge);
const merged=structuredClone(base);Function('maps','hud','full',merge+';mergeFullMaps(maps,hud,full);')(merged,{M:{minimap:{maps:{}}}},full);
const data=JSON.parse(read('backend/src/movement-terrain-extra.json'));
for(const [path,hash] of Object.entries(data.sources))assert.equal(createHash('sha256').update(path==='src/game/main.js#mergeFullMaps'?merge:read(path)).digest('hex'),hash,'source drift '+path);
assert.equal(merged.zones.length,58);assert.deepEqual(Object.keys(data.catalog).map(Number).sort((a,b)=>a-b),merged.zones.map(z=>z.id).sort((a,b)=>a-b));
assert.equal(Object.keys(data.zones).length,13);
console.log('PASS terrain registry covers all 58 actual client catalog zones with tracked source hashes');
let count=0;
for(const zone of merged.zones){
  const image=merged.maps[zone.map],map=new GameMap(zone.map,image,merged.jmo[image.jmo],null,merged),p=movementTerrain(zone.id);
  assert.ok(p,'missing '+zone.id);assert.deepEqual(p.bounds,{width:image.w,height:image.h});
  const grid=p.walkable,bits=Buffer.from(grid.bits,'base64');assert.deepEqual([grid.gw,grid.gh,grid.cw,grid.ch],[map.gw,map.gh,map.cw,map.ch]);
  for(let i=0;i<map.grid.length;i++)assert.equal((bits[i>>3]>>(i&7))&1,map.grid[i],'terrain cell '+zone.id+':'+i);
  const point=map.center(map.cells[0]);assert.equal(serverRoute(p,point,point,0).status,'reachable');count+=map.grid.length;
}
assert.equal(movementTerrain(99999),null);assert.equal(movementTerrain(0),null);
console.log('PASS every one of '+count+' cells matches real GameMap, including the largest town profile');
assert.deepEqual(movementLanding(37,5000,5000),{z:37,x:5052,y:5022});
assert.deepEqual(movementLanding(53,6464,4686),{z:53,x:6464,y:4686});
assert.equal(movementLanding(380,1600,1600),null);assert.equal(movementLanding(99999,1,1),null);
console.log('PASS trusted landing keeps valid points, repairs nearby server destinations and refuses unsupported/far ones');
for(const [zone,x,y] of [[0,100,100],[380,1600,1600],[99999,1,1]]){
  const hero={viTri:{z:319,x:100,y:100},srv:{vt:{z:319,x:100,y:100,t:1},marker:'keep'}},before=structuredClone(hero);
  assert.throws(()=>serverTransfer(hero,zone,x,y));assert.deepEqual(hero,before);
}
console.log('PASS rejected server destinations cannot mutate either saved position or movement budget');
