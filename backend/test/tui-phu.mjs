import assert from 'node:assert/strict';
import {tuiHoiMoiGiay,thanHanhCam,banDoCamThanHanh,TUI_HOI,THAN_HANH} from '../src/tui-phu.js';
import TK from '../src/tong-kim.json' with {type:'json'};
import PH from '../src/phong-hoa.json' with {type:'json'};
const bag=(...k)=>k.map((x,i)=>({u:i+1,k:x,n:1}));
// Tân Thủ Đan: chỉ hồi khi có trong túi và cấp < 60
assert.equal(tuiHoiMoiGiay({lvl:1,bag:bag(TUI_HOI.k)}),30);
assert.equal(tuiHoiMoiGiay({lvl:59,bag:bag(TUI_HOI.k)}),30);
assert.equal(tuiHoiMoiGiay({lvl:60,bag:bag(TUI_HOI.k)}),0);
assert.equal(tuiHoiMoiGiay({lvl:10,bag:bag('ms:71')}),0);
assert.equal(tuiHoiMoiGiay({lvl:10,bag:[{u:1,k:TUI_HOI.k,n:0}]}),0);
assert.equal(tuiHoiMoiGiay({lvl:10}),0);
// Thần Hành Phù: cấp >= 5 và bản đồ cấm theo shenxingfu.lua
assert.ok(thanHanhCam({lvl:4},2));assert.equal(thanHanhCam({lvl:5},2),null);assert.equal(thanHanhCam({lvl:5},53),null);
for(const z of [44,175,197,208,215,223,336,337,339,375,386,416,511,387,395,TK.bai,PH.bai]){assert.ok(banDoCamThanHanh(z),'cấm '+z);assert.ok(thanHanhCam({lvl:50},z),'cấm '+z);}
for(const z of [1,2,53,98,374,512])assert.equal(banDoCamThanHanh(z),false,'mở '+z);
assert.equal(THAN_HANH.k,'ms:1266');
console.log('tui-phu ok');
