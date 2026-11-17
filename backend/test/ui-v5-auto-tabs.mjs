import assert from "node:assert/strict";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const src = fs.readFileSync(root + "src/game/trothu.js", "utf8");

assert.match(src, /const TABS = \["Phục Hồi", "Chiến Đấu", "Hậu Cần", "Luyện Công", "Nhật Đồ", "Tổ Đội", "Auto PK"\]/, "TABS phải đúng 7 nhóm A01–A07");
assert.match(src, /TAB_NHAT = TABS\.indexOf\("Nhật Đồ"\)/, "TAB_NHAT phải trỏ Nhật Đồ");
assert.match(src, /\[this\._thuoc, this\._chienDau, this\._hauCan, this\._quai, this\._nhat, this\._doi, this\._pk\]/, "render phải map 7 builder");
assert.match(src, /_con\(ds, key = this\.tab\)/, "_con phải nhận key riêng cho tab con");
assert.match(src, /this\._con\(\["Kỹ năng", "Boss Hoàng Kim", "Phong Hỏa"\], "chienDau"\)/, "Chiến Đấu thiếu key chienDau");
assert.match(src, /this\._con\(\["Về thành", "Tiện ích", "Khác"\], "hauCan"\)/, "Hậu Cần thiếu key hauCan");
assert.match(src, /this\._con\(\["Nhiệm vụ ngày", "Tra cứu"\], "tienIch"\)/, "Tiện ích thiếu key tienIch");
assert.match(src, /out\.push\(\.\.\.this\._bai\(A, h\)\);/, "Luyện Công không được tự chèn Tổ đội");
assert.doesNotMatch(src, /out\.push\(\.\.\.this\._bai\(A, h\), \.\.\.this\._doi\(A, h\)\)/, "_quai còn chèn _doi");
assert.match(src, /_save\(\) \{ this\.api\.save\(\); \}/, "_save phải giữ api.save");

const { chuanAuto } = await import("../../src/game/auto.js");
const hero = {
  nhanh: [],
  auto: {
    thuoc: [{ on: 1, pct: 40, k: "potion:hp1" }],
    danh: { cach: "td", td: { bai: 7, ds: [[1, 2]] }, doi: 9 },
    doi: { tuMoi: 1, tuVao: 1 },
    nhat: { kieu: "rac" },
    pk: { on: 1 },
    veThanh: { on: 1, pct: 20 },
  },
};
const out = chuanAuto(hero, () => false);
assert.equal(out, hero.auto, "chuanAuto phải ghi tại chỗ hero.auto");
assert.equal(out.thuoc[0].pct, 40, "mất pct thuốc");
assert.equal(out.thuoc[0].k, "potion:hp1", "mất loại thuốc");
assert.equal(out.danh.cach, "td", "mất cách đánh");
assert.equal(out.danh.td.bai, 7, "mất bãi treo");
assert.equal(out.danh.doi, 9, "mất đổi mục tiêu");
assert.equal(out.doi.tuMoi, 1, "mất tự mời đội");
assert.equal(out.doi.tuVao, 1, "mất tự vào đội");
assert.equal(out.nhat.kieu, "rac", "mất kiểu nhặt");
assert.equal(out.pk.on, 1, "mất Auto PK");
assert.equal(out.veThanh.on, 1, "mất tự về thành");

const again = chuanAuto(hero, () => false);
assert.equal(again.danh.cach, "td");
assert.equal(again.doi.tuMoi, 1);
assert.equal(again.pk.on, 1);

console.log("V5 Auto: 7 tab A01–A07, key hero.auto đọc/ghi và chuẩn hóa ổn định");
