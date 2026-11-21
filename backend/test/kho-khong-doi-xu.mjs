import assert from 'node:assert/strict';
import {KHO_ACTS,xuLyKho} from '../src/kho.js';
// gold -> Xu is metered by economy.js through /api/do; the chest module must never mint Xu itself.
assert.equal(KHO_ACTS.has('doiXu'),false,'doiXu is not a chest action');
const hero={gold:50_000_000,xu:0,bag:[]};
const r=await xuLyKho({env:{},nd:{id:1},slot:0,hero,bag:hero.bag,body:{n:3},act:'doiXu',sql:[]});
assert.ok(r.loi,'unsupported action is refused');
assert.equal(hero.xu,0);assert.equal(hero.gold,50_000_000);
// the neighbouring money action keeps working
const ok=await xuLyKho({env:{},nd:{id:1},slot:0,hero,bag:hero.bag,body:{n:1000},act:'gui',sql:[]});
assert.ok(!ok.loi);assert.equal(hero.gold,49_999_000);assert.equal(hero.tienRuong,1000);
console.log('kho-khong-doi-xu checks passed');
