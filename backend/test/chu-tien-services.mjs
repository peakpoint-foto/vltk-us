import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {sourceShops} from '../../tools/chuan-hoa/cua-hang-nguon.mjs';
import {docJson,docPc} from '../../tools/chuan-hoa/lib.mjs';
import {Lua} from '../../tools/chuan-hoa/lua.mjs';
import {makeDB} from './d1shim.mjs';
const source=sourceShops(),extra=docJson('assets/data/npc-them.json');
const client=docJson('assets/data/cua-hang-nguon.json'),sites=docJson('backend/src/cua-hang-vi-tri.json').sites;
for(const sale of [86,87,99])assert.ok(source.shops[sale],`Missing Chu Tien service stock ${sale}`);
assert.equal(extra.maps[100].length,8,'four stations, Van Nhi and three service NPCs');
for(const[sale,tpl,alias]of [[86,387,'smith'],[87,215,'general'],[99,203,'pharmacy']]){
 const npc=extra.maps[100].find(n=>n.script==='s1:chu-tien-'+alias);
 assert.equal(npc.tpl,tpl);
 const lua=new Lua();let call;
 lua.G.set('Include',{js:()=>{}});lua.G.set('Sale',{js:(...args)=>{call=args;}});
 lua.run(docPc(npc.scriptGoc));lua.call('yes',[]);
 assert.deepEqual(call,sale===99?[99,1]:[sale]);
 assert.deepEqual(extra.scripts[npc.script].nodes.yes.acts,[['Sale',...call]]);
 const stock=docPc('settings/buysell.txt').split(/\r?\n/)[sale].split('\t').filter(Boolean).map(Number);
 assert.deepEqual(source.shops[sale].items.map(x=>x.goods),stock);
 assert.equal(client.shops[sale].length,stock.length);
 assert.ok(sites.some(s=>s.bai===100&&s.shop===sale));
}
const {default:worker}=await import('../src/index.js');
const db=makeDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));
const env={REALM_COMPAT:'1',DB:db,SESSION_KEY:'k',SESSION_TTL:'604800',TEST_MODE:'1',ASSETS:{fetch:async()=>new Response('',{status:404})}};
let cookie='';
async function call(url,body){
 const r=await worker.fetch(new Request('https://t'+url,{method:'POST',headers:{'Content-Type':'application/json',Cookie:cookie},body:JSON.stringify(body)}),env);
 if(r.headers.get('Set-Cookie'))cookie=r.headers.get('Set-Cookie').split(';')[0];
 return {status:r.status,data:await r.json()};
}
await call('/api/dang-ky',{ten:'chutienshops',mk:'secret123'});
await call('/api/nv/0',{hero:{name:'ChuTienShopTest',series:0,sex:'m'}});
const uid=(await db.prepare('SELECT id FROM users WHERE ten = ?').bind('chutienshops').first()).id;
const read=async()=>JSON.parse((await db.prepare('SELECT data FROM characters WHERE user_id = ? AND slot = 0').bind(uid).first()).data);
const fresh=await read();
const save=h=>db.prepare('UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0').bind(JSON.stringify(h),uid).run();
let bought=0;
for(const sale of [86,87,99]){
 const site=sites.find(s=>s.bai===100&&s.shop===sale),at={z:100,x:site.x,y:site.y};
 for(const x of source.shops[sale].items){
  const h={...structuredClone(fresh),gold:999999,bag:[],viTri:at};await save(h);
  const result=await call('/api/do',{o:0,act:'mua',shop:sale,goods:x.goods,k:x.k,n:1});
  assert.equal(result.status,200,JSON.stringify({sale,goods:x.goods,result}));
  const done=await read();assert.equal(done.gold,h.gold-x.gia);
  assert.equal(done.bag.length,1);assert.equal(done.bag[0].k,x.k);
  if(x.genre===0){assert.equal(done.bag[0].s,x.series);assert.equal(done.bag[0].ben,x.durability);assert.equal(done.bag[0].pcShop.goods,x.goods);}
  bought++;
 }
 const x=source.shops[sale].items[0];
 await save({...fresh,gold:999999,bag:[],viTri:{...at,z:80}});
 assert.equal((await call('/api/do',{o:0,act:'mua',shop:sale,goods:x.goods,k:x.k,n:1})).status,409);
 await save({...fresh,gold:999999,bag:[],viTri:{...at,x:at.x+5000}});
 assert.equal((await call('/api/do',{o:0,act:'mua',shop:sale,goods:x.goods,k:x.k,n:1})).status,409);
}
console.log(`OK Chu Tien 3 service NPCs/source Sale scripts/${bought} purchases/series/durability/prices/map and range guards`);
