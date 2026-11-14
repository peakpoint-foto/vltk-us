import assert from 'node:assert/strict';
import {docJson,docPc} from '../../tools/chuan-hoa/lib.mjs';
import {Lua} from '../../tools/chuan-hoa/lua.mjs';
import {GameMap} from '../../src/game/map.js';
const source=docJson('docs/CHUAN-HOA/city-storage-region.json'),published=docJson('assets/data/vat-ban-do.json'),full=docJson('assets/web/map/full/index.json');
const extra=docJson('assets/data/npc-them.json'),base=docJson('assets/data/mapnpcs.json');
let total=0;
for(const[id,count]of [[1,5],[11,5],[37,4],[53,1],[78,5],[80,5],[100,2],[162,2],[176,3]]){
 const rows=published.maps[id]||[],native=source[id],meta=full.maps['c'+id],map=new GameMap('c'+id,meta,full.jmo['c'+id],null,{});
 assert.equal(native.length,count);assert.equal(rows.length,count,`Map${id}: thiếu rương nguồn`);
 const xy=n=>[(n.x-meta.client.region[0]*512)*.75,(n.y-meta.client.region[1]*1024)/2*.75];
 const services=[...(base.maps[id]?.talk||[]),...(extra.maps[id]||[])].filter(n=>/smith|station|铁匠|车夫/.test(n.script));
 for(const n of rows){
  const original=native.find(s=>s.script===n.script);assert.ok(original);assert.equal(n.id,original.id);assert.equal(n.huong,original.huong);assert.equal(n.viec,'ruong');
  assert.deepEqual(n.sourceXY,[original.x,original.y]);
  let opened=0,rev;const L=new Lua();L.G.set('OpenBox',{js:()=>opened++});L.G.set('SetRevPos',{js:v=>{rev=v;}});L.run(docPc(n.script));L.call('main',[]);
  assert.equal(opened,1);assert.equal(n.nativeRevPos,rev);assert.ok(Number.isInteger(rev));
  const[x,y]=xy(n),cell=map.nearestCell(x,y,6);assert.ok(cell>=0);const[a,b]=map.center(cell);
  assert.ok(Math.hypot(x-a,(y-b)*2)<=70,`Map${id}: rương cần tiếp cận trong tầm mở`);
  assert.ok(services.some(s=>{const[u,v]=xy(s);return map.path(u,v,a,b,500000)?.length;}),`Map${id}: rương phải nối với dịch vụ`);
  total++;
 }
}
assert.equal(total,32);console.log('OK 32 native city storage points/source OpenBox and revive metadata/reachable interaction range');
