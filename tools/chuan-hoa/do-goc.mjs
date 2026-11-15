// Sinh lại yêu cầu + thuộc tính cơ bản của trang bị trong assets/data/do-goc.json theo máy chủ PC
// (settings/item/004/<loại>.txt: cột giá, rồi các bộ ba [mã thuộc tính, giá trị nhỏ, giá trị lớn]).
//
//   node tools/chuan-hoa/do-goc.mjs            chỉ đo (in số món lệch từng trường)
//   node tools/chuan-hoa/do-goc.mjs --sinh     ghi lại do-goc.json (bản cũ: .bak_chuanhoa)
//
// Chỉ sửa: base (thuộc tính cơ bản), req (requirelevel/str/dex/sex), dmg, arPct, lv, str, dex.
// KHÔNG đụng: tên, intro, price (đang theo quy ước PC/2), thứ tự món.
import fs from "node:fs";
import path from "node:path";
import { docJson, CO, WEB } from "./lib.mjs";

const SRC = path.join(WEB, "..", "server clone", "server1", "settings", "item", "004");
const ATTR = docJson("assets/data/attr.json").attrs || [];
const TEN = new Map(ATTR.map((a) => [String(a.id), a.key]));
const G = docJson("assets/data/do-goc.json");
const items = G.items || {};

// Mã thuộc tính "một giá trị" (yêu cầu); các mã khác trong tệp món là [id, nhỏ, lớn].
const MOT_GIA_TRI = new Set([32, 33, 34, 35, 36, 38]);   // requirestr/dex/eng/horse/level/sex — 1 giá trị
const REQ = new Set(["requirelevel", "requirestr", "requiredex", "requireeng", "requiresex", "requirehorse"]);

// đọc 1 tệp loại món -> { "<loại>:<số dòng>": { base, req, dmg, arPct, lv, str, dex } }
function docTep(ten) {
  const f = path.join(SRC, ten + ".txt");
  if (!fs.existsSync(f)) return {};
  const dong = fs.readFileSync(f, "utf8").replace(/^\uFEFF/, "").split(/\r?\n/).slice(1);
  const ra = {};
  let i = 0;
  for (const d of dong) {
    if (!d.trim()) continue;
    i++;
    const c = d.split("\t").map((x) => x.trim());
    const base = [], req = [];
    let dmg = null, arPct = 0;
    // quét tuần tự từ cột 13: id thuộc tính rồi 1 hoặc 2 giá trị (bảng "một giá trị" ở trên)
    for (let k = 13; k < c.length;) {
      const id = Number(c[k]);
      if (!id) { k++; continue; }
      const so = MOT_GIA_TRI.has(id) ? 1 : 2;
      const key = TEN.get(String(id));
      const v1 = Number(String(c[k + 1] ?? "").replace("%", "")) || 0;
      const v2 = Number(String(c[k + 2] ?? "").replace("%", "")) || 0;
      k += 1 + so;
      if (!key) continue;
      if (key === "weapondamagemin_v") { dmg = [v1, dmg ? dmg[1] : v2]; continue; }
      if (key === "weapondamagemax_v") { dmg = [dmg ? dmg[0] : 0, v1]; continue; }
      if (key === "attackratingenhance_p") { arPct = v1; continue; }
      if (REQ.has(key)) { req.push([key, v1]); continue; }
      base.push([key, v1]);
    }
    const lay = (k) => { const x = req.find((r) => r[0] === k); return x ? x[1] : 0; };
    const o = { base, req, dmg, arPct, lv: lay("requirelevel"), str: lay("requirestr"), dex: lay("requiredex") };
    ra[`${ten}:${i}`] = o;
  }
  return ra;
}

const loai = [...new Set(Object.keys(items).map((k) => k.split(":")[0]))];
const PC = {};
for (const t of loai) Object.assign(PC, docTep(t));

const dem = { req: 0, dmg: 0, arPct: 0, khongCo: 0 };
const mau = [];
// So theo GIÁ TRỊ (thiếu khoá = 0) chứ không so hình dạng mảng: do-goc luôn ghi requiredex 0 còn tệp PC
// bỏ trống khi không yêu cầu — đó không phải lệch. Chỉ sửa giá trị thật sự khác.
const KHOA = ["requirelevel", "requirestr", "requiredex", "requiresex"];
const gia = (arr, k) => { const x = (arr || []).find((r) => r[0] === k); return x ? Number(x[1]) || 0 : 0; };
const khacReq = (a, b) => KHOA.filter((k) => gia(a, k) !== gia(b, k));
for (const [k, x] of Object.entries(items)) {
  const p = PC[k];
  if (!p) { dem.khongCo++; continue; }
  const lech = [];
  if (khacReq(p.req, x.req).length) { dem.req++; lech.push("req"); }
  if (JSON.stringify(p.dmg) !== JSON.stringify(x.dmg || null)) { dem.dmg++; lech.push("dmg"); }
  if (Number(p.arPct) !== Number(x.arPct || 0)) { dem.arPct++; lech.push("arPct"); }
  if (lech.length && mau.length < 6) mau.push(`${k} (${lech.join(",")})`);
}
console.log("[do-goc] món lệch:", JSON.stringify(dem));
if (mau.length) console.log("  ví dụ:", mau.join("; "));

if (CO.sinh) {
  let sua = 0;
  for (const [k, x] of Object.entries(items)) {
    const p = PC[k];
    if (!p) continue;
    const truoc = JSON.stringify(x);
    // cập nhật từng khoá yêu cầu có trong bản cũ; thêm khoá mới chỉ khi PC yêu cầu > 0
    const reqCu = Array.isArray(x.req) ? x.req : (x.req = []);
    for (const khoa of KHOA) {
      const v = gia(p.req, khoa);
      const co = reqCu.find((r) => r[0] === khoa);
      if (co) co[1] = v;
      else if (v > 0) reqCu.push([khoa, v]);
    }
    if (p.dmg) x.dmg = p.dmg; else delete x.dmg;
    // không thêm arPct: 0 vào 621 món vốn không có trường này (chỉ ghi khi PC khác 0 hoặc món đã có)
    if (p.arPct !== 0 || "arPct" in x) x.arPct = p.arPct;
    if (JSON.stringify(x) !== truoc) sua++;
  }
  const f = path.join(WEB, "assets/data/do-goc.json");
  if (!fs.existsSync(f + ".bak_chuanhoa")) fs.copyFileSync(f, f + ".bak_chuanhoa");
  fs.writeFileSync(f, JSON.stringify(G));
  console.log(`[do-goc] --sinh: sửa ${sua} món; bản cũ: do-goc.json.bak_chuanhoa`);
}
