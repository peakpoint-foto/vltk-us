import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {sourceShops} from '../../tools/chuan-hoa/cua-hang-nguon.mjs';
import {docJson,docPc} from '../../tools/chuan-hoa/lib.mjs';
import {Lua} from '../../tools/chuan-hoa/lua.mjs';
import {makeDB} from './d1shim.mjs';
const source=sourceShops(),extra=docJson('assets/data/npc-them.json'),sites=docJson('backend/src/cua-hang-vi-tri.json').sites;
const region=docJson('docs/CHUAN-HOA/three-city-npc-region.json');
const cities=[[1,'phuong-tuong',19,20,16],[11,'thanh-do',13,14,12],[78,'tuong-duong',10,11,28]];
for(const[id,prefix,smith,general,total]of cities){
 for(const sale of [smith,general])assert.ok(source.shops[sale],`Missing city${id} Sale${sale}`);
 const ns=extra.maps[id];assert.equal(ns.length,total);
 const stations=ns.filter(n=>n.script===`s1:${prefix}-station`);assert.equal(stations.length,4);
 assert.deepEqual(extra.scripts[stations[0].script].nodes.main.opts.slice(0,3).map(x=>x[1]),['WayPointFun','StationFun','TownPortalFun']);
 for(const[sale,alias]of [[smith,'smith'],[general,'general'],[99,'pharmacy']]){
  const nodes=ns.filter(n=>n.script===`s1:${prefix}-${alias}`);assert.equal(nodes.length,1);
  const n=nodes[0];assert.ok(region[id].some(r=>r.tpl===n.tpl&&r.script===n.scriptGoc&&r.x===n.sourceXY[0]&&r.y===n.sourceXY[1]));
  const lua=new Lua();let args;lua.G.set('Include',{js:()=>{}});lua.G.set('Sale',{js:(...a)=>{args=a;}});lua.run(docPc(n.scriptGoc));lua.call('yes',[]);
  assert.deepEqual(args,sale===99?[99,1]:[sale]);assert.deepEqual(extra.scripts[n.script].nodes.yes.acts,[['Sale',...args]]);
  assert.equal(sites.filter(s=>s.bai===id&&s.shop===sale).length,1);
 }
 // Existing special NPCs and earlier supported functions stay available.
 assert.ok(ns.some(n=>n.script==='s1:nieshichen'));
}
const {default:worker}=await import('../src/index.js');const db=makeDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));
const env={REALM_COMPAT:'1',DB:db,SESSION_KEY:'k',SESSION_TTL:'604800',TEST_MODE:'1',ASSETS:{fetch:async()=>new Response('',{status:404})}};let cookie='';
async function call(url,body){const r=await worker.fetch(new Request('https://t'+url,{method:'POST',headers:{'Content-Type':'application/json',Cookie:cookie},body:JSON.stringify(body)}),env);if(r.headers.get('Set-Cookie'))cookie=r.headers.get('Set-Cookie').split(';')[0];return {status:r.status,data:await r.json()};}
await call('/api/dang-ky',{ten:'threecityshops',mk:'secret123'});await call('/api/nv/0',{hero:{name:'ThreeCityShopTest',series:0,sex:'m'}});
const uid=(await db.prepare('SELECT id FROM users WHERE ten = ?').bind('threecityshops').first()).id;
const read=async()=>JSON.parse((await db.prepare('SELECT data FROM characters WHERE user_id = ? AND slot = 0').bind(uid).first()).data);
const fresh=await read(),save=h=>db.prepare('UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0').bind(JSON.stringify(h),uid).run();
let bought=0;
for(const[id,,smith,general]of cities)for(const sale of [smith,general,99]){
 const site=sites.find(s=>s.bai===id&&s.shop===sale),at={z:id,x:site.x,y:site.y};
 for(const x of source.shops[sale].items){
  const h={...structuredClone(fresh),gold:999999,bag:[],viTri:at};await save(h);
  const result=await call('/api/do',{o:0,act:'mua',shop:sale,goods:x.goods,k:x.k,n:1});assert.equal(result.status,200,JSON.stringify({id,sale,goods:x.goods,result}));
  const done=await read();assert.equal(done.gold,h.gold-x.gia);assert.equal(done.bag.length,1);assert.equal(done.bag[0].k,x.k);
  if(x.genre===0){assert.equal(done.bag[0].s,x.series);assert.equal(done.bag[0].ben,x.durability);assert.equal(done.bag[0].pcShop.goods,x.goods);}bought++;
 }
 const x=source.shops[sale].items[0];
 for(const patch of [{viTri:{...at,z:90}},{viTri:{...at,x:at.x+5000}},{viTri:at,srv:{vt:{z:90,x:site.x,y:site.y,t:1}}}]){
  const h={...structuredClone(fresh),gold:999999,bag:[],...patch};await save(h);
  assert.equal((await call('/api/do',{o:0,act:'mua',shop:sale,goods:x.goods,k:x.k,n:1})).status,409);assert.deepEqual(await read(),h);
 }
}
assert.equal(bought,246);
console.log('OK 3 cities/21 native service NPCs/246 purchases/Sale variants/stations/retained special NPCs/position guards');
