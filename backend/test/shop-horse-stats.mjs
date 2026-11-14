import assert from 'node:assert/strict';
import {giaMuaNguon} from '../src/gia-mua-nguon.js';
import {tinhChiso} from '../src/chiso.js';
import {ItemDB,equipStats} from '../../src/game/itemdb.js';
import {docJson} from '../../tools/chuan-hoa/lib.mjs';
const site=docJson('backend/src/cua-hang-vi-tri.json').sites.find(s=>s.shop===45);
const stock=docJson('backend/src/cua-hang-nguon.json').shops[45];
ItemDB.goc=docJson('assets/data/do-goc.json').items;
ItemDB.by=new Map(docJson('assets/web/item/items.json').items.map(x=>[x.k,x]));
for(const x of stock.items){
 const h={lvl:20,series:0,sex:'m',equip:{},viTri:{z:37,x:site.x,y:site.y}};
 const bought=giaMuaNguon(h,45,x.k,x.goods).item;assert.ok(bought);
 const equipped={...h,equip:{Horse:bought}},expected=structuredClone(equipped);delete expected.equip.Horse.ben;
 assert.deepEqual(tinhChiso(equipped),tinhChiso(expected),'purchased native horse is not broken');
 assert.deepEqual(equipStats(equipped,true),equipStats(expected,true));
 assert.ok(equipStats(equipped,true).moveSpeed>0);
 assert.ok(tinhChiso(equipped).stMax>tinhChiso(h).stMax);
 assert.equal(Object.hasOwn(bought,'ben'),false,'no durability attribute must stay absent');
}
console.log('OK all ten purchased native horses keep server/client stat bonuses without synthetic broken durability');
