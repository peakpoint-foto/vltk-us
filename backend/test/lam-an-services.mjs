import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {sourceShops} from '../../tools/chuan-hoa/cua-hang-nguon.mjs';
import {docJson,docPc,tcvn} from '../../tools/chuan-hoa/lib.mjs';
import {Lua} from '../../tools/chuan-hoa/lua.mjs';
import {makeDB} from './d1shim.mjs';
const source=sourceShops(),extra=docJson('assets/data/npc-them.json');
const sites=docJson('backend/src/cua-hang-vi-tri.json').sites;
for(const sale of [1,2,99])assert.ok(source.shops[sale],`Missing Lam An service stock ${sale}`);
const npcs=extra.maps[176];assert.equal(npcs.length,18);
assert.equal(npcs.filter(n=>n.script==='s1:lam-an-station').length,4);
assert.ok(npcs.some(n=>n.script==='s1:thai-cong-cong'));
assert.ok(npcs.some(n=>n.script==='s1:passerby_liunanyun'));
const region=docJson('docs/CHUAN-HOA/lam-an-npc-region.json');
const roles=[[1,'smith',3,'职能_铁匠.lua'],[2,'general',1,'职能_杂货店老板.lua'],[99,'pharmacy',4,'职能_药店老板.lua']];
for(const[sale,alias,count,script]of roles){
 const ns=npcs.filter(n=>n.script==='s1:lam-an-'+alias);assert.equal(ns.length,count);
 assert.equal(sites.filter(s=>s.shop===sale&&s.bai===176).length,count);
 for(const n of ns){
  assert.ok(region.some(r=>r.tpl===n.tpl&&r.x===n.sourceXY[0]&&r.y===n.sourceXY[1]&&r.script.endsWith(script)));
  const lua=new Lua();let args;lua.G.set('Include',{js:()=>{}});lua.G.set('Sale',{js:(...a)=>{args=a;}});
  lua.run(docPc(n.scriptGoc));lua.call('yes',[]);assert.deepEqual(args,sale===99?[99,1]:[sale]);
  assert.deepEqual(extra.scripts[n.script].nodes.yes.acts,[['Sale',...args]]);
 }
 const ids=docPc('settings/buysell.txt').split(/\r?\n/)[sale].split('\t').filter(Boolean).map(Number);
 assert.deepEqual(source.shops[sale].items.map(x=>x.goods),ids);
}
const expectedDrug=tcvn(docPc('settings/stringresource.txt').split(/\r?\n/).find(l=>l.startsWith('10855\t')).split('\t')[1]);
assert.match(docPc('script/config/cfg_features.lua'),/CFG_HONNGUYENLINHLO\s*=\s*0\b/,'refining branch is disabled in server1; review service scope if enabled');
assert.equal(extra.scripts['s1:lam-an-pharmacy'].nodes.main.text[0],expectedDrug);
assert.ok(extra.scripts['s1:lam-an-smith'].nodes.main.opts.some(([,act])=>act==='soNhapCitySmith'),'preserve previously supported NPC function');

const {default:worker}=await import('../src/index.js');
const db=makeDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));
const env={REALM_COMPAT:'1',DB:db,SESSION_KEY:'k',SESSION_TTL:'604800',TEST_MODE:'1',ASSETS:{fetch:async()=>new Response('',{status:404})}};
let cookie='';
async function call(url,body){const r=await worker.fetch(new Request('https://t'+url,{method:'POST',headers:{'Content-Type':'application/json',Cookie:cookie},body:JSON.stringify(body)}),env);if(r.headers.get('Set-Cookie'))cookie=r.headers.get('Set-Cookie').split(';')[0];return {status:r.status,data:await r.json()};}
await call('/api/dang-ky',{ten:'lamanshops',mk:'secret123'});
await call('/api/nv/0',{hero:{name:'LamAnShopTest',series:0,sex:'m'}});
const uid=(await db.prepare('SELECT id FROM users WHERE ten = ?').bind('lamanshops').first()).id;
const read=async()=>JSON.parse((await db.prepare('SELECT data FROM characters WHERE user_id = ? AND slot = 0').bind(uid).first()).data);
const fresh=await read(),save=h=>db.prepare('UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0').bind(JSON.stringify(h),uid).run();
let bought=0;
for(const site of sites.filter(s=>s.bai===176&&[1,2,99].includes(s.shop))){
 for(const x of source.shops[site.shop].items){
  const h={...structuredClone(fresh),gold:999999,bag:[],viTri:{z:176,x:site.x,y:site.y}};await save(h);
  const result=await call('/api/do',{o:0,act:'mua',shop:site.shop,goods:x.goods,k:x.k,n:1});
  assert.equal(result.status,200,JSON.stringify({site,goods:x.goods,result}));
  const done=await read();assert.equal(done.gold,h.gold-x.gia);assert.equal(done.bag.length,1);assert.equal(done.bag[0].k,x.k);
  if(x.genre===0){assert.equal(done.bag[0].s,x.series);assert.equal(done.bag[0].ben,x.durability);assert.equal(done.bag[0].pcShop.goods,x.goods);}
  bought++;
 }
 const x=source.shops[site.shop].items[0],at={z:176,x:site.x,y:site.y};
 for(const patch of [{viTri:{...at,z:100}},{viTri:{...at,x:at.x+5000}},{viTri:at,srv:{vt:{...at,z:80,t:1}}}]){
  const h={...structuredClone(fresh),gold:999999,bag:[],...patch};await save(h);
  assert.equal((await call('/api/do',{o:0,act:'mua',shop:site.shop,goods:x.goods,k:x.k,n:1})).status,409);
  assert.deepEqual(await read(),h);
 }
}
assert.equal(bought,180);
console.log('OK Lam An 8 service NPCs/180 purchases/native Sale and string10855/prices/series/durability/position guards/retained functions');
