import {selectRevivalPoints} from '../src/game/revival.js';
import {filterFunctionalNpcs} from '../src/game/npc-functions.js';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {GameMap} from '../src/game/map.js';
import {docFull} from './chuan-hoa/lib.mjs';
import {movementTerrain,movementLanding} from '../backend/src/movement-terrain.js';
import {validQcSpawn} from '../backend/src/quai-chung-spawn.js';

const root=new URL('../',import.meta.url),read=p=>readFileSync(new URL(p,root)),json=p=>JSON.parse(read(p));
const paths=['assets/web/map/map.json','assets/web/map/full/index.json','assets/data/revive.json','assets/data/mapnpcs.json','assets/data/npc-them.json','assets/data/npcdialog.json','backend/src/phong-lang-do.json','src/game/map.js','src/game/revival.js','src/game/npc-functions.js','backend/src/movement-terrain.js','backend/src/movement-terrain-extra.json','backend/src/quai-chung-config.json','backend/src/quai-chung-spawn.js','tools/sinh-travel-catalog.mjs','tools/bo-sung-xa-phu.mjs','docs/FINAL-INTEGRATION-20261114/group3-carriage-source.json','docs/AUDIT-ONLINE-20261113-2237/xa-phu-source.json','docs/AUDIT-ONLINE-20261113-2237/xa-phu-lam-an-source.json'];
const main=read('src/game/main.js').toString();
const contracts=['zoneNpcs','revivePoints'].map(name=>main.match(new RegExp(`function ${name}\\(.*?\\) \\{[\\s\\S]*?\\n\\}`))?.[0]);
contracts.push(main.match(/const TK_BD = .*;/)?.[0],main.match(/const capVao = .*;/)?.[0]);
if(contracts.some(c=>!c))throw Error('travel-client-contract');
const base=json(paths[0]),full=docFull(),maps={...base,maps:{...base.maps,...full.maps}},grids={...base.jmo,...full.jmo};
const P={maps,revive:json(paths[2]),mapNpcs:json(paths[3]),npcThem:json(paths[4])},scripts={...json(paths[5]).scripts,...P.npcThem.scripts},pld=json(paths[6]);
P.npcDlg={...json(paths[5]),scripts};
const zoneNpcs=Function('P','zone','laPh','laTk','filterFunctionalNpcs',contracts[0]+';return zoneNpcs(zone);');
const revivePoints=(P,zone,map)=>selectRevivalPoints(zone,map,P,null);
const signup=Function(contracts[2]+';return TK_BD;')();
const MIN_LEVEL_FIX={341:75,342:75};
const offered=[...base.zones,...full.zones.filter(z=>!base.zones.some(b=>b.map===z.map))].filter(z=>['thành','thôn','chính','phụ'].includes(z.kind)&&!z.chiThuyen),zones={};
for(const zone of offered){
  const image=maps.maps[zone.map],map=new GameMap(zone.map,image,grids[image.jmo],null,base),town=['thành','thôn'].includes(zone.kind);
  // The existing client chooses a random walkable cell for ordinary farm entry.
  // Pin one such cell in the server catalog; never use destination request x/y.
  const candidate=zone.id===pld.nam?pld.vao:(town?revivePoints(P,zone,map)[0]:null)??map.randomSpot(()=>0.5);
  const landing=candidate&&movementLanding(zone.id,...candidate);
  if(!landing||!map.walkable(landing.x,landing.y)||!validQcSpawn(movementTerrain(zone.id),landing.x,landing.y))throw Error(`travel-landing:${zone.id}`);
  const providers=town?zoneNpcs(P,zone,()=>false,()=>false,filterFunctionalNpcs).flatMap(n=>{
    const services=[...new Set(Object.values(scripts[n.script]?.nodes||{}).flatMap(node=>node.opts||[]).map(option=>option[1]).filter(action=>['WayPointFun','StationFun','TownPortalFun'].includes(action)))].sort();
    return services.length?[{script:n.script,x:n.x,y:n.y,services}]:[];
  }):[];
  if(town&&!providers.length)throw Error(`travel-provider:${zone.id}`);
  zones[zone.id]={kind:zone.kind,minLevel:town?1:Math.max(1,MIN_LEVEL_FIX[zone.id]||0,zone.lo|0),at:[landing.x,landing.y],providers};
}
for(const at of signup.at)if(!validQcSpawn(movementTerrain(signup.z),...at))throw Error('travel-signup-landing');
const sources=Object.fromEntries(paths.map(p=>[p,createHash('sha256').update(read(p)).digest('hex')]));
sources['src/game/main.js#travel']=createHash('sha256').update(contracts.join('\n')).digest('hex');
writeFileSync(new URL('backend/src/travel-catalog.json',root),JSON.stringify({sources,signup,zones},null,2)+'\n');
console.log(JSON.stringify({destinations:Object.keys(zones).length,towns:Object.values(zones).filter(z=>z.providers.length).length,providers:Object.values(zones).reduce((n,z)=>n+z.providers.length,0)}));
