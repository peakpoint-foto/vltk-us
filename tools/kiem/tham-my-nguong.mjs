#!/usr/bin/env node
import fs from "node:fs";

const args = process.argv.slice(2).reduce((a, v, i, arr) => {
  if (v.startsWith("--")) a[v.slice(2)] = arr[i + 1] && !arr[i + 1].startsWith("--") ? arr[i + 1] : true;
  return a;
}, {});

if (!args.file) { console.log("Dùng: node tools/kiem/tham-my-nguong.mjs --file metrics.json [--allow allow.json]"); process.exit(2); }
const data = JSON.parse(fs.readFileSync(args.file, "utf8"));
const rows = Array.isArray(data) ? data : data.results || [];
if (!rows.length) { console.log(`STOP: ${args.file} không có results`); process.exit(2); }

const allow = args.allow && fs.existsSync(args.allow) ? JSON.parse(fs.readFileSync(args.allow, "utf8")) : { overlap: [], clip: [], minFont: [] };
const pairKey = (p) => `${p.a} | ${p.b}`;
const bad = [];
const checked = { overlap: 0, clip: 0, font: 0, asset: 0, canvas: 0 };

for (const r of rows) {
  const id = r.id || "?";
  if (!r.id || !r.viewport) bad.push(`${id}: thiếu id/viewport (fail-closed)`);
  for (const k of ["minFont", "asset404Count", "badImgs", "overflow", "canvas", "goldFull"]) {
    if (r[k] === undefined) bad.push(`${id}: thiếu trường ${k} (fail-closed)`);
  }
  for (const k of ["minFont", "asset404Count", "badImgs"]) {
    if (r[k] !== undefined && !Number.isFinite(r[k])) bad.push(`${id}: ${k} không phải số hữu hạn`);
  }
  if (r.clip === undefined) bad.push(`${id}: thiếu trường clip (fail-closed)`);
  if (!r.mobile && !r.chatLast) bad.push(`${id}: thiếu đoạn chat cuối (fail-closed)`);
  if (r.chatLast && r.chatLast.ok !== true) bad.push(`${id}: tin cuối chạm đáy khung chat hoặc hàng tab (${r.chatLast.lastBottom}/${r.chatLast.listBottom}, tab ${r.chatLast.tabTop})`);

  const cp = Array.isArray(r.contrastPanel) ? r.contrastPanel : null;
  if (!cp || (!cp.length && !r.mobile)) bad.push(`${id}: thiếu đo tương phản panel (fail-closed)`);
  if (!r.mobile && (!cp || cp.length < 2)) bad.push(`${id}: cần ≥2 selector tương phản (đang ${cp ? cp.length : 0})`);
  for (const c of cp || []) if (c.ratio < (allow.contrastMin || 4.5)) bad.push(`${id}: tương phản ${c.sel} = ${c.ratio} < ${allow.contrastMin || 4.5}`);

  if (!r.goldTop || !Number.isFinite(r.goldTop.goldPct)) bad.push(`${id}: thiếu goldTop (fail-closed)`);
  else if (r.goldTop.goldPct > (allow.goldMaxTop || 24)) bad.push(`${id}: vàng dải trên ${r.goldTop.goldPct}% > ${allow.goldMaxTop || 24}%`);
  if (r.goldFull && r.goldFull.goldPct > (allow.goldMaxFull || 16)) bad.push(`${id}: vàng toàn màn ${r.goldFull.goldPct}% > ${allow.goldMaxFull || 16}%`);
  const overlaps = (r.overlap || []).filter((p) => !allow.overlap.includes(pairKey(p)) && !allow.overlap.includes(p.a) && !allow.overlap.includes(p.b));
  checked.overlap++;
  if (overlaps.length) bad.push(`${id}: ${overlaps.length} widget chồng lấn: ${overlaps.map(pairKey).slice(0, 3).join("; ")}`);

  const clip = Array.isArray(r.clip) ? r.clip : r.clipCount || 0;
  const clipN = Array.isArray(clip) ? clip.filter((c) => !allow.clip.includes(c.n)).length : clip;
  checked.clip++;
  if (clipN) bad.push(`${id}: ${clipN} phần tử cắt chữ`);

  if (typeof r.minFont === "number" && r.minFont < (allow.minFontFloor || 12)) {
    checked.font++;
    bad.push(`${id}: cỡ chữ nhỏ nhất ${r.minFont} < ${allow.minFontFloor || 12}`);
  }

  if (r.asset404Count) { checked.asset++; bad.push(`${id}: ${r.asset404Count} asset 404`); }
  if (r.badImgs) bad.push(`${id}: ${r.badImgs} ảnh không giải mã`);
  if ((r.overflow || []).length) bad.push(`${id}: ${r.overflow.length} phần tử ra ngoài màn`);

  for (const c of r.canvas || []) {
    if (c.id !== "cv" || !c.cssw || !r.dpr) continue;
    if (!Number.isFinite(c.w) || !Number.isFinite(c.cssw) || !Number.isFinite(r.dpr)) {
      bad.push(`${id}: canvas ${c.id || "?"} có giá trị không hữu hạn`);
      continue;
    }
    const want = Math.round(c.cssw * Math.min(2, r.dpr));
    checked.canvas++;
    if (Math.abs(c.w - want) > 1) bad.push(`${id}: canvas ${c.id || "?"} backing ${c.w} != ${want} (css ${c.cssw} × DPR ${Math.min(2, r.dpr)})`);
  }
}

console.log(`kiểm ${rows.length} cấu hình: overlap ${checked.overlap}, clip ${checked.clip}, font ${checked.font}, asset ${checked.asset}, canvas ${checked.canvas}`);
for (const b of bad) console.log("  FAIL " + b);
if (bad.length) { console.log(`KẾT LUẬN: ${bad.length} vi phạm`); process.exit(1); }
console.log("KẾT LUẬN: đạt ngưỡng");
