// Bổ sung mã món có trọng số dương trong drops-source nhưng thiếu catalog client.
// Lấy tên + giới thiệu + icon .spr từ settings/item của client, giải .spr khung đầu thành PNG
// (dùng src/jx/spr.js — cùng thuật toán với client), rồi thêm mục vào assets/data/ky-tran-cac.json.
//
//   node tools/chuan-hoa/mon-thieu.mjs            chỉ đo
//   node tools/chuan-hoa/mon-thieu.mjs --sinh     giải icon + ghi ky-tran-cac.json
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { docJson, bangPc, tcvn, CO, WEB, NGAY } from "./lib.mjs";
import { openSpr } from "../../src/jx/spr.js";

const ICON = path.join(WEB, "assets/web/icon");
const drops = docJson("backend/src/drops-source.json");
const known = new Set(drops.itemKeys);
const CAN = new Set();
for (const table of Object.values(drops.tables)) for (const row of table.rows) {
  if (!row || row[3] <= 0) continue;
  const [g, d, p] = row;
  const key = g === 6 && d === 1 ? `ms:${p}` : g === 4 ? `qk:${d}` : null;
  if (key && !known.has(key)) CAN.add(`${g}|${d}|${g === 4 ? "" : p}`);
}

const tim = new Map();
for (const f of ["settings/item/magicscript.txt", "settings/item/questkey.txt"]) {
  const table = bangPc(f);
  if (!table) throw new Error("Thiếu bảng nguồn " + f);
  for (const r of table.rows) {
    const c = r._c.map((x) => x.trim());
    const k = c[1] === "4" ? `4|${c[2]}|` : `${c[1]}|${c[2]}|${c[3]}`;
    if (!CAN.has(k) || tim.has(k)) continue;
    const spr = c.find((x) => /\\spr\\/i.test(x)) || "";
    tim.set(k, { ten: tcvn(c[0]), intro: tcvn(c[8] || ""), c: [Number(c[6]) || 1, Number(c[7]) || 1], script: c[13] || null, nguon: f, spr, png: spr.replace(/^\\spr\\/i, "").replace(/\\/g, "/").replace(/\.spr$/i, ".png") });
  }
}

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) { c = (crc ^ buf[n]) & 0xff; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crc = (crc >>> 8) ^ c; }
  return (crc ^ 0xffffffff) >>> 0;
}
// PNG RGBA 8-bit tối giản (không cần thư viện ngoài)
function png(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; Buffer.from(rgba.buffer, rgba.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1); }
  const khoi = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), khoi("IHDR", ihdr), khoi("IDAT", zlib.deflateSync(raw)), khoi("IEND", Buffer.alloc(0))]);
}

const KTC = docJson("assets/data/ky-tran-cac.json");
const thieu = [], canGiai = [], coIcon = [];
for (const [k, v] of tim) {
  const khoa = k.startsWith("6|") ? "ms:" + k.split("|")[2] : "qk:" + k.split("|")[1];
  if (!KTC.items[khoa]) thieu.push(khoa);
  const pngCo = v.png && fs.existsSync(path.join(ICON, v.png));
  if (pngCo) coIcon.push(khoa);
  else if (v.spr) canGiai.push([khoa, v.spr, v.png]);
}
console.log(`[mon-thieu] tìm thấy ${tim.size} mã; thiếu định nghĩa: ${thieu.join(", ") || "không"}`);
console.log(`[mon-thieu] icon đã có: ${coIcon.join(", ") || "không"}; cần giải .spr: ${canGiai.length}`);

if (CO.sinh) {
  let giai = 0;
  for (const [khoa, spr, pngPath] of canGiai) {
    const f = path.join(WEB, "..", "server clone", "server1", spr.replace(/^\\/, "").replace(/\\/g, path.sep));
    if (!fs.existsSync(f)) { console.log(`  thiếu tệp spr: ${spr}`); continue; }
    try {
      const b = fs.readFileSync(f);
      const o = openSpr(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
      const fr = o.frame(0);
      const dich = path.join(ICON, pngPath);
      fs.mkdirSync(path.dirname(dich), { recursive: true });
      fs.writeFileSync(dich, png(fr.w, fr.h, fr.rgba));
      giai++;
    } catch (e) { console.log(`  lỗi giải ${spr}: ${e.message}`); }
  }
  console.log(`[mon-thieu] đã giải ${giai} icon`);

  let them = 0, va = 0;
  const MAC_DINH = "item/questkey/taskobj076.png";   // icon có sẵn, dùng tạm khi client chưa có .spr của món
  for (const [k, v] of tim) {
    const khoa = k.startsWith("6|") ? "ms:" + k.split("|")[2] : "qk:" + k.split("|")[1];
    const coPng = v.png && fs.existsSync(path.join(ICON, v.png));
    const moi = { n: v.ten, intro: v.intro, ic: coPng ? v.png : MAC_DINH, c: v.c, ktc: 1, dung: null, o: Number(k.split("|")[2]) || 0, source: v.nguon, sourceScript: v.script };
    if (!coPng) { moi.icGoc = v.png; moi.spr = v.spr; }     // để lần sau có dữ liệu client là giải được
    if (KTC.items[khoa]) {
      // món do lần chạy trước thêm nhưng icon chưa có: vá lại icon
      if (!coPng && KTC.items[khoa].ic !== MAC_DINH) { KTC.items[khoa].ic = MAC_DINH; KTC.items[khoa].icGoc = v.png; va++; }
      continue;
    }
    KTC.items[khoa] = moi; them++;
  }
  if (them || va) {
    const f = path.join(WEB, "assets/data/ky-tran-cac.json");
    if (!fs.existsSync(f + ".bak_chuanhoa")) fs.copyFileSync(f, f + ".bak_chuanhoa");
    KTC._monThieu = { ngay: NGAY, so: them, va, nguon: "settings/item/*.txt (magicscript, questkey) + src/jx/spr.js; icon tạm khi client chưa có .spr" };
    fs.writeFileSync(f, JSON.stringify(KTC));
  }
  console.log(`[mon-thieu] --sinh: thêm ${them} món, vá icon ${va} món vào ky-tran-cac.json`);
}
