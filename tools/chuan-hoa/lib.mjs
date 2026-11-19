// Thư viện chung cho công cụ chuẩn hoá (tools/chuan-hoa/*.mjs). Chỉ dùng node có sẵn, không cài gói.
// Máy chủ PC (server clone/server1) là nguồn chuẩn, CHỈ ĐỌC. Đầu ra: docs/CHUAN-HOA/*, dữ liệu sinh (khi --sinh).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Lua } from "./lua.mjs";

const DIR = path.dirname(fileURLToPath(import.meta.url));
export const WEB = path.resolve(DIR, "..", "..");
export const GOC = path.resolve(WEB, "..");
export const PC = path.join(GOC, "server clone", "server1");
export const BAO_CAO = path.join(WEB, "docs", "CHUAN-HOA");
export const NGAY = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Bangkok" }); // ngày giờ Việt Nam
export const CO = { kiem: process.argv.includes("--kiem") || !process.argv.includes("--sinh"), sinh: process.argv.includes("--sinh"), im: process.argv.includes("--im") };

// đường dẫn kiểu máy chủ "\settings\x.txt" -> tệp thật (không phân biệt hoa thường như Windows)
const _ds = new Map();
export function pcPath(p) {
  const parts = String(p).replace(/\\/g, "/").replace(/^\/+/, "").split("/").filter(Boolean);
  let cur = PC;
  for (const part of parts) {
    let ls = _ds.get(cur);
    if (!ls) { try { ls = fs.readdirSync(cur); } catch { return null; } _ds.set(cur, ls); }
    const hit = ls.find((x) => x === part) || ls.find((x) => x.toLowerCase() === part.toLowerCase());
    if (!hit) return null;
    cur = path.join(cur, hit);
  }
  return cur;
}
const gbk = new TextDecoder("gbk");
export function docPc(p, enc = "latin1") {
  const f = p ? pcPath(p) : null; if (!f || !fs.statSync(f).isFile()) return null;
  const b = fs.readFileSync(f);
  return enc === "gbk" ? gbk.decode(b) : b.toString(enc);
}
// bảng tab của máy chủ: [{cột: giá trị}], giữ thứ tự dòng (dòng 0 = tiêu đề)
export function bangPc(p, enc = "latin1") {
  const s = docPc(p, enc); if (s == null) return null;
  const lines = s.replace(/^﻿/, "").split(/\r?\n/);
  const h = lines[0].split("\t");
  const rows = [];
  for (let i = 1; i < lines.length; i++) { if (lines[i] === "") continue; const c = lines[i].split("\t"); const o = { _i: i }; h.forEach((k, j) => (o[k] = c[j] ?? "")); o._c = c; rows.push(o); }
  return { h, rows };
}
// ini của máy chủ: {mục: {khoá: giá trị}}
export function iniPc(p, enc = "latin1") {
  const s = docPc(p, enc); if (s == null) return null;
  const o = {}; let cur = o[""] = {};
  for (const raw of s.replace(/^﻿/, "").split(/\r?\n/)) {
    const l = raw.trim(); if (!l || l.startsWith(";") || l.startsWith("//")) continue;
    const m = /^\[(.*)\]$/.exec(l); if (m) { cur = o[m[1]] = o[m[1]] || {}; continue; }
    const k = l.indexOf("="); if (k > 0) cur[l.slice(0, k).trim()] = l.slice(k + 1).trim();
  }
  return o;
}
export function docJson(rel) { const f = path.join(WEB, rel); return JSON.parse(fs.readFileSync(f, "utf8").replace(/^﻿/, "")); }
export function docFull() {
  const meta = docJson("assets/web/map/full/index.json");
  if (!meta.jmo) meta.jmo = {};
  for (const k of meta.jmoFiles || []) if (!meta.jmo[k]) meta.jmo[k] = docJson(`assets/web/map/full/jmo/${k}.json`);
  return meta;
}
export function coTep(rel) { return fs.existsSync(path.join(WEB, rel)); }
export function docWeb(rel) { return fs.readFileSync(path.join(WEB, rel), "utf8"); }
// ghi dữ liệu sinh: kèm _nguon / _ngay; chỉ khi --sinh
export function ghiJson(rel, obj, nguon) {
  const f = path.join(WEB, rel);
  const out = { _nguon: nguon, _ngay: NGAY, _cong_cu: "tools/chuan-hoa", ...obj };
  fs.writeFileSync(f, JSON.stringify(out));
  return f;
}
export function ghiBaoCao(ten, noiDung) { fs.mkdirSync(BAO_CAO, { recursive: true }); const f = path.join(BAO_CAO, ten); fs.writeFileSync(f, noiDung); return f; }
// Lua của máy chủ: Include() đọc từ PC, mã hoá GBK (chỉ chú thích tiếng Trung)
export function luaMoi(o = {}) { return new Lua({ ...o, doc: (p) => { const s = docPc(p, "latin1"); if (s == null) throw new Error("thiếu " + p); return s; } }); }
export const pct = (a, b) => (b ? ((100 * a) / b).toFixed(1) + "%" : "—");
export const bangMd = (h, rows) => [`| ${h.join(" | ")} |`, `|${h.map(() => "---").join("|")}|`, ...rows.map((r) => `| ${r.map((x) => String(x ?? "").replace(/\|/g, "\\|")).join(" | ")} |`)].join("\n");
export function tomTat(mang, o) { if (!CO.im) console.log(`[${mang}] ` + Object.entries(o).map(([k, v]) => `${k}=${v}`).join("  ")); return o; }
// TCVN3 (ABC) -> Unicode: tên NPC/quái trong npcs.txt của máy chủ
const TCVN3 = { 0xa1: "Ă", 0xa2: "Â", 0xa3: "Ê", 0xa4: "Ô", 0xa5: "Ơ", 0xa6: "Ư", 0xa7: "Đ", 0xa8: "ă", 0xa9: "â", 0xaa: "ê", 0xab: "ô", 0xac: "ơ", 0xad: "ư", 0xae: "đ",
  0xb5: "à", 0xb6: "ả", 0xb7: "ã", 0xb8: "á", 0xb9: "ạ", 0xbb: "ằ", 0xbc: "ẳ", 0xbd: "ẵ", 0xbe: "ắ", 0xc6: "ặ", 0xc7: "ầ", 0xc8: "ẩ", 0xc9: "ẫ", 0xca: "ấ", 0xcb: "ậ",
  0xcc: "è", 0xce: "ẻ", 0xcf: "ẽ", 0xd0: "é", 0xd1: "ẹ", 0xd2: "ề", 0xd3: "ể", 0xd4: "ễ", 0xd5: "ế", 0xd6: "ệ", 0xd7: "ì", 0xd8: "ỉ", 0xdc: "ĩ", 0xdd: "í", 0xde: "ị",
  0xdf: "ò", 0xe1: "ỏ", 0xe2: "õ", 0xe3: "ó", 0xe4: "ọ", 0xe5: "ồ", 0xe6: "ổ", 0xe7: "ỗ", 0xe8: "ố", 0xe9: "ộ", 0xea: "ờ", 0xeb: "ở", 0xec: "ỡ", 0xed: "ớ", 0xee: "ợ",
  0xef: "ù", 0xf1: "ủ", 0xf2: "ũ", 0xf3: "ú", 0xf4: "ụ", 0xf5: "ừ", 0xf6: "ử", 0xf7: "ữ", 0xf8: "ứ", 0xf9: "ự", 0xfa: "ỳ", 0xfb: "ỷ", 0xfc: "ỹ", 0xfd: "ý", 0xfe: "ỵ" };
