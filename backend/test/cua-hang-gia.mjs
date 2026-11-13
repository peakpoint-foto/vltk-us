import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';import {giaBan} from '../src/api/do.js';import {svInfo} from '../src/util.js';
const data=JSON.parse(fs.readFileSync(new URL('../src/cua-hang-nguon.json',import.meta.url)));
for(const x of data.shops[99].items)assert.equal(giaBan(x.k),x.sellPrice,`Giá bán native ${x.k}`);
assert.deepEqual(svInfo({}).luat.giaBanMon,Object.fromEntries(data.shops[99].items.map(x=>[x.k,x.sellPrice])));
const text=fs.readFileSync(new URL('../../src/game/windows.js',import.meta.url),'utf8');const start=text.indexOf('const price = () => {'),end=text.indexOf('\n    const upd =',start);assert.ok(start>0&&end>start);const run=text.slice(start,end)+'\nprice();';
for(const x of data.shops[99].items){const context={trade:{mode:'sell',it:{k:x.k,n:99}},ItemDB:{item:()=>({thuoc:x.genre===1,gia:999999})},api:{luat:()=>({giaBanMon:Object.fromEntries(data.shops[99].items.map(x=>[x.k,x.sellPrice])),banLai:.25,giaBan:20})},num:()=>99};assert.equal(vm.runInNewContext(run,context),x.sellPrice,'Hiện giá đúng1món máy chủ sẽ bán');}
console.log('OK giá bán native22món và sốtiềnUI từngmón');
