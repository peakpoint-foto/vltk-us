// K1 (16/11/2026): công dụng vật phẩm phía máy chủ theo script server1.
// node --import ./backend/test/register.mjs backend/test/k1-vat-dung.mjs
import assert from 'node:assert/strict';
import {dungVatPham,coTheBan,buffConLai,heSoKinhNghiem,chieuBuff,LOAI_DA_CAI} from '../src/vat-dung.js';
import {diemKyNang} from '../src/luyen.js';
import G from '../src/ktc-gia.json';
const NOW = Date.parse('2026-11-16T15:00:00Z');
const hero = (o = {}) => ({lvl: 90, exp: 0, fac: 0, skills: {}, skMin: {}, bag: [], srv: {}, ...o});
const item = (k, o = {}) => ({u: 1000001, k, n: 1, ...o});
const use = (h, k, body = {}, rnd = () => 0.5, b = item(k)) => dungVatPham(h, b, body, NOW, rnd);
let n = 0; const pass = (m) => { n++; console.log('PASS', m); };

// ---- bán: chỉ món dùng được
const all = [...new Set([...Object.keys(G.xu), ...Object.keys(G.pd)])], an = all.filter((k) => !coTheBan(k)).sort();
assert.deepEqual(an, ['ms:15', 'ms:1884', 'qk:979']);   // ms:1157 Bạch Câu Hoàn đã mở bán lại cùng ủy thác (17/11/2026)
assert.ok(coTheBan('ms:56') && coTheBan('ms:71') && coTheBan('qk:489') && coTheBan('ms:1427'));
pass(`Kỳ Trân Các: ${all.length - an.length}/${all.length} món có giá được bán, ẩn ${an.join(', ')}`);

// ---- sách (skillbook.lua LearnSkillByBook)
{ const h = hero(); const r = use(h, 'ms:56'); assert.equal(r.bot, 1); assert.equal(h.skills['318'], 1); assert.ok(h.books.includes(318)); assert.match(r.msg, /Đạt Ma Độ Giang/); pass('sách đúng phái, cấp 90 → học chiêu cấp 1, ghi books'); }
{ const h = hero({fac: 1}); assert.ok(use(h, 'ms:56').loi); assert.deepEqual(h.skills, {}); pass('sách sai phái → không học, không tiêu'); }
{ const h = hero({lvl: 79}); assert.ok(use(h, 'ms:56').loi); pass('sách cấp 79 → không học'); }
{ const h = hero({skills: {'318': 5}}); assert.ok(use(h, 'ms:56').loi); assert.equal(h.skills['318'], 5); pass('sách đã có chiêu → không học'); }
{ const h = hero({fac: 2}); const r = use(h, 'ms:28'); assert.equal(r.bot, 1); assert.equal(h.skills['351'], 0); pass('Loạn Hoàn Kích (IniLevel 0) → học ở cấp 0'); }
{ const h = hero({fac: 4, lvl: 100}); const pts0 = diemKyNang(h).con; use(h, 'ms:59'); assert.equal(h.skills['332'], 0); assert.equal(diemKyNang(h).con, pts0); pass('sách không làm mất điểm kỹ năng'); }

// ---- Đại Thành Bí Kíp 90 / 120 (dachengmiji_*.lua)
{ const h = hero({skills: {'318': 7, '319': 20}}); const r = use(h, 'ms:2424'); assert.equal(r.bot, 0); assert.deepEqual(r.them.chon, [[318, 'Đạt Ma Độ Giang', 7]]);
  const r2 = use(h, 'ms:2424', {chon: 318}); assert.equal(r2.bot, 1); assert.equal(h.skills['318'], 20); pass('Đại Thành 90: hỏi chọn chiêu đã học < 20, chọn → cấp 20'); }
{ const h = hero({skills: {'318': 7}}); assert.ok(use(h, 'ms:2424', {chon: 319}).loi); pass('Đại Thành 90: chọn chiêu chưa học → từ chối'); }
{ const h = hero({fac: null}); assert.ok(use(h, 'ms:2424').loi); pass('Đại Thành: chưa vào phái → từ chối'); }
{ const h = hero({fac: 2, skills: {'351': 3}}); assert.ok(use(h, 'ms:2424').loi); pass('Đại Thành 90 dùng bảng dachengmiji_90 (Đường Môn không có 351)'); }
{ const h = hero({lvl: 130, skills: {'709': 4}}); const r = use(h, 'ms:2425', {chon: 709}); assert.equal(r.bot, 1); assert.equal(h.skills['709'], 20); pass('Đại Thành 120 → chiêu 120 cấp 20'); }

// ---- Bí quyết kỹ năng 120 (lv120skillbook.lua)
{ const h = hero({lvl: 119}); assert.ok(use(h, 'ms:1125').loi); const h2 = hero({lvl: 120, fac: 9}); assert.equal(use(h2, 'ms:1125').bot, 1); assert.equal(h2.skills['717'], 1); assert.ok(use(h2, 'ms:1125').loi); pass('Bí quyết 120: cấp ≥ 120, học chiêu 120 của phái một lần'); }

