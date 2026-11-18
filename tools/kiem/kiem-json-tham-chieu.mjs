// L8 — kiểm tham chiếu chéo dữ liệu JSON: bảng rơi, zone, cấp bãi, elite.
// Chạy: node tools/kiem/kiem-json-tham-chieu.mjs  (test json-tham-chieu gọi hàm kiemThamChieu)
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, dirname } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const doc = (p) => JSON.parse(readFileSync(join(ROOT, p), "utf8"));

export function kiemThamChieu(duLieu = null) {
  const loi = [];
  const drops = duLieu?.drops || doc("backend/src/drops-source.json");
  const baiCap = duLieu?.baiCap || doc("backend/src/bai-cap.json").bai;
  const elite = duLieu?.elite || doc("backend/src/native-elite-spawns.json");
  // Không có một "vũ trụ zone" đầy đủ trong repo (map.json chỉ có 50 zone, bai-cap 132, client PC nhiều hơn),
  // nên chỉ kiểm tham chiếu nội bộ giữa các bảng cấu hình server.
  for (const [zone, ds] of Object.entries(drops.maps || {})) {
    if (!ds || typeof ds !== "object" || Array.isArray(ds)) { loi.push(`drops.maps[${zone}]: phải là object`); continue; }
    for (const [tpl, link] of Object.entries(ds)) {
      if (!link || typeof link !== "object") { loi.push(`drops.maps[${zone}][${tpl}]: link không hợp lệ`); continue; }
      if (!link || !link.file) loi.push(`drops.maps[${zone}][${tpl}]: thiếu file`);
      else if (!drops.tables[link.file]) loi.push(`drops.maps[${zone}][${tpl}]: bảng ${link.file} không tồn tại`);
      if (!Number.isInteger(link.rolls) || link.rolls < 0) loi.push(`drops.maps[${zone}][${tpl}]: rolls không hợp lệ (${link.rolls})`);
    }
  }
  for (const [zone, link] of Object.entries(drops.elites || {})) {
    if (!link || !link.file) loi.push(`drops.elites[${zone}]: thiếu file`);
    else if (!drops.tables[link.file]) loi.push(`drops.elites[${zone}]: bảng ${link.file} không tồn tại`);
  }
  for (const [zone, cap] of Object.entries(baiCap || {})) {
    if (!Array.isArray(cap) || cap.length !== 2 || !Number.isInteger(cap[0]) || !Number.isInteger(cap[1]) || !(cap[0] <= cap[1]))
      loi.push(`bai-cap[${zone}]: khoảng cấp không hợp lệ`);
  }
  for (const [zone, v] of Object.entries(elite.maps || {})) {
    if (v && v.rate != null && (!Number.isInteger(v.rate) || v.rate < 0)) loi.push(`native-elite-spawns[${zone}]: rate không hợp lệ`);
    // Bảng elite native phải có bảng rơi elite tương ứng, nếu không quái tinh anh rơi theo bảng thường.
    if (v && v.rate > 0 && !drops.elites[zone]) loi.push(`native-elite-spawns: zone ${zone} có rate ${v.rate} nhưng drops.elites thiếu`);
  }
  return loi;
}

if (process.argv[1] && process.argv[1].endsWith("kiem-json-tham-chieu.mjs")) {
  const loi = kiemThamChieu();
  if (loi.length) { console.error("LỖI THAM CHIẾU:\n" + loi.join("\n")); process.exit(1); }
  console.log("OK: tham chiếu chéo dữ liệu JSON hợp lệ");
}
