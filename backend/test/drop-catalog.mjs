import assert from "node:assert/strict";
import fs from "node:fs";
import { docJson, bangPc, tcvn, WEB } from "../../tools/chuan-hoa/lib.mjs";
import path from "node:path";

// Kho media lớn nằm ngoài git (deploy gộp payload). Chỉ kiểm icon khi máy có đủ kho media.
const ICON_ROOT = path.join(WEB, "assets/web/icon");
let soIcon = 0;
try { soIcon = fs.readdirSync(ICON_ROOT, { recursive: true }).filter((f) => /.(png|webp|jpg)$/i.test(String(f))).length; } catch {}
const coMedia = soIcon >= 500;

const keys = new Set(docJson("assets/web/item/items.json").items.map((x) => x.k));
for (const f of ["thuoc", "vat-pham", "ky-tran-cac", "do-vang"]) {
  const d = docJson(`assets/data/${f}.json`);
  for (const k of [...Object.keys(d.items || {}), ...Object.keys(d.vat || {})]) keys.add(k);
}
for (const table of Object.values(docJson("backend/src/drops-source.json").tables)) {
  for (const r of table.rows) {
    if (!r || r[3] <= 0) continue;
    const k = r[0] === 6 && r[1] === 1 ? `ms:${r[2]}` : r[0] === 4 ? `qk:${r[1]}` : null;
    if (k) assert.ok(keys.has(k), `món rơi thiếu định nghĩa client: ${k}`);
  }
}
let count = 0;
for (const [key, item] of Object.entries(docJson("assets/data/ky-tran-cac.json").items)) {
  if (!item.source) continue;
  const id = Number(key.split(":")[1]);
  const quest = key.startsWith("qk:");
  const row = bangPc(item.source).rows.find((r) => quest ? +r._c[1] === 4 && +r._c[2] === id : +r._c[1] === 6 && +r._c[2] === 1 && +r._c[3] === id);
  assert.ok(row, key);
  assert.equal(item.n, tcvn(row._c[0].trim()));
  assert.deepEqual(item.c, [+row._c[quest ? 5 : 6] || 1, +row._c[quest ? 6 : 7] || 1]);
  if (coMedia) assert.ok(fs.existsSync(path.join(WEB, "assets/web/icon", item.ic)), `${key}: thiếu icon`);
  count++;
}
assert.ok(count >= 57);
console.log(`drop-catalog: ${count} món khớp nguồn; ${coMedia ? "kiểm icon đầy đủ" : "bỏ kiểm icon (kho media ngoài git chưa có: " + soIcon + " file)"}`);
