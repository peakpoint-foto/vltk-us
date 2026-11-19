import {filterFunctionalNpcs} from '../../src/game/npc-functions.js';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {GameMap} from '../../src/game/map.js';
import {docFull} from '../../tools/chuan-hoa/lib.mjs';
import {movementTerrain} from '../src/movement-terrain.js';
import {validQcSpawn} from '../src/quai-chung-spawn.js';
const root=new URL('../../',import.meta.url),read=p=>readFileSync(new URL(p,root)),json=p=>JSON.parse(read(p));
const catalog=json('backend/src/travel-catalog.json'),main=read('src/game/main.js').toString();
const contracts=['zoneNpcs','revivePoints'].map(name=>main.match(new RegExp(`function ${name}\\(.*?\\) \\{[\\s\\S]*?\\n\\}`))?.[0]);
contracts.push(main.match(/const TK_BD = .*;/)?.[0],main.match(/const capVao = .*;/)?.[0]);
assert.ok(contracts.every(Boolean));
for(const [path,expected] of Object.entries(catalog.sources))assert.equal(createHash('sha256').update(path==='src/game/main.js#travel'?contracts.join('\n'):read(path)).digest('hex'),expected,'source drift '+path);
const base=json('assets/web/map/map.json'),full=docFull(),maps={...base,maps:{...base.maps,...full.maps}},grids={...base.jmo,...full.jmo};
const zones=[...base.zones,...full.zones.filter(z=>!base.zones.some(b=>b.map===z.map))],offered=zones.filter(z=>['thành','thôn','chính','phụ'].includes(z.kind)&&!z.chiThuyen);
assert.equal(offered.length,48);assert.deepEqual(Object.keys(catalog.zones).map(Number).sort((a,b)=>a-b),offered.map(z=>z.id).sort((a,b)=>a-b));
const contract=contracts[0],P={maps,mapNpcs:json('assets/data/mapnpcs.json'),npcThem:json('assets/data/npc-them.json')},scripts={...json('assets/data/npcdialog.json').scripts,...P.npcThem.scripts};
P.npcDlg={...json('assets/data/npcdialog.json'),scripts};
for(const zone of offered){
  const entry=catalog.zones[zone.id],image=maps.maps[zone.map],map=new GameMap(zone.map,image,grids[image.jmo],null,base);
  const MIN_LEVEL_FIX={341:75,342:75};
  assert.equal(entry.minLevel,['chính','phụ'].includes(zone.kind)?Math.max(1,MIN_LEVEL_FIX[zone.id]||0,zone.lo|0):1);
  assert.ok(map.walkable(...entry.at),'client landing '+zone.id);assert.ok(validQcSpawn(movementTerrain(zone.id),...entry.at),'server landing '+zone.id);
  if(['thành','thôn'].includes(zone.kind)){
    const actual=Function('P','zone','laPh','laTk','filterFunctionalNpcs',contract+';return zoneNpcs(zone);')(P,zone,()=>false,()=>false,filterFunctionalNpcs);
    const providers=actual.flatMap(n=>{
      const services=[...new Set(Object.values(scripts[n.script]?.nodes||{}).flatMap(node=>node.opts||[]).map(option=>option[1]).filter(action=>['WayPointFun','StationFun','TownPortalFun'].includes(action)))].sort();
      return services.length?[{script:n.script,x:n.x,y:n.y,services}]:[];
    });
    assert.ok(providers.length);assert.deepEqual(entry.providers,providers,'server must use actual client providers '+zone.id);
  }else assert.deepEqual(entry.providers,[]);
}
for(const id of [80,100,162])assert.equal(catalog.zones[id].kind,'thành');
assert.equal(catalog.zones[3360],undefined);assert.equal(catalog.zones[380],undefined);assert.equal(catalog.zones[580],undefined);assert.equal(catalog.zones[853],undefined);
const pld=json('backend/src/phong-lang-do.json');assert.deepEqual(catalog.zones[pld.nam].at,pld.vao);
assert.deepEqual(catalog.signup,{z:325,at:[[888,2040],[1584,924]]});
for(const at of catalog.signup.at)assert.ok(validQcSpawn(movementTerrain(325),...at));
console.log('PASS source-bound 48 destinations, levels, actual providers, client/server walkability, PLD and signup landings');