export const tcvn = (s) => String(s || "").replace(/[¡-þ]/g, (c) => TCVN3[c.charCodeAt(0)] || c).trim();
export const chuan = (s) => String(s || "").normalize("NFC").toLowerCase().replace(/\s+/g, " ").trim();
// chỉ số quái của máy chủ: chạy LevelScript của npcs.txt (trống = npclevelscript.lua) như engine
const _lua = new Map();
export function luaScript(ls) {
  const key = (ls || "\\script\\npclevelscript\\npclevelscript.lua").toLowerCase();
  if (!_lua.has(key)) { const L = luaMoi(); L.include(key); _lua.set(key, L); }
  return _lua.get(key);
}
export const KEY_COT = { Exp: "ExpParam", Life: "LifeParam", AttackRating: "ARParam", Defense: "DefenseParam", MinDamage: "MinDamageParam", MaxDamage: "MaxDamageParam" };
export function npcKey(row, series, level, style) {
  const c = KEY_COT[style], L = luaScript(row.LevelScript);
  const n = (v) => (v === "" || v == null ? 0 : Number(v));
  return L.call("GetNpcKeyData", [series, level, style, n(row[c + "1"]), n(row[c + "2"]), n(row[c + "3"])]);
}
export function npcData(row, series, level, style) {
  const L = luaScript(row.LevelScript);
  return L.call("GetNpcLevelData", [series, level, style, row[style] ?? ""]);
}
