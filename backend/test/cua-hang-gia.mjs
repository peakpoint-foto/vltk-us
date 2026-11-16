import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';import {giaBan} from '../src/api/do.js';import {svInfo} from '../src/util.js';
const data=JSON.parse(fs.readFileSync(new URL('../src/cua-hang-nguon.json',import.meta.url)));
for(const x of data.shops[99].items)assert.equal(giaBan(x.k),x.sellPrice,`Giá bán native ${x.k}`);
assert.deepEqual(svInfo({}).luat.giaBanMon,Object.fromEntries(Object.values(data.shops).flatMap(s=>s.items.map(x=>[x.k,x.sellPrice]))));
const text=fs.readFileSync(new URL('../../src/game/windows.js',import.meta.url),'utf8');const start=text.indexOf('const price = () => {'),end=text.indexOf('\n    const upd =',start);assert.ok(start>0&&end>start);const run=text.slice(start,end)+'\nprice();';
for(const x of data.shops[99].items){const context={TIEN_DIEM:{},trade:{mode:'sell',it:{k:x.k,n:99}},ItemDB:{item:()=>({thuoc:x.genre===1,gia:999999})},api:{luat:()=>({giaBanMon:Object.fromEntries(data.shops[99].items.map(x=>[x.k,x.sellPrice])),banLai:.25,giaBan:20})},num:()=>99};assert.equal(vm.runInNewContext(run,context),x.sellPrice,'Hiện giá đúng1món máy chủ sẽ bán');}
console.log('OK giá bán native22món và sốtiềnUI từngmón');

// Endpoint thật trên D1 riêng: mỗi request bán đúng1món, không nhân theo stack.
const {makeDB}=await import('./d1shim.mjs');const {fileURLToPath}=await import('node:url');const {default:worker}=await import('../src/index.js');
const db=makeDB(fileURLToPath(new URL('../schema.sql',import.meta.url))),env={REALM_COMPAT:'1',DB:db,SESSION_KEY:'k',SESSION_TTL:'604800',TEST_MODE:'1',ASSETS:{fetch:async()=>new Response('',{status:404})}};let cookie='';
async function call(url,body){const r=await worker.fetch(new Request('https://t'+url,{method:'POST',headers:{'Content-Type':'application/json',Cookie:cookie},body:JSON.stringify(body)}),env);if(r.headers.get('Set-Cookie'))cookie=r.headers.get('Set-Cookie').split(';')[0];return {status:r.status,j:await r.json()};}
assert.equal((await call('/api/dang-ky',{ten:'nativeprices',mk:'secret123'})).status,200);
await call('/api/nv/0',{hero:{name:'NativePrice',series:0,sex:'m'}});
const uid=(await db.prepare('SELECT id FROM users WHERE ten = ?').bind('nativeprices').first()).id;
const read=async()=>JSON.parse((await db.prepare('SELECT data FROM characters WHERE user_id = ? AND slot = 0').bind(uid).first()).data),fresh=await read();
for(const x of data.shops[99].items){const h={...structuredClone(fresh),gold:100,bag:[{k:x.k,u:123,n:2,x:0,y:0}]};await db.prepare('UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0').bind(JSON.stringify(h),uid).run();const result=await call('/api/do',{o:0,act:'ban',u:123});assert.equal(result.status,200,JSON.stringify(result.j));const after=await read();assert.equal(after.gold,100+x.sellPrice,x.k);assert.equal(after.bag[0].n,1);assert.equal(result.j.nv.gold,after.gold);}
console.log('OK22endpoint bán1món, giá0khôngfallback, không nhân tiền theo stack');
