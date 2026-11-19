import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {GameMap} from '../src/game/map.js';
import {docFull} from './chuan-hoa/lib.mjs';
const root=new URL('../',import.meta.url),read=p=>readFileSync(new URL(p,root)),hash=b=>createHash('sha256').update(b).digest('hex');
const paths=['assets/web/map/map.json','assets/web/map/full/index.json','assets/data/revive.json','src/game/map.js'];
const buffers=Object.fromEntries(paths.map(p=>[p,read(p)])),base=JSON.parse(buffers[paths[0]]),full=docFull(),revive=JSON.parse(buffers[paths[2]]);
const main=read('src/game/main.js').toString(),contract=main.match(/function revivePoints\(zone, map\) \{[\s\S]*?\n\}/)?.[0],start=main.match(/const START_ZONE = (\d+);/)?.[0];
if(!contract||!start)throw Error('Missing client entry contract');
const zone=Number(start.match(/\d+/)[0]),z=[...base.zones,...full.zones].find(z=>z.id===zone),images={...base.maps,...full.maps},grids={...base.jmo,...full.jmo},image=images[z?.map];
if(!image?.client?.region||!revive.maps[image.client.id])throw Error('Missing canonical start map/revive');
const map=new GameMap(z.map,image,grids[image.jmo],null,base),[rx,ry]=image.client.region,points=[];
for(const [lx,ly] of Object.values(revive.maps[image.client.id])){
  const x=(lx-rx*512)*base.scale,y=((ly-ry*1024)/2)*base.scale,cx=Math.min(map.w-150,Math.max(150,x)),cy=Math.min(map.h-150,Math.max(150,y));
  if(Math.hypot(cx-x,cy-y)>300)continue;
  const cell=map.nearestCell(cx,cy,20);if(cell>=0){const [px,py]=map.center(cell);points.push({z:zone,x:px,y:py});}
}
if(!points.length)throw Error('No walkable canonical start');
const sources=Object.fromEntries(paths.map(p=>[p,hash(buffers[p])]));sources['src/game/main.js#entry']=hash(start+'\n'+contract);
writeFileSync(new URL('backend/src/movement-entry.json',root),JSON.stringify({sources,initial:points[0]},null,2)+'\n');
console.log(JSON.stringify({initial:points[0],revivePoints:points.length}));
