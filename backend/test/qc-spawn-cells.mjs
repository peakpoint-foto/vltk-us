import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {GameMap} from '../../src/game/map.js';
import {QUAI_CHUNG as QC} from '../src/phong/quai-chung.js';
import PROFILES from '../src/quai-chung-config.json';

let failed=0;
async function check(name,run){try{await run();console.log('PASS',name);}catch(e){failed++;console.error('FAIL',name,e.message);}}
function setup(){const sock={ten:'owner',zone:319};const ph={qc:new Map(),socks:new Set()};QC.vao(ph,sock,319);return {ph,sock,q:ph.qc.get(319)};}
await check('obstacle and discarded component proposals cannot allocate mobs or consume boss credit',()=>{
  for(const [x,y] of [[132,6],[180,6]]){
    const {ph,sock,q}=setup();q.bossCredit=250;
    QC.sinh(ph,319,[[588,75,0,1,x,y,0,0],[589,75,0,1,x,y,1,0]],sock);
    assert.equal(q.mobs.size,0,`accepted ${x},${y}`);assert.equal(q.seq,0);assert.equal(q.bossCredit,250);
  }
});
await check('walkable cells still admit normal and earned boss proposals',()=>{
  const {ph,sock,q}=setup();q.bossCredit=250;
  QC.sinh(ph,319,[[588,75,0,1,100,100,0,0],[589,75,0,1,100,100,1,0]],sock);
  assert.equal(q.mobs.size,2);assert.equal(q.bossCredit,0);
});
await check('compiled cells and server decisions equal GameMap for every cell of all 45 profiles',async()=>{
  const {validQcSpawn}=await import('../src/quai-chung-spawn.js');
  const base=JSON.parse(readFileSync(new URL('../../assets/web/map/map.json',import.meta.url)));
  const full=JSON.parse(readFileSync(new URL('../../assets/web/map/full/index.json',import.meta.url)));
  const meta={...base,maps:{...base.maps,...full.maps},jmo:{...base.jmo,...full.jmo}};
  const algorithm=readFileSync(new URL('../../src/game/map.js',import.meta.url));
  assert.equal(PROFILES.walkableSha256,createHash('sha256').update(algorithm).digest('hex'));
  let cells=0;
  for(const zone of base.zones.filter(z=>z.m?.length)){
    const p=meta.maps[zone.map],g=new GameMap(zone.map,p,meta.jmo[p.jmo],null,meta),profile=PROFILES.zones[zone.id];
    assert.ok(g.grid,`missing source grid ${zone.id}`);
    for(let i=0;i<g.grid.length;i++){
      const [x,y]=g.center(i);
      assert.equal(validQcSpawn(profile,x,y),g.walkable(x,y)&&x>=0&&y>=0&&x<p.w&&y<p.h,`zone ${zone.id} cell ${i}`);
    }
    cells+=g.grid.length;
    assert.equal(validQcSpawn(profile,-1,0),false);assert.equal(validQcSpawn(profile,p.w,0),false);
  }
  console.log('Compared source cells:',cells);
});
await check('missing geometry is closed and exact cell edges follow source flooring',async()=>{
  const {validQcSpawn}=await import('../src/quai-chung-spawn.js');
  assert.equal(validQcSpawn(undefined,100,100),false);
  assert.equal(validQcSpawn({bounds:{width:2688,height:2688}},100,100),false);
  const profile=PROFILES.zones[319];
  const base=JSON.parse(readFileSync(new URL('../../assets/web/map/map.json',import.meta.url)));
  const p=base.maps[319],g=new GameMap('319',p,base.jmo[p.jmo],null,base);
  for(const x of [119,120,143,144,167,168,191,192])for(const y of [0,11,12,23,24]){
    assert.equal(validQcSpawn(profile,x,y),g.walkable(x,y),`edge ${x},${y}`);
  }
});
process.exitCode=failed?1:0;
