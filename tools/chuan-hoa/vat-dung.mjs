// Danh mục công dụng vật phẩm cho máy chủ (K1, 16/11/2026).
// Nguồn: assets/data/ky-tran-cac.json (items[k].dung + buff), dữ liệu client dựng từ settings/item/004 + script\item\*.lua.
// Máy chủ trước đây không có bảng này nên /api/do act "dung" trả 409 cho mọi món trừ Tử Mẫu Lệnh.
//   node tools/chuan-hoa/vat-dung.mjs --sinh   ghi backend/src/vat-dung.json
//   node tools/chuan-hoa/vat-dung.mjs --kiem   báo lệch nếu file đang có khác nguồn
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const src = JSON.parse(fs.readFileSync(path.join(WEB, 'assets/data/ky-tran-cac.json'), 'utf8'));
const items = {};
for (const [k, v] of Object.entries(src.items || {}).sort(([a], [b]) => a.localeCompare(b))) {
  if (v && v.dung && typeof v.dung === 'object' && v.dung.loai) items[k] = {n: String(v.n || '').trim(), dung: v.dung};
}
// Bảng chiêu theo phái của server1 script/item/skillbook.lua (faction_skill_list): 90 / 120 cho Đại Thành Bí Kíp,
// Bí quyết kỹ năng cấp 120 (task/lv120skill/item/lv120skillbook.lua). Mã phái = GetLastFactionNumber() = hero.fac.
const PHAI = {
  0: {90: [318, 319, 321], 120: [709]}, 1: {90: [322, 325, 323], 120: [708]}, 2: {90: [339, 302, 342, 351], 120: [710]},
  3: {90: [353, 355, 390], 120: [711]}, 4: {90: [380, 328, 332], 120: [712]}, 5: {90: [336, 337], 120: [713]},
  6: {90: [357, 359], 120: [714]}, 7: {90: [361, 362, 391], 120: [715]}, 8: {90: [365, 368], 120: [716]}, 9: {90: [372, 375, 394], 120: [717]},
};
// dachengmiji_90.lua: bảng riêng (không có 351/390/391/394/332 như skillbook.lua)
const DAI_THANH_90 = {0: [318, 319, 321], 1: [322, 325, 323], 2: [339, 302, 342], 3: [353, 355], 4: [380, 328], 5: [336, 337], 6: [357, 359], 7: [361, 362], 8: [365, 368], 9: [372, 375]};
// skillbook.lua sbook_list: IniLevel 0 với 5 cuốn (AddMagic(id, 0))
const SACH_CAP0 = [351, 390, 394, 391, 332];
const sk = JSON.parse(fs.readFileSync(path.join(WEB, 'assets/web/skill/skills.json'), 'utf8'));
const tenChieu = {};
const can = new Set([...Object.values(PHAI).flatMap((p) => [...p[90], ...p[120]]), ...Object.values(items).filter((v) => v.dung.loai === 'sach').map((v) => v.dung.chieu)]);
(function walk(o) { if (Array.isArray(o)) o.forEach(walk); else if (o && typeof o === 'object') { if (Number.isInteger(o.id) && typeof o.n === 'string' && can.has(o.id)) tenChieu[o.id] = o.n; for (const v of Object.values(o)) walk(v); } })(sk);
for (const id of can) if (!tenChieu[id]) throw Error('Thiếu tên chiêu ' + id);
const out = {_nguon: 'assets/data/ky-tran-cac.json + server1 skillbook.lua / dachengmiji_*.lua (tools/chuan-hoa/vat-dung.mjs --sinh)', items, buff: src.buff || {},
  phai: PHAI, daiThanh90: DAI_THANH_90, sachCap0: SACH_CAP0, tenChieu: Object.fromEntries(Object.entries(tenChieu).sort(([a], [b]) => a - b))};
const file = path.join(WEB, 'backend/src/vat-dung.json'), text = JSON.stringify(out);
if (process.argv.includes('--sinh')) { fs.writeFileSync(file, text); console.log(`vat-dung.json: ${Object.keys(items).length} món, ${Object.keys(out.buff).length} trạng thái`); }
if (process.argv.includes('--kiem')) { if (fs.readFileSync(file, 'utf8') !== text) throw Error('backend/src/vat-dung.json lệch nguồn — chạy --sinh'); console.log('PASS vat-dung.json khớp nguồn'); }
