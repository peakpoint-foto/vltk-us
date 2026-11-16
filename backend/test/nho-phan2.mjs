// Fix-nho phần 2 (17/11/2026): Túi hồi tân thủ + Thần Hành Phù (đơn vị). node --import ./backend/test/register.mjs backend/test/nho-phan2.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {TUI_HOI,coTuiHoi,hoiThemMoiGiay} from '../src/tui-hoi.js';
import {THAN_HANH,khuCam,diemHoiSinhGanNhat} from '../src/than-hanh.js';
import {dungVatPham} from '../src/vat-dung.js';
let n=0;const pass=m=>{n++;console.log('PASS',m);};
// Túi hồi
assert.deepEqual(TUI_HOI,{khoa:'ms:5131',capDuoi:60,hoiSinhLuc:30,hoiNoiLuc:30});
assert.equal(coTuiHoi({lvl:59,bag:[{k:'ms:5131',n:1}]}),true);assert.equal(coTuiHoi({lvl:60,bag:[{k:'ms:5131',n:1}]}),false);assert.equal(coTuiHoi({lvl:10,bag:[{k:'ms:71',n:4}]}),false);assert.equal(coTuiHoi({lvl:10}),false);
pass('Túi hồi: chỉ khi trong túi và dưới cấp 60');
assert.equal(hoiThemMoiGiay({lvl:10,bag:[{k:'ms:5131',n:1}]}),30);assert.equal(hoiThemMoiGiay({lvl:10,bag:[]}),0);
pass('máy chủ cho phép hồi thêm 30 SL/giây (không bị coi là hồi ảo) chỉ khi có túi');
const nhip=readFileSync(new URL('../src/api/nhip.js',import.meta.url),'utf8');assert.match(nhip,/hpMax \* GH\.hp\.hoiToiDa \* dt \+ hoiThemMoiGiay\(hero, \{ zone, tangIchHoi: tangIch\.hoi \}\) \* dt/);
pass('nhip.js dùng hoiThemMoiGiay trong trần hồi');
// Thần Hành Phù
const ctx={tk:900001,ph:900002,hoatDong:z=>z===480};
assert.equal(THAN_HANH.duocDung(37,5,ctx),true);assert.equal(THAN_HANH.duocDung(37,4,ctx),false);
for(const z of [375,386,416,511,44,175,197,208,213,223,336,339,341,342,387,395])assert.ok(khuCam(z),String(z));
for(const z of [37,53,319,340,374,512])assert.ok(!khuCam(z),String(z));
assert.equal(THAN_HANH.duocDung(900001,50,ctx),false);assert.equal(THAN_HANH.duocDung(900002,50,ctx),false);assert.equal(THAN_HANH.duocDung(480,50,ctx),false);assert.equal(THAN_HANH.duocDung(null,50,ctx),false);
pass('Thần Hành Phù: cấp ≥ 5, chặn khu cấm của shenxingfu.lua và bãi hoạt động');
assert.equal(THAN_HANH.dsLuyen().length,38);assert.ok(THAN_HANH.dsThanh().length>=9);
pass('38 bãi luyện công, thành/thôn không gồm bãi ghi danh');
assert.equal(diemHoiSinhGanNhat({z:319,x:1,y:1}),null);assert.equal(diemHoiSinhGanNhat({z:325,x:1,y:1}),null);assert.equal(diemHoiSinhGanNhat({z:53,x:1,y:1}).map,53);
pass('điểm hồi sinh: chỉ thành/thôn có rương');
// Túi hồi dùng chuột phải: không tiêu hao
{const h={lvl:10,bag:[],srv:{}};const r=dungVatPham(h,{u:1,k:'ms:5131',n:1},{},Date.now());assert.equal(r.bot,0);assert.match(r.msg,/tự có tác dụng/);pass('chuột phải túi hồi: không tiêu hao, báo tự có tác dụng');}
console.log(`\n${n} PASS`);
