import assert from 'node:assert/strict';
import {reviveOnRelog,relogDestination} from '../src/death-relog.js';
import TK from '../src/tong-kim.json' with {type:'json'};
const mk=(z,extra={})=>({lvl:5,srv:{chet:{luc:1},mau:{hp:0,mp:0,t:1},travelEpoch:0},viTri:{z,x:100,y:100},...extra});
// chết ở bãi thường, đã mở rương ở thành 1 → về thành 1; chưa mở rương → Ba Lăng huyện (53)
let h=mk(2,{revival:{map:1,id:2}});
assert.ok(reviveOnRelog(h,1000));assert.equal(h.srv.mau.hp>0,true);assert.equal(h.srv.chet,undefined);assert.equal(h.srv.vt?.z??h.viTri.z,1);
h=mk(2);assert.ok(reviveOnRelog(h,1000));assert.equal(h.srv.vt?.z??h.viTri.z,53);
// revival rác → Ba Lăng
assert.equal(relogDestination(mk(2,{revival:{map:999999,id:0}})).z,53);
// Tống Kim giữ nguyên; người sống không đổi
h=mk(TK.bai);assert.equal(reviveOnRelog(h,1000),false);assert.ok(h.srv.chet);
h=mk(2);delete h.srv.chet;h.srv.mau.hp=50;assert.equal(reviveOnRelog(h,1000),false);
console.log('death-relog ok');
