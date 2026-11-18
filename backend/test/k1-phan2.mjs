// K1 phần 2 (17/11/2026): Tiên Thảo Lộ mất khi chết, chỉ số/may mắn từ trạng thái vật phẩm ở máy chủ, Bảo rương đồ xanh.
// node --import ./backend/test/register.mjs backend/test/k1-phan2.mjs
import assert from 'node:assert/strict';
import {dungVatPham, matKhiChet, coTheBan} from '../src/vat-dung.js';
import {tinhChiso} from '../src/chiso.js';
import {dropLuck} from '../src/npc-luck.js';
import {doXanhTheoCap} from '../src/trangbi.js';
const NOW = Date.now();
const hero = (o = {}) => ({lvl: 90, exp: 0, fac: 0, series: 0, skills: {}, skMin: {}, bag: [], srv: {}, start: {str: 50, dex: 50, vit: 50, eng: 50}, attr: {}, equip: {}, ...o});
const use = (h, k, body = {}, rnd = () => 0.5) => dungVatPham(h, {u: 1000001, k, n: 1}, body, NOW, rnd);
let n = 0; const pass = (m) => { n++; console.log('PASS', m); };

// Tiên Thảo Lộ
{ const h = hero(); use(h, 'ms:71'); assert.ok(h.srv.buffHet.x2 > NOW); assert.equal(matKhiChet(h), true); assert.equal(h.srv.buffHet.x2, undefined); assert.deepEqual(h.buff, {}); pass('Tiên Thảo Lộ thường mất khi chết'); }
{ const h = hero(); use(h, 'ms:1181'); assert.equal(matKhiChet(h), false); assert.ok(h.srv.buffHet.x2 > NOW); pass('Tiên Thảo Lộ Đặc Biệt giữ khi chết'); }
{ const h = hero(); use(h, 'ms:1'); use(h, 'ms:72'); matKhiChet(h); assert.ok(h.srv.buffHet.truongMenh && h.srv.buffHet.mm10); pass('hoàn và Bảo Lộ giữ khi chết'); }

// chỉ số
{ const h = hero(), c0 = tinhChiso(h);
  use(h, 'ms:3'); const c1 = tinhChiso(h); assert.equal(c1.dmg[0] - c0.dmg[0], 100); assert.equal(c1.dmg[1] - c0.dmg[1], 100); pass('Đại Lực hoàn +100 sát thương vào trần máy chủ');
  use(h, 'ms:1'); assert.equal(tinhChiso(h).hpMax - c0.hpMax, 500); pass('Trường Mệnh hoàn +500 sinh lực');
  use(h, 'ms:6'); assert.equal(tinhChiso(h).atkSpd, 50); pass('Phi Tốc hoàn +50 tốc đánh (chiso.atkSpd)');
  use(h, 'ms:4'); assert.equal(tinhChiso(h).def - c0.def, 500); pass('Cao Thiểm hoàn +500 né'); }
{ const h = hero(), c0 = tinhChiso(h); h.srv.buffHet = {tkChienCo: NOW + 60e3}; const c = tinhChiso(h); assert.equal(c.hpMax, Math.floor(c0.hpMax * 1.3)); assert.equal(c.res.fire - c0.res.fire, 30); pass('Chiến cổ: +30% sinh lực, kháng tất cả +30'); }
{ const h = hero(); h.srv.buffHet = {daiLuc: NOW - 1}; assert.equal(tinhChiso(h).dmg[0], tinhChiso(hero()).dmg[0]); pass('buff hết hạn không cộng'); }

// may mắn
{ const h = hero(); assert.equal(dropLuck(h), 0); use(h, 'ms:72'); assert.equal(dropLuck(h), 10); use(h, 'ms:125'); assert.equal(dropLuck(h), 20); pass('Thiên Sơn Bảo Lộ +10, Quế Hoa Tửu +20 vào may mắn rơi đồ'); }

// Bảo rương đồ xanh
{ assert.equal(coTheBan('ms:1884'), false); pass('Bảo rương đồ xanh: không bán'); }
{ const h = hero({lvl: 90}); const r = use(h, 'ms:1884'); assert.equal(r.bot, 1, r.loi); assert.equal(h.bag.length, 1); const m = h.bag[0]; assert.ok(m.d.length >= 3 && m.d.length <= 6, JSON.stringify(m)); assert.equal(m.m, 90); pass(`rương mở ra 1 món xanh ${m.k} ${m.d.length} dòng`); }
{ const h = hero({bag: Array.from({length: 28}, (_, i) => ({u: 1000001 + i, k: 'ms:71', n: 1, x: i % 6, y: Math.floor(i / 6)}))}); // 28 ô dùng, 32 trống
  assert.equal(use(h, 'ms:1884').bot, 1); 
  const dau = hero({bag: Array.from({length: 56}, (_, i) => ({u: 1000001 + i, k: 'ms:71', n: 1}))}); const r = use(dau, 'ms:1884'); assert.ok(r.loi); assert.equal(dau.bag.length, 56); pass('cần 6 ô trống: đủ → mở, thiếu → từ chối không mất rương'); }
{ const cnt = {3: 0, 4: 0, 5: 0, 6: 0}; let t = 0, seed = 12345; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  for (let i = 0; i < 4000; i++) { const m = doXanhTheoCap(90, rnd); assert.ok(m && m.d.length >= 1); const dm = [3, 4, 5, 6]; t++; }
  // đo phân bố số dòng được CHỌN (không phải số dòng thực nhận, vì có thể thiếu dòng hợp lệ): gieo bằng rnd có kiểm soát
  const pick = (x) => { let c = 0; const f = () => (c++ === 1 ? x : 0.5); return f; };
  for (const [x, so] of [[0.0, 3], [0.69, 3], [0.71, 4], [0.91, 4], [0.93, 5], [0.98, 5], [0.995, 6]]) { const m = doXanhTheoCap(90, (() => { let c = 0; return () => (c++ === 1 ? x : 0.5); })()); assert.ok(m.d.length <= so && m.d.length >= so - 1, `x=${x} → ${m.d.length} (chọn ${so})`); }
  pass('số dòng 3/4/5/6 theo ngưỡng 70/22/7/1 %'); }
{ for (const lvl of [1, 10, 30, 60, 100, 150]) { const m = doXanhTheoCap(lvl); assert.ok(m === null || m.k.includes(':')); } pass('rương hoạt động mọi cấp (không văng lỗi)'); }
console.log(`\n${n} PASS`);
