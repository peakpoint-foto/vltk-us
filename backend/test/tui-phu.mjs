import assert from 'node:assert/strict';
import {tuiHoiMoiGiay,thanHanhCam,banDoCamThanHanh,TUI_HOI,THAN_HANH} from '../src/tui-phu.js';
import TK from '../src/tong-kim.json' with {type:'json'};
import PH from '../src/phong-hoa.json' with {type:'json'};
import ZONES from '../src/zone-hop-le.json' with {type:'json'};
import {THAN_HANH as DI_LAI,khuCam} from '../src/than-hanh.js';
import {activityZone} from '../src/activity-exit.js';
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
// GO-C3 (27/11/2026): đường đặt điểm hồi sinh (tui-phu.js) và đường đi lại (than-hanh.js, /api/travel + menu) phải CÙNG một luật bản đồ cấm.
// Chủ dự án mở 341/342 ngày 17/11 (uy-thac-an-toan); 3360 là bến đò Phong Lăng Độ, cùng bản đồ c336 với 336 bị cấm.
for(const z of [341,342]){assert.equal(banDoCamThanHanh(z),false,'mở '+z);assert.equal(thanHanhCam({lvl:50},z),null,'đặt điểm hồi sinh được ở '+z);}
for(const z of [3360,336]){assert.ok(banDoCamThanHanh(z),'cấm '+z);assert.equal(DI_LAI.duocDung(z,50,{}),false,'không đi lại từ '+z);}
// z<=0 không phải bản đồ thật: đường đi lại loại thẳng (duocDung), đường hồi sinh loại ở bước catalog (chỉ bãi chính/phụ) — bỏ qua khi so luật cấm.
for(const z of [...ZONES.zone,3360].filter(z=>z>0)){
  const diLai=DI_LAI.duocDung(z,50,{tk:TK.bai,ph:PH.bai,hoatDong:activityZone}),hoiSinh=thanHanhCam({lvl:50},z)===null;
  assert.equal(hoiSinh,diLai,'hai đường Thần Hành Phù lệch luật ở bản đồ '+z);
}
assert.equal(khuCam(3360),true);
console.log('tui-phu ok');
