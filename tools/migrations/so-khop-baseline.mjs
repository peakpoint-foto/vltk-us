// So khớp lược đồ prod (từ `wrangler d1 export`, CHỈ ĐỌC) với baseline trong repo.
// Dùng: node tools/migrations/so-khop-baseline.mjs /tmp/prod-schema.sql
// In ra: bảng/cột baseline thiếu ở prod, bảng/cột prod thừa, khác kiểu. Không kết nối D1.
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const tep = process.argv[2];
if (!tep) { console.error("Dùng: node tools/migrations/so-khop-baseline.mjs <prod-schema.sql>"); process.exit(2); }
const nap = (sql) => {
  const db = new DatabaseSync(":memory:");
  db.exec(sql);
  const ds = db.prepare("SELECT name, sql FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all();
  const bang = new Map();
  for (const r of ds) {
    const cot = db.prepare(`PRAGMA table_info(${JSON.stringify(r.name)})`).all()
      .map((c) => ({ ten: c.name, kieu: String(c.type || "").toUpperCase(), notnull: c.notnull, mac: c.dflt_value }));
    bang.set(r.name, cot);
  }
  db.close();
  return bang;
};
const BO_QUA = new Set(["d1_migrations", "_cf_KV"]);
const loc = (m) => new Map([...m].filter(([ten]) => !BO_QUA.has(ten) && !ten.startsWith("sqlite_")));
const baseline = loc(nap(readFileSync(fileURLToPath(new URL("../../backend/migrations/0001_baseline.sql", import.meta.url)), "utf8")));
const prod = loc(nap(readFileSync(tep, "utf8")));
let lech = 0;
const inRa = (dòng) => { console.log(dòng); lech++; };
for (const [ten, cot] of baseline) {
  if (!prod.has(ten)) { inRa(`THIẾU BẢNG ở prod: ${ten}`); continue; }
  const p = new Map(prod.get(ten).map((c) => [c.ten, c]));
  for (const c of cot) {
    const q = p.get(c.ten);
    if (!q) { inRa(`THIẾU CỘT: ${ten}.${c.ten} (${c.kieu})`); continue; }
    if (q.kieu && c.kieu && q.kieu !== c.kieu) inRa(`KHÁC KIỂU: ${ten}.${c.ten} baseline=${c.kieu} prod=${q.kieu}`);
  }
}
for (const ten of prod.keys()) if (!baseline.has(ten)) inRa(`BẢNG PROD THỪA (chưa có trong baseline): ${ten}`);
console.log(lech ? `\nLỆCH: ${lech} mục — ghi vào review-scratch/doi-soat-prod-20261118.md` : "\nKHỚP: baseline phủ đủ bảng/cột prod (bỏ qua d1_migrations/_cf_KV/sqlite_*)");
process.exit(lech ? 1 : 0);
