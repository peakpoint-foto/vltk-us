import assert from 'node:assert/strict';
import {daTauMenu} from '../../src/game/da-tau-ui.js';
const menu=daTauMenu({ds:[],homNay:{nhan:0,tra:0},gioiHan:50,goiY:[{id:1001,loai:1,ten:'meleeweapon:21',link:1}]},()=> 'Kiếm');
assert.match(menu.text,/Dã Tẩu/);assert.match(menu.opts[0][0],/Kiếm/);assert.deepEqual(menu.opts[0][1],{viec:'nhan',id:1001,loai:1,link:1});
const active=daTauMenu({ds:[{id:8,id_nv:1001,loai:1,ten:'meleeweapon:21',trang_thai:1}],homNay:{nhan:1,tra:0}});
assert.ok(active.opts.some(o=>o[1]?.viec==='tra'&&o[1].khoa===8));assert.ok(active.opts.some(o=>o[1]?.viec==='huy'&&o[1].khoa===8));
assert.equal(daTauMenu({say:{text:'modern',opts:[]}}),null);
console.log('Dã Tẩu legacy API menu receive/deliver/cancel contracts checked');
