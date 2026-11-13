// Mô phỏng rơi trang bị để cân bằng trước/sau khi đổi GH.roi.trangBi.
//   node tools/chuan-hoa/mo-phong-tb.mjs <bãi> <mã quái> <cấp quái> [số con]
//   node tools/chuan-hoa/mo-phong-tb.mjs 140 588 90 100000
import { roiTrangBi, tiLeTrangBi, gieoDong } from "../../backend/src/trangbi.js";

const [zone, mob, lvl, N] = process.argv.slice(2).map(Number);
if (!zone || !mob || !lvl) { console.error("Dùng: node tools/chuan-hoa/mo-phong-tb.mjs <bãi> <mã quái> <cấp quái> [số con]"); process.exit(2); }
const soCon = N || 100000;

const theLoai = new Map(), soDong = new Map(), dong = new Map();
let ra = 0, xanh = 0;
for (let i = 0; i < soCon; i++) {
  const m = roiTrangBi(zone, mob, lvl);
  if (!m) continue;
  ra++;
  const loai = m.k.split(":")[0];
  theLoai.set(loai, (theLoai.get(loai) || 0) + 1);
  if (m.d) { xanh++; soDong.set(m.d.length, (soDong.get(m.d.length) || 0) + 1); for (const [k] of m.d) dong.set(k, (dong.get(k) || 0) + 1); }
}
const pc = (x) => ((x / soCon) * 100).toFixed(3) + "%";
console.log(`Bãi ${zone} · quái ${mob} · cấp ${lvl} · ${soCon} con`);
console.log(`  tỉ lệ lý thuyết: ${(tiLeTrangBi(zone, mob) * 100).toFixed(3)}%/con`);
console.log(`  rơi trang bị    : ${ra} (${pc(ra)})`);
console.log(`  có dòng xanh    : ${xanh} (${ra ? ((xanh / ra) * 100).toFixed(1) : 0}% số món) — cấu hình ${(0.15 * 100)}%`);
console.log(`  số dòng         : ${[...soDong].sort().map(([k, v]) => k + " dòng " + v).join(", ")}`);
console.log(`  theo loại       : ${[...theLoai].sort((a, b) => b[1] - a[1]).map(([k, v]) => k + " " + v).join(", ")}`);
console.log(`  dòng hay gặp    : ${[...dong].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => k + " " + v).join(", ")}`);
