import assert from 'node:assert/strict';
import {giaMuaNguon} from '../src/gia-mua-nguon.js';
import {tinhChiso} from '../src/chiso.js';
import {ItemDB,equipStats} from '../../src/game/itemdb.js';
import {docJson} from '../../tools/chuan-hoa/lib.mjs';
const sites=docJson('backend/src/cua-hang-vi-tri.json').sites,shops=docJson('backend/src/cua-hang-nguon.json').shops;
ItemDB.goc=docJson('assets/data/do-goc.json').items;
ItemDB.by=new Map(docJson('assets/web/item/items.json').items.map(x=>[x.k,x]));
for(const sale of [43,44,45,46,47,48,49])for(const x of shops[sale].items){
 const site=sites.find(s=>s.shop===sale);
 const h={lvl:20,series:0,sex:'m',equip:{},viTri:{z:site.bai,x:site.x,y:site.y}};
 const bought=giaMuaNguon(h,sale,x.k,x.goods).item;assert.ok(bought);
 const equipped={...h,equip:{Horse:bought}},expected=structuredClone(equipped);delete expected.equip.Horse.ben;
 assert.deepEqual(tinhChiso(equipped),tinhChiso(expected),'purchased native horse is not broken');
 assert.deepEqual(equipStats(equipped,true),equipStats(expected,true));
 assert.ok(equipStats(equipped,true).moveSpeed>0);
 assert.ok(tinhChiso(equipped).stMax>tinhChiso(h).stMax);
 assert.equal(Object.hasOwn(bought,'ben'),false,'no durability attribute must stay absent');
}
console.log('OK all seventy native horse offers keep server/client stat bonuses without synthetic broken durability');
