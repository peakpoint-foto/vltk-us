import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {docJson} from '../../tools/chuan-hoa/lib.mjs';
const main=fs.readFileSync('src/game/main.js','utf8'),guard=main.split('\n').find(s=>s.includes('if (GW && GW.storeOpen)'));
assert.ok(guard);const full=docJson('assets/web/map/full/index.json'),data=docJson('assets/data/vat-ban-do.json');
const ldist=(x,y,a,b)=>Math.hypot(x-a,(y-b)*2);
let count=0;
for(const[id,rows]of Object.entries(data.maps)){
 const meta=full.maps['c'+id],npcs=rows.map(n=>({viec:n.viec,x:(n.x-meta.client.region[0]*512)*.75,y:(n.y-meta.client.region[1]*1024)/2*.75}));
 for(const n of npcs){
  let hidden=0;const context={GW:{storeOpen:true,W:{get:()=>({hide:()=>hidden++})}},world:{npcs,player:{x:n.x,y:n.y}},ldist};
  vm.runInNewContext(guard,context);assert.equal(hidden,0,`Map${id}: kho tại mọi rương phải giữ mở`);
  context.world.player={x:n.x+220,y:n.y};vm.runInNewContext(guard,context);assert.equal(hidden,0,'tầm 220 vẫn mở');
  context.world.npcs=[n];context.world.player={x:n.x+221,y:n.y};vm.runInNewContext(guard,context);assert.equal(hidden,1,'ra ngoài tầm phải đóng');
  context.world.npcs=[];vm.runInNewContext(guard,context);assert.equal(hidden,2,'sang map không rương phải đóng');
  count++;
 }
}
assert.equal(count,32);console.log('OK all32 storage windows stay open near their own crate and close outside range or without crate');
