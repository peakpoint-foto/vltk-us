// Supplemental terrain for the actual client catalog. Reuse the 45 QC grids.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {GameMap} from '../src/game/map.js';
import {docFull} from './chuan-hoa/lib.mjs';
const root=new URL('../',import.meta.url),read=path=>readFileSync(new URL(path,root)),hash=data=>createHash('sha256').update(data).digest('hex');
const paths=['assets/web/map/map.json','assets/web/map/full/index.json','src/game/map.js','backend/src/quai-chung-config.json'];
const buffers=Object.fromEntries(paths.map(path=>[path,read(path)]));
const base=JSON.parse(buffers[paths[0]]),full=docFull(),qc=JSON.parse(buffers[paths[3]]);
const merge=read('src/game/main.js').toString().match(/function mergeFullMaps\(maps, hud, full\) \{[\s\S]*?\n\}/)?.[0];
if(!merge)throw Error('Missing client mergeFullMaps contract');
const images={...base.maps,...full.maps},obstacles={...base.jmo,...full.jmo},zones=[...base.zones];
for(const z of full.zones)if(!zones.some(existing=>existing.map===z.map))zones.push(z);
const catalog={},extra={},compiled=new Map();let cells=0;
for(const zone of zones){
  if(!Number.isSafeInteger(zone.id)||catalog[zone.id])throw Error('Duplicate/invalid catalog zone '+zone.id);
  catalog[zone.id]={map:zone.map,kind:zone.kind};
  if(qc.zones[zone.id])continue;
  if(!compiled.has(zone.map)){
    const image=images[zone.map];if(!image)throw Error('Missing image '+zone.map);
    const map=new GameMap(zone.map,image,obstacles[image.jmo],null,base);
    if(!map.grid||map.grid.length>2000000||map.gw*map.cw!==image.w||map.gh*map.ch!==image.h)throw Error('Unsupported terrain '+zone.id);
    const bits=Buffer.alloc(Math.ceil(map.grid.length/8));for(let i=0;i<map.grid.length;i++)if(map.grid[i])bits[i>>3]|=1<<(i&7);
    compiled.set(zone.map,{bounds:{width:image.w,height:image.h},walkable:{gw:map.gw,gh:map.gh,cw:map.cw,ch:map.ch,bits:bits.toString('base64')}});cells+=map.grid.length;
  }
  extra[zone.id]=compiled.get(zone.map);
}
const sources=Object.fromEntries(paths.map(path=>[path,hash(buffers[path])]));sources['src/game/main.js#mergeFullMaps']=hash(merge);
const output={sources,catalog,zones:extra};
writeFileSync(new URL('backend/src/movement-terrain-extra.json',root),JSON.stringify(output,null,2)+'\n');
console.log(JSON.stringify({catalog:zones.length,supplemental:Object.keys(extra).length,cells}));
