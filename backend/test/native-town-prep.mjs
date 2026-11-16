import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeDB} from './d1shim.mjs';
import {docJson} from '../../tools/chuan-hoa/lib.mjs';
const {default:worker}=await import('../src/index.js'),db=makeDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));
const sites=docJson('backend/src/cua-hang-vi-tri.json').sites,stock=docJson('backend/src/cua-hang-nguon.json').shops;
const env={REALM_COMPAT:'1',DB:db,SESSION_KEY:'k',SESSION_TTL:'604800',TEST_MODE:'1',ASSETS:{fetch:async()=>new Response('',{status:404})}};let cookie='';
async function call(url,body){const r=await worker.fetch(new Request('https://t'+url,{method:'POST',headers:{'Content-Type':'application/json',Cookie:cookie},body:JSON.stringify(body)}),env);if(r.headers.get('Set-Cookie'))cookie=r.headers.get('Set-Cookie').split(';')[0];return{status:r.status,data:await r.json()};}
await call('/api/dang-ky',{ten:'nativetownprep',mk:'secret123'});await call('/api/nv/0',{hero:{name:'NativeTownPrep',series:0,sex:'m'}});
const uid=(await db.prepare('SELECT id FROM users WHERE ten = ?').bind('nativetownprep').first()).id;
const read=async()=>JSON.parse((await db.prepare('SELECT data FROM characters WHERE user_id = ? AND slot = 0').bind(uid).first()).data);
const fresh=await read(),save=h=>db.prepare('UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0').bind(JSON.stringify(h),uid).run();
const item=stock[99].items.find(x=>x.k==='potion:41');
for(const z of [176,1,11,78,80,162,100,37,53]){
 const site=sites.find(s=>s.bai===z&&s.shop===99);assert.ok(site);
 const at={z,x:site.x,y:site.y},h={...structuredClone(fresh),gold:1000,bag:[],viTri:at};await save(h);
 const r=await call('/api/do',{o:0,act:'thanh',mua:[[item.k,2]]});assert.equal(r.status,200,JSON.stringify({z,r}));
 const done=await read();assert.equal(done.gold,h.gold-item.gia*2);assert.equal(done.bag.reduce((n,b)=>n+b.n,0),2);
 assert.equal(done.bag.length,item.stack?1:2,'native noStack item metadata applies to town prep');
 await save(h);
 assert.equal((await call('/api/do',{o:0,act:'mua',k:item.k,n:1})).status,409,'manual purchase must identify its native shop');
 await save({...h,srv:{vt:{...at,z:90,t:1}}});
 assert.equal((await call('/api/do',{o:0,act:'thanh',mua:[[item.k,2]]})).status,409);
}
const general=sites.find(s=>s.bai===53&&s.shop===38),at={z:53,x:general.x,y:general.y};
await save({...fresh,gold:10000,bag:[],viTri:at});
const wrong=await call('/api/do',{o:0,act:'thanh',mua:[['potion:41',1],['meleeweapon:1',1]]});assert.equal(wrong.status,200);
assert.equal((await read()).gold,10000);assert.deepEqual((await read()).bag,[],'town prep cannot buy pharmacy goods or equipment at the general store');
const portal=stock[38].items.find(x=>x.k==='townportal:1');
const buyPortal=await call('/api/do',{o:0,act:'thanh',mua:[['townportal:1',2]]});assert.equal(buyPortal.status,200);
assert.equal((await read()).gold,10000-2*portal.gia);assert.equal((await read()).bag.reduce((n,x)=>n+x.n,0),2);
const previous=await read();
const raced=await Promise.all([call('/api/do',{o:0,act:'thanh',mua:[['townportal:1',1]]}),call('/api/do',{o:0,act:'thanh',mua:[['townportal:1',1]]})]);
assert.ok(raced.every(r=>r.status===200));assert.equal((await read()).gold,previous.gold-2*portal.gia);
console.log('OK town prep at nine native pharmacies/native prices/noStack/server position');
