import assert from 'node:assert/strict';
import {docJson} from '../../tools/chuan-hoa/lib.mjs';
import {GameMap} from '../../src/game/map.js';
import {registeredRevival,selectRevivalPoints} from '../../src/game/revival.js';
const full=docJson('assets/web/map/full/index.json'),revive=docJson('assets/data/revive.json'),crates=docJson('assets/data/vat-ban-do.json');
let count=0;
for(const[id,rows]of Object.entries(crates.maps))for(const crate of rows){
 const zone=full.zones.find(z=>z.id===+id),meta=full.maps[zone.map],map=new GameMap(zone.map,meta,full.jmo[zone.map],null,{}),hero={revival:{map:+id,id:crate.nativeRevPos}};
 const registered=registeredRevival(hero,full.zones,revive);assert.equal(registered.zone,zone);assert.equal(registered.id,crate.nativeRevPos);
 const points=selectRevivalPoints(zone,map,{maps:full,revive},hero);assert.equal(points.length,1,'selected crate ID, not random city points');
 const [x,y]=revive.maps[id][crate.nativeRevPos],wx=(x-meta.client.region[0]*512)*.75,wy=(y-meta.client.region[1]*1024)/2*.75;
 assert.ok(Math.hypot(points[0][0]-wx,(points[0][1]-wy)*2)<70,'native revival location projects to a nearby walkable cell');
 count++;
}
assert.equal(count,32);assert.equal(registeredRevival({revival:{map:37,id:0}},full.zones,revive),null);
assert.equal(registeredRevival({revival:{map:1,id:0}},full.zones,revive)?.id,0,'zero is a valid native ID');
assert.equal(registeredRevival({revival:{map:115,id:53}},full.zones,revive),null,'unpublished sect map cannot become a city destination');
console.log('32 native saved city revival points selected by exact ID; valid0 and unsupported-map fallback checked');
