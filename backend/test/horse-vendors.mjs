import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {docJson,docPc} from '../../tools/chuan-hoa/lib.mjs';
import {Lua} from '../../tools/chuan-hoa/lua.mjs';
import {sourceShops} from '../../tools/chuan-hoa/cua-hang-nguon.mjs';
import {makeDB} from './d1shim.mjs';
const source=sourceShops(),extra=docJson('assets/data/npc-them.json'),raw=docJson('docs/CHUAN-HOA/horse-vendor-region.json'),sites=docJson('backend/src/cua-hang-vi-tri.json').sites;
for(const sale of [43,44,45,46,47,48,49])assert.equal(source.shops[sale]?.items.length,10,`Missing source horse Sale${sale}`);
for(const[id,sale,count]of [[1,49,1],[11,47,1],[78,46,1],[80,44,1],[162,48,1],[176,43,2]]){
 const ns=extra.maps[id].filter(n=>n.script===`s1:horse-vendor-${id}`);assert.equal(ns.length,count);
 for(const n of ns){assert.ok(raw[id].some(r=>r.tpl===n.tpl&&r.script===n.scriptGoc&&r.x===n.sourceXY[0]&&r.y===n.sourceXY[1]));}
 const L=new Lua();let args;L.G.set('Include',{js:()=>{}});L.G.set('Sale',{js:(...a)=>{args=a;}});L.run(docPc(ns[0].scriptGoc));L.call('yes',[]);
 assert.deepEqual(args,[sale]);assert.deepEqual(extra.scripts[ns[0].script].nodes.yes.acts,[['Sale',sale]]);
 assert.equal(sites.filter(s=>s.bai===id&&s.shop===sale).length,count);
 const goods=docPc('settings/buysell.txt').split(/\r?\n/)[sale].split('\t').filter(Boolean).map(Number);
 assert.deepEqual(source.shops[sale].items.map(i=>i.goods),goods);
}
const {default:worker}=await import('../src/index.js');const db=makeDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));
const env={REALM_COMPAT:'1',DB:db,SESSION_KEY:'k',SESSION_TTL:'604800',TEST_MODE:'1',ASSETS:{fetch:async()=>new Response('',{status:404})}};let cookie='';
async function call(url,body){const r=await worker.fetch(new Request('https://t'+url,{method:'POST',headers:{'Content-Type':'application/json',Cookie:cookie},body:JSON.stringify(body)}),env);if(r.headers.get('Set-Cookie'))cookie=r.headers.get('Set-Cookie').split(';')[0];return{status:r.status,data:await r.json()};}
await call('/api/dang-ky',{ten:'horsevendors',mk:'secret123'});await call('/api/nv/0',{hero:{name:'HorseVendorTest',series:0,sex:'m'}});
const uid=(await db.prepare('SELECT id FROM users WHERE ten = ?').bind('horsevendors').first()).id;
const read=async()=>JSON.parse((await db.prepare('SELECT data FROM characters WHERE user_id = ? AND slot = 0').bind(uid).first()).data);
const fresh=await read(),save=h=>db.prepare('UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0').bind(JSON.stringify(h),uid).run();let purchases=0;
for(const site of sites.filter(s=>s.shop>=43&&s.shop<=49)){
 for(const x of source.shops[site.shop].items){
  const h={...structuredClone(fresh),gold:1000000000,bag:[],viTri:{z:site.bai,x:site.x,y:site.y}};await save(h);
  const r=await call('/api/do',{o:0,act:'mua',shop:site.shop,goods:x.goods,k:x.k,n:1});assert.equal(r.status,200,JSON.stringify({site,goods:x.goods,r}));
  const done=await read();assert.equal(done.gold,h.gold-x.gia);assert.equal(done.bag.length,1);assert.equal(done.bag[0].k,x.k);assert.equal(done.bag[0].s,x.series);assert.equal(done.bag[0].ben,undefined);assert.equal(done.bag[0].pcShop.goods,x.goods);purchases++;
 }
 const x=source.shops[site.shop].items[0];
 for(const patch of [{z:90,x:site.x,y:site.y},{z:site.bai,x:site.x+5000,y:site.y}]){
  const h={...structuredClone(fresh),gold:1000000000,bag:[],viTri:patch};await save(h);
  assert.equal((await call('/api/do',{o:0,act:'mua',shop:site.shop,goods:x.goods,k:x.k,n:1})).status,409);assert.deepEqual(await read(),h);
 }
}
assert.equal(purchases,80);
console.log('OK eight native horse vendors/seven Sale profiles/80 purchases/source variants and prices/no synthetic durability/position guards');
