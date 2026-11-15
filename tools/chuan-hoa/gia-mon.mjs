// Bảng giá món theo máy chủ PC (settings/item/004/*.txt, cột giá sau phần giới thiệu).
//   node tools/chuan-hoa/gia-mon.mjs --sinh      ghi backend/src/gia-mon.json (giá PC từng món)
//                                                + backend/src/gia-thuoc.json (giá thuốc: assets/data/thuoc.json)
//   node tools/chuan-hoa/gia-mon.mjs --sinh --sua-goc   đồng thời vá do-goc.json: giá vũ khí đang 0
//                                                        -> giá PC / 2 (bằng đúng quy ước các món khác)
//
// Khoá món = "<tên tệp>:<số thứ tự dòng>" (1-based, bỏ dòng tiêu đề) — cùng quy ước với do-goc.json
// (kiểm: armor:1 = dòng 1 của armor.txt). Giá dùng cho api/do.js act=ban: giá PC × GH.ban.heSo.
import fs from "node:fs";
import path from "node:path";
import { docJson, CO, WEB, NGAY } from "./lib.mjs";

const SRC = path.join(WEB, "..", "server clone", "server1", "settings", "item", "004");
const goc = docJson("assets/data/do-goc.json").items || {};
// chỉ đọc các tệp loại món mà do-goc.json dùng (armor, helm, meleeweapon, horse, boot, rangeweapon,
// cuff, pendant, belt, amulet, ring) — các tệp khác (goldequip, magicscript, questkey…) không thuộc trang bị
const TIEN_TO = new Set(Object.keys(goc).map((k) => String(k).split(":")[0]));
const gia = {};
let soDong = 0;
for (const f of fs.readdirSync(SRC).filter((x) => x.endsWith(".txt") && TIEN_TO.has(path.basename(x, ".txt")))) {
  const ten = path.basename(f, ".txt");
  const dong = fs.readFileSync(path.join(SRC, f), "utf8").replace(/^\uFEFF/, "").split(/\r?\n/).slice(1);
  let i = 0;
  for (const d of dong) {
    if (!d.trim()) continue;
    const c = d.split("\t");
    i++;
    const k = `${ten}:${i}`;
    if (!goc[k]) continue;              // chỉ giữ món do-goc.json có (khoá dùng chung)
    const p = Number(c[10]);            // [8] giới thiệu, [9] trống, [10] giá
    if (Number.isFinite(p) && p > 0) { gia[k] = p; soDong++; }
  }
}
console.log(`[gia-mon] ${Object.keys(gia).length} món có giá trong ${SRC}`);
// Giá thuốc (mua ở cửa hàng NPC): assets/data/thuoc.json cột `gia` — client hiển thị đúng số này.
const TH = docJson("assets/data/thuoc.json");
const giaThuoc = {};
for (const [k, x] of Object.entries(TH.items || {})) { const p = Number(x && x.gia) || 0; if (p > 0) giaThuoc[k] = p; }
console.log(`[gia-mon] ${Object.keys(giaThuoc).length} loại thuốc có giá (thuoc.json)`);
if (CO.sinh) {
  const f = path.join(WEB, "backend/src/gia-mon.json");
  fs.writeFileSync(f, JSON.stringify({ _nguon: "server clone/server1/settings/item/004/*.txt cột giá (tools/chuan-hoa/gia-mon.mjs --sinh)", _ngay: NGAY, gia }));
  console.log(`[gia-mon] --sinh: ghi backend/src/gia-mon.json (${(fs.statSync(f).size / 1024).toFixed(0)} KB, ${soDong} món)`);
  const ft = path.join(WEB, "backend/src/gia-thuoc.json");
  fs.writeFileSync(ft, JSON.stringify({ _nguon: "assets/data/thuoc.json cột giá (tools/chuan-hoa/gia-mon.mjs --sinh)", _ngay: NGAY, gia: giaThuoc }));
  console.log(`[gia-mon] --sinh: ghi backend/src/gia-thuoc.json (${Object.keys(giaThuoc).length} loại)`);
  // danh sách thuốc CÓ BÁN ở cửa hàng (assets/data/thuoc.json → shops) — máy chủ chỉ cho mua món có bán
  const ban = [...new Set(Object.values(TH.shops || {}).flat())].filter((k) => giaThuoc[k]);
  const fb = path.join(WEB, "backend/src/thuoc-ban.json");
  fs.writeFileSync(fb, JSON.stringify({ _nguon: "assets/data/thuoc.json shops (tools/chuan-hoa/gia-mon.mjs --sinh)", _ngay: NGAY, ban }));
  console.log(`[gia-mon] --sinh: ghi backend/src/thuoc-ban.json (${ban.length} loại thuốc có bán)`);
  // lượng hồi của thuốc (hp/mp/st = [mỗi lần, số lần]) — máy chủ cộng máu khi uống
  const heal = {};
  for (const [k, x] of Object.entries(TH.items || {})) {
    const o = {};
    for (const f of ["hp", "mp", "st"]) if (Array.isArray(x[f]) && x[f][0]) o[f] = [Number(x[f][0]) || 0, Number(x[f][1]) || 1];
    if (Object.keys(o).length) heal[k] = o;
  }
  const fh = path.join(WEB, "backend/src/thuoc-heal.json");
  fs.writeFileSync(fh, JSON.stringify({ _nguon: "assets/data/thuoc.json hp/mp/st (tools/chuan-hoa/gia-mon.mjs --sinh)", _ngay: NGAY, heal }));
  console.log(`[gia-mon] --sinh: ghi backend/src/thuoc-heal.json (${Object.keys(heal).length} loại)`);

  if (process.argv.includes("--sua-goc")) {
    const fg = path.join(WEB, "assets/data/do-goc.json");
    const g = docJson("assets/data/do-goc.json");
    let sua = 0;
    for (const [k, x] of Object.entries(g.items)) {
      const pc = gia[k];
      if (pc && !(Number(x.price) > 0)) { x.price = Math.round(pc / 2); sua++; }
    }
    if (sua) {
      if (!fs.existsSync(fg + ".bak_chuanhoa")) fs.copyFileSync(fg, fg + ".bak_chuanhoa");
      fs.writeFileSync(fg, JSON.stringify(g));
    }
    console.log(`[gia-mon] --sua-goc: vá ${sua} món có giá 0 trong do-goc.json (giá = PC/2)`);
  }
}
