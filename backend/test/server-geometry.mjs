import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GameMap,ldist} from '../../src/game/map.js';
const {serverRoute}=await import('../src/server-geometry.js');
const profile=rows=>{const gw=rows[0].length,gh=rows.length,bits=Buffer.alloc(Math.ceil(gw*gh/8));for(let y=0;y<gh;y++)for(let x=0;x<gw;x++)if(rows[y][x]==='.')bits[(y*gw+x)>>3]|=1<<((y*gw+x)&7);return{bounds:{width:gw*10,height:gh*5},walkable:{gw,gh,cw:10,ch:5,bits:bits.toString('base64')}};};
const point=(x,y)=>[x*10+5,y*5+2.5];
const route=(p,a,b,budget=1000,limits)=>serverRoute(p,a,b,budget,limits);
const dist=points=>points.slice(1).reduce((d,p,i)=>d+ldist(...points[i],...p),0);
{
  const p=profile(['.....','..#..','..#..']);
  const a=point(0,1),b=point(4,1),r=route(p,a,b,100);
  assert.equal(r.status,'reachable');assert.ok(r.distance>40&&r.distance<=100);assert.equal(r.distance,dist(r.points));
  assert.deepEqual(r.points[0],a);assert.deepEqual(r.points.at(-1),b);
  assert.equal(route(p,a,b,39).status,'blocked');
  assert.notEqual(route(p,a,b,40).status,'reachable','cannot charge a straight line through a wall');
  console.log('PASS blocked straight segments use a feasible detour and charge its full logical length');
}
{
  assert.equal(route(profile(['.#','#.']),point(0,0),point(1,1)).status,'blocked');
  const p=profile(['..','..']);
  assert.equal(route(p,point(0,0),point(0,1),9).status,'blocked');
  assert.equal(route(p,point(0,0),point(0,1),10).status,'reachable');
  for(const b of [[-1,2],[20,2],[5,10],[NaN,2],[Infinity,2]])assert.notEqual(route(p,point(0,0),b).status,'reachable');
  assert.equal(route(profile(['.#']),point(0,0),point(1,0)).status,'blocked');
  console.log('PASS no corner cutting, logical y scale and invalid endpoints cannot grant movement');
}
{
  const p=profile(['.....','..#..','..#..']);
  const r=route(p,point(0,1),point(4,1),100,{maxNodes:1,maxCells:16});
  assert.equal(r.status,'unknown');assert.ok(r.visited<=1&&r.cells<=16);
  assert.equal(route(null,point(0,0),point(1,0)).status,'unknown');
  console.log('PASS missing terrain or exhausted work returns unknown without a movement grant');
}
// Independent tiny-grid graph reachability, exhaustive 3x3 obstacle masks.
for(let mask=0;mask<512;mask++){
  const rows=Array.from({length:3},(_,y)=>Array.from({length:3},(_,x)=>(mask&(1<<(y*3+x)))?'#':'.').join(''));
  const ok=(x,y)=>x>=0&&y>=0&&x<3&&y<3&&rows[y][x]==='.';
  const queue=ok(0,0)?[[0,0]]:[],seen=new Set(queue.map(([x,y])=>y*3+x));
  for(let i=0;i<queue.length;i++){const [x,y]=queue[i];for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if((!dx&&!dy)||!ok(x+dx,y+dy)||(dx&&dy&&(!ok(x+dx,y)||!ok(x,y+dy))))continue;const id=(y+dy)*3+x+dx;if(!seen.has(id)){seen.add(id);queue.push([x+dx,y+dy]);}}}
  const r=route(profile(rows),point(0,0),point(2,2));
  assert.equal(r.status,seen.has(8)?'reachable':'blocked','mask '+mask);
}
console.log('PASS all 512 tiny grids match independent reachability without corner cutting');
const base=JSON.parse(readFileSync(new URL('../../assets/web/map/map.json',import.meta.url)));
const full=JSON.parse(readFileSync(new URL('../../assets/web/map/full/index.json',import.meta.url)));
const profiles=JSON.parse(readFileSync(new URL('../src/quai-chung-config.json',import.meta.url)));
for(const [zone,a,b] of [[2,[2148,1746],[2196,1746]],[21,[516,1290],[564,1290]],[56,[324,558],[372,558]],[70,[228,1938],[276,1938]]]){
  const z=base.zones.find(z=>z.id===zone),image={...base.maps,...full.maps}[z.map];
  const map=new GameMap(z.map,image,{...base.jmo,...full.jmo}[image.jmo],null,base);
  assert.equal(map.clear(...a,...b),false);assert.ok(map.path(...a,...b));
  const r=route(profiles.zones[zone],a,b,100);
  assert.equal(r.status,'reachable');assert.ok(r.distance>48&&r.distance<=100);
  for(let i=1;i<r.points.length;i++)assert.ok(map.clear(...r.points[i-1],...r.points[i]),'invalid segment '+zone);
  assert.equal(r.distance,dist(r.points));
}
console.log('PASS returned detours on four source maps are valid in the real client GameMap');
