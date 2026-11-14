import assert from 'node:assert/strict';
import {GameMap} from '../../src/game/map.js';
import {docJson} from '../../tools/chuan-hoa/lib.mjs';
const full=docJson('assets/web/map/full/index.json'),source=docJson('docs/CHUAN-HOA/three-city-npc-region.json');
for(const[id,tpl]of [[1,199],[78,203]]){
 const meta=full.maps['c'+id],map=new GameMap('c'+id,meta,full.jmo['c'+id],null,{});
 const n=source[id].find(n=>n.tpl===tpl&&/铁匠|药店/.test(n.script));
 const xy=n=>[(n.x-meta.client.region[0]*512)*.75,(n.y-meta.client.region[1]*1024)/2*.75];
 const [ax,ay]=xy(n);
 assert.equal(map.walkable(ax,ay),true,`city${id}: native inner-city service must remain in the playable region`);
 const originalMeta={...meta};delete originalMeta.giu;
 const exterior=new GameMap('c'+id,originalMeta,full.jmo['c'+id],null,{});
 assert.equal(map.walkable(...exterior.center(exterior.cells[0])),true,`city${id}: retain the previously playable exterior too`);
 for(const r of source[id].filter(n=>/(?:铁匠(?:铺老板)?对话|药店老板对话|杂货店老板对话|驿站车夫对话)\.lua$/.test(n.script))){
  const [x,y]=xy(r),k=map.nearestCell(x,y,32);assert.ok(k>=0);
  const [bx,by]=map.center(k);assert.ok(map.path(ax,ay,bx,by,500000)?.length,`city${id} cannot reach native service ${r.tpl}`);
 }
 console.log('OK native inner-city walkability and seven service paths',id);
}
