// Sinh bảng tra trang bị cho máy chủ web (backend/src/tb-index.json) từ dữ liệu client:
//   assets/data/do-goc.json    — 721 món gốc (khoá "meleeweapon:12", lv = cấp yêu cầu)
//   assets/data/dong-xanh.json — bảng dòng xanh magicattrib.txt (w = trọng số theo loại món 0–10)
// Dùng bởi backend/src/trangbi.js khi quái rơi trang bị (Genre 0) theo bảng PC.
//
//   node tools/chuan-hoa/trang-bi.mjs --sinh     ghi backend/src/tb-index.json
//   node tools/chuan-hoa/trang-bi.mjs            chỉ in thống kê
//
// Loại món (t) theo ghi chú của dong-xanh.json: 0 vũ khí cận chiến, 1 đảm khí, 2 áo, 3 nhẫn, 4 dây chuyền,
// 5 giày, 6 đai, 7 mũ, 8 hộ uyển, 9 ngọc bội, 10 ngựa.
import fs from "node:fs";
import path from "node:path";
import { docJson, CO, WEB, NGAY } from "./lib.mjs";

const T = { meleeweapon: 0, rangeweapon: 1, armor: 2, ring: 3, amulet: 4, boot: 5, belt: 6, helm: 7, cuff: 8, pendant: 9, horse: 10 };
const DO = docJson("assets/data/do-goc.json").items || {};
const DX = docJson("assets/data/dong-xanh.json");

const mon = {};
for (const [k, x] of Object.entries(DO)) {
  const [tien, so] = String(k).split(":");
  if (!(tien in T)) continue;
  const id = Number(so) | 0;
  if (!id) continue;
  (mon[tien] = mon[tien] || []).push([id, Number(x.lv) || 1]);
}
for (const v of Object.values(mon)) v.sort((a, b) => a[1] - b[1] || a[0] - b[0]);

// dòng xanh: [khoá thuộc tính client, tiền tố 1/hậu tố 0, hệ (hậu tố), cấp dòng, min, max, trọng số theo loại món]
const rows = (DX.rows || []).map((r) => {
  const p0 = (r.p && r.p[0]) || [0, 0];
  return [r.k, r.pre ? 1 : 0, Number(r.se), Number(r.lv) || 1, Number(p0[0]) || 0, Number(p0[1]) || 0, (r.w || []).map(Number)];
});

const soMon = Object.values(mon).reduce((a, v) => a + v.length, 0);
console.log(`[trang-bi] ${Object.keys(mon).length} loại, ${soMon} món; ${rows.length} dòng xanh`);
for (const [k, v] of Object.entries(mon)) console.log(`  ${k}: ${v.length} món, lv ${v[0][1]}..${v[v.length - 1][1]}`);

if (CO.sinh) {
  const f = path.join(WEB, "backend/src/tb-index.json");
  fs.writeFileSync(f, JSON.stringify({
    _nguon: "assets/data/do-goc.json + dong-xanh.json (tools/chuan-hoa/trang-bi.mjs --sinh)",
    _ngay: NGAY, t: T, mon, rows,
  }));
  console.log(`[trang-bi] --sinh: đã ghi backend/src/tb-index.json (${(fs.statSync(f).size / 1024).toFixed(0)} KB)`);
}