// ---- Võ Lâm Mật Tịch / Tẩy Tủy Kinh (15 lần)
{ const h = hero({lvl: 80}); const t0 = diemKyNang(h).tong; for (let i = 0; i < 15; i++) assert.equal(use(h, 'ms:26').bot, 1); assert.ok(use(h, 'ms:26').loi); assert.equal(h.mt, 15); assert.equal(diemKyNang(h).tong, t0 + 15); pass('Võ Lâm Mật Tịch: +1 điểm kỹ năng, tối đa 15 lần'); }
{ const h = hero({lvl: 79}); assert.ok(use(h, 'ms:26').loi); pass('Võ Lâm Mật Tịch cấp 79 → không dùng'); }
for (const [lvl, d] of [[80, 1], [81, 1], [82, 2], [85, 3], [87, 4], [88, 5], [150, 5]]) { const h = hero({lvl}); use(h, 'ms:22'); assert.equal(h.tiemNangThem, d, `cấp ${lvl}`); }
{ const h = hero({lvl: 100}); for (let i = 0; i < 15; i++) use(h, 'ms:22'); assert.ok(use(h, 'ms:22').loi); assert.equal(h.tiemNangThem, 75); pass('Tẩy Tủy Kinh: +1..5 tiềm năng theo cấp 80–89, tối đa 15 lần'); }

// ---- Thiết La Hán (tie-luohan.lua)
{ const h = hero({lvl: 131}); assert.ok(use(h, 'ms:23').loi); pass('Thiết La Hán: trên cấp 130 không có tác dụng'); }
{ const h = hero({lvl: 55, exp: 0}); use(h, 'ms:23', {}, () => 0.995); assert.equal(h.srv.laHan.kn, Math.floor(104980 * 100 / 200)); const h2 = hero({lvl: 55}); use(h2, "ms:23", {}, () => 0.1); assert.equal(h2.srv.laHan.kn, 104980); pass('Thiết La Hán: kinh nghiệm theo bậc cấp và số ngẫu nhiên như server1'); }
{ const h = hero({lvl: 100, srv: {laHan: {ngay: '2026-11-16', kn: 150000000 - 1000}}}); assert.ok(use(h, 'ms:23', {}, () => 0.1).loi); pass('Thiết La Hán: chặn 150.000.000 kinh nghiệm/ngày'); }

// ---- trạng thái (Tiên Thảo Lộ…)
{ const h = hero(); assert.equal(use(h, 'ms:71').bot, 1); assert.equal(buffConLai(h, NOW).x2, 3600); assert.equal(heSoKinhNghiem(h, NOW), 2); assert.ok(use(h, 'ms:71').loi); pass('Tiên Thảo Lộ: x2 kinh nghiệm 1 giờ, không dùng chồng');
  assert.equal(use(h, 'ms:1181').bot, 1); assert.equal(buffConLai(h, NOW).x2, 28800); assert.ok(use(h, 'ms:71').loi); assert.ok(use(h, 'ms:1181').loi); pass('Tiên Thảo Lộ Đặc Biệt thay bản thường, sau đó không dùng thêm');
  assert.equal(heSoKinhNghiem(h, NOW + 28801e3), 1); chieuBuff(h, NOW + 28801e3); assert.deepEqual(h.buff, {}); pass('hết hạn → hệ số 1, hero.buff rỗng'); }
{ const h = hero(); use(h, 'ms:117'); use(h, 'ms:118'); const b = buffConLai(h, NOW); assert.ok(b.noiDoc && !b.noiPho); pass('hoàn nhóm Nội: dùng loại mới thì loại cũ hết'); }
{ const h = hero(); use(h, 'ms:1'); assert.equal(use(h, 'ms:1').bot, 1); pass('hoàn làm mới được (lamMoi)'); }

// ---- ngựa, lễ bao
{ const h = hero(); const r = use(h, 'ms:2328'); assert.equal(r.bot, 1); const m = h.bag.find((x) => x.k.startsWith('horse:')); assert.equal(m.het, NOW + 30 * 86400e3); pass('Mã bài → ngựa hạn 30 ngày'); }
{ const h = hero(); use(h, 'ms:2340'); assert.ok(h.bag.find((x) => x.k === 'qk:195' && x.het === NOW + 43200 * 60e3)); pass('Nhạc Vương Kiếm lễ bao → Nhạc Vương Kiếm hạn 43200 phút'); }
{ const h = hero(); use(h, 'ms:1665'); assert.equal(h.bag.reduce((t, x) => t + (x.k === 'ms:23' ? x.n : 0), 0), 10); pass('Thiết La Hán Lễ Bao → 10 Thiết La Hán'); }
{ const h = hero(); const r = use(h, 'ms:2527'); assert.equal(r.bot, 0); assert.equal(r.them.hoiSo, 60); const r2 = use(h, 'ms:2527', {so: 25}); assert.equal(r2.conLai, 35); assert.equal(h.bag.find((x) => x.k === 'potion:44').n, 25); pass('Hồi thiên tái tạo lễ bao: hỏi số, rút 25, còn 35'); }

// ---- khác
{ const h = hero(); use(h, 'ms:122'); assert.equal(h.pd.diem, 10); pass('Phúc Duyên Lộ (Tiểu): +10 điểm'); }
{ const h = hero({lvl: 50}); const r = use(h, 'ms:1773', {}, () => 0.5); assert.equal(r.bot, 1); assert.ok(h.lvl > 50); pass('Huân công bài: cộng kinh nghiệm theo bảng 30/40/30'); }
{ const h = hero(); const r = dungVatPham(h, item('ms:1157'), {}, NOW); assert.equal(r.bot, 1); assert.equal(h.bch, 4 * 3600); pass('Bạch Câu Hoàn: +4 giờ ủy thác (hero.bch)'); }
assert.equal(LOAI_DA_CAI.size, 18);
console.log(`${n} PASS`);
