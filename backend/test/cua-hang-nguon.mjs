import assert from 'node:assert/strict';import fs from 'node:fs';import {bangPc,docPc} from '../../tools/chuan-hoa/lib.mjs';
const file=new URL('../src/cua-hang-nguon.json',import.meta.url);
assert.ok(fs.existsSync(file),'Thiếu catalog cửa hàng native');
const out=JSON.parse(fs.readFileSync(file));const ids=docPc('settings/buysell.txt').split(/\r?\n/)[99].split('\t').filter(Boolean).map(Number),goods=bangPc('settings/goods.txt').rows;
const shop=out.shops[99];assert.equal(shop.currency,1);assert.equal(shop.pricePercent,100);assert.equal(shop.items.length,22);assert.deepEqual(shop.items.map(x=>x.goods),ids);
const native=new Map(fs.readFileSync(new URL('../../docs/CHUAN-HOA/shop99-item-native.txt',import.meta.url),'utf8').split(/\r?\n/).filter(x=>x.startsWith('SHOP99 ')).map(x=>{const [id,ok,value,base,bind,forbid,price]=x.slice(7).split(' ').map(Number);assert.equal(ok,1);return[id,{value,base,bind,forbid,price}];}));assert.equal(native.size,22);
for(const x of shop.items){const g=goods[x.goods-1]._c.map(Number);assert.deepEqual([x.genre,x.detail,x.particular,x.series,x.level,x.gia],g.slice(0,6));const [file,id]=x.k.split(':');const r=bangPc(file==='ms'?'settings/item/004/magicscript.txt':`settings/item/004/${file}.txt`).rows[x.row-1]._c;assert.deepEqual([+r[1],+r[2],+r[3],+r[11]],[x.genre,x.detail,x.particular,x.level]);assert.equal(x.basePrice,+r[10]);assert.equal(x.basePrice,native.get(x.goods).base);assert.equal(x.gia,native.get(x.goods).price);assert.equal(x.sellPrice,Math.trunc(native.get(x.goods).value/4));assert.ok(x.name&&x.sprite);}
assert.equal(shop.items[0].k,'ms:159');assert.equal(shop.items[0].gia,5000);assert.equal(shop.items[0].basePrice,100);
assert.deepEqual(shop.items.slice(16,21).map(x=>x.k),[21,22,23,24,25].map(x=>`potion:${x}`));assert.equal(shop.items.at(-1).k,'potion:41');assert.equal(shop.items.at(-1).gia,1);assert.equal(shop.items.at(-1).sellPrice,3000);
assert.equal(shop.items.find(x=>x.k==='potion:5').basePrice,0);assert.equal(shop.items.find(x=>x.k==='potion:5').sellPrice,0);
console.log('OK Sale99:22 goods đúng ID/giá/món version4, đối chiếu Gen_Item native');
