import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {docJson,docPc} from '../../tools/chuan-hoa/lib.mjs';
import {sourceShops} from '../../tools/chuan-hoa/cua-hang-nguon.mjs';
import {Lua} from '../../tools/chuan-hoa/lua.mjs';
import {makeDB} from './d1shim.mjs';
const stock=sourceShops(),maps=docJson('assets/data/mapnpcs.json'),extra=docJson('assets/data/npc-them.json');
const source=docJson('docs/CHUAN-HOA/bien-kinh-ba-lang-npc-region.json'),sites=docJson('backend/src/cua-hang-vi-tri.json').sites;
for(const sale of [7,8,37,38,45])assert.ok(stock.shops[sale],`Missing native Sale${sale}`);
assert.ok(stock.shops[45].items.every(x=>x.series===0&&x.detail===10&&x.base.every(r=>r.every(Number.isSafeInteger))));
assert.deepEqual(stock.shops[45].items.map(x=>x.base.find(a=>a[0]===111)[1]),[20,20,30,30,40,40,50,50,60,60]);
for(const[id,total,shops,stations]of [[37,68,5,4],[53,63,3,1]]){
 assert.equal(maps.maps[id].talk.length,total,'preserve base NPCs');
 const rows=source[id].filter(n=>/铁匠[12]?对话\.lua$|药店老板对话\.lua$|杂货店老板对话\.lua$|驿站车夫对话\.lua$|马贩子对话\.lua$/.test(n.script));
 assert.equal(rows.length,shops+stations);
 for(const r of rows){
  const ns=[...maps.maps[id].talk,...extra.maps[id]].filter(n=>n.script===r.script&&n.tpl===r.tpl&&n.x===r.x&&n.y===r.y);assert.equal(ns.length,1,'no duplicate or relocated source NPC');
  const dialog=extra.scripts[r.script];assert.ok(dialog,'source script override');
  if(/车夫/.test(r.script)){assert.deepEqual(dialog.nodes.main.opts.slice(0,3).map(x=>x[1]),['WayPointFun','StationFun','TownPortalFun']);continue;}
  const lua=new Lua();let args;lua.G.set('Include',{js:()=>{}});lua.G.set('Sale',{js:(...a)=>{args=a;}});lua.run(docPc(r.script));lua.call('yes',[]);
  assert.deepEqual(dialog.nodes.yes.acts,[['Sale',...args]]);
 }
 assert.equal(sites.filter(s=>s.bai===id).length,shops);
}
const {default:worker}=await import('../src/index.js');const db=makeDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));
const env={REALM_COMPAT:'1',DB:db,SESSION_KEY:'k',SESSION_TTL:'604800',TEST_MODE:'1',ASSETS:{fetch:async()=>new Response('',{status:404})}};let cookie='';
async function call(url,body){const r=await worker.fetch(new Request('https://t'+url,{method:'POST',headers:{'Content-Type':'application/json',Cookie:cookie},body:JSON.stringify(body)}),env);if(r.headers.get('Set-Cookie'))cookie=r.headers.get('Set-Cookie').split(';')[0];return{status:r.status,data:await r.json()};}
await call('/api/dang-ky',{ten:'legacycityservices',mk:'secret123'});await call('/api/nv/0',{hero:{name:'LegacyCityShopTest',series:0,sex:'m'}});
const uid=(await db.prepare('SELECT id FROM users WHERE ten = ?').bind('legacycityservices').first()).id;
const read=async()=>JSON.parse((await db.prepare('SELECT data FROM characters WHERE user_id = ? AND slot = 0').bind(uid).first()).data);
const fresh=await read(),save=h=>db.prepare('UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0').bind(JSON.stringify(h),uid).run();let count=0;
for(const site of sites.filter(s=>[37,53].includes(s.bai))){
 for(const x of stock.shops[site.shop].items){
  const h={...structuredClone(fresh),gold:999999,bag:[],viTri:{z:site.bai,x:site.x,y:site.y}};await save(h);
  const r=await call('/api/do',{o:0,act:'mua',shop:site.shop,goods:x.goods,k:x.k,n:1});assert.equal(r.status,200,JSON.stringify({site,x,r}));
  const done=await read();assert.equal(done.gold,h.gold-x.gia);assert.equal(done.bag.length,1);assert.equal(done.bag[0].k,x.k);
  if(x.genre===0){assert.equal(done.bag[0].s,x.series);assert.equal(done.bag[0].ben,x.base.some(([type])=>type===31)?x.durability:undefined);assert.equal(done.bag[0].pcShop.goods,x.goods);}count++;
 }
}
assert.equal(count,181);
console.log('OK Bien Kinh/Ba Lang source service overrides/no duplicated NPC/181 purchases including horses/variants and prices');
