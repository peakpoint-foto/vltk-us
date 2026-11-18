// R6 — hợp nhất lược đồ D1 từ 4 nguồn thành MỘT baseline idempotent.
// Chạy: node tools/migrations/tao-baseline.mjs
// Nguồn: backend/schema.sql + DDL lúc chạy (schema.js, các *-schema.js) + portal/migrations + backend/staging-migrations.
import { DatabaseSync } from "node:sqlite";
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const db = new DatabaseSync(":memory:");
const chay = (sql, nguon) => {
  try { db.exec(sql); } catch (e) {
    if (/already exists|duplicate column/i.test(String(e.message))) return;
    throw new Error(`[${nguon}] ${e.message}\n${sql.slice(0, 200)}`);
  }
};

chay(readFileSync(join(ROOT, "backend/schema.sql"), "utf8"), "backend/schema.sql");
const boQua = [];

// DDL lúc chạy: trích CREATE ... trong hằng chuỗi của các module schema (đúng chuỗi chạy thật).
const ddlTuMa = (tep) => {
  const s = readFileSync(join(ROOT, tep), "utf8");
  return [...s.matchAll(/(["'`])(CREATE (?:TABLE|INDEX|TRIGGER|UNIQUE INDEX)[\s\S]*?)\1/g)].map((m) => m[2]);
};
for (const tep of [
  "backend/src/schema.js", "backend/src/cho-schema.js", "backend/src/trade-schema.js",
  "backend/src/chest-schema.js", "backend/src/datau-schema.js", "backend/src/pve-schema.js",
  "backend/src/activity-schema.js", "backend/src/room-rewards.js", "backend/src/da-tau-schema.js",
  "backend/src/ph-settlement.js", "backend/src/api/taytuy.js",
]) {
  const p = join(ROOT, tep);
  if (!existsSync(p)) continue;
  const thay = {
    ROOM_REWARD_KIND_SQL: "CASE WHEN json_valid(payload) THEN json_extract(payload,'$.kind') END",
    ROOM_REWARD_DAY_SQL: "CASE WHEN json_valid(payload) THEN json_extract(payload,'$.ngay') END",
    ROOM_REWARD_ACCOUNT_SQL: "CASE WHEN json_valid(payload) THEN json_extract(payload,'$.account') END",
  };
  for (const sql of ddlTuMa(tep)) {
    const dien = sql.replace(/\\n/g, "\n").replace(/\$\{([A-Z_]+)\}/g, (m, ten) => thay[ten] ?? m);
    if (/\$\{/.test(dien)) { boQua.push(`${tep}: ${dien.slice(0, 60).replace(/\s+/g, " ")}`); continue; }
    chay(dien, tep);
  }
}

for (const thuMuc of ["portal/migrations", "backend/staging-migrations"]) {
  const d = join(ROOT, thuMuc);
  if (!existsSync(d)) continue;
  for (const f of readdirSync(d).filter((x) => x.endsWith(".sql")).sort())
    chay(readFileSync(join(d, f), "utf8"), `${thuMuc}/${f}`);
}

const rows = db.prepare("SELECT type, name, sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%'").all();
const thuTu = { table: 0, index: 1, trigger: 2 };
rows.sort((a, b) => (thuTu[a.type] ?? 3) - (thuTu[b.type] ?? 3) || a.name.localeCompare(b.name));
const dong = [
  "-- R6 baseline — sinh tự động bởi tools/migrations/tao-baseline.mjs. KHÔNG sửa tay.",
  "-- Nguồn: backend/schema.sql + DDL runtime (schema.js, cho/trade/chest/datau/pve/activity/room-rewards) + portal/migrations + backend/staging-migrations.",
  "",
];
const idem = (sql) => sql
  .replace(/^CREATE\s+TABLE\s+(?!IF\s+NOT\s+EXISTS)/i, "CREATE TABLE IF NOT EXISTS ")
  .replace(/^CREATE\s+INDEX\s+(?!IF\s+NOT\s+EXISTS)/i, "CREATE INDEX IF NOT EXISTS ")
  .replace(/^CREATE\s+UNIQUE\s+INDEX\s+(?!IF\s+NOT\s+EXISTS)/i, "CREATE UNIQUE INDEX IF NOT EXISTS ")
  .replace(/^CREATE\s+TRIGGER\s+(?!IF\s+NOT\s+EXISTS)/i, "CREATE TRIGGER IF NOT EXISTS ");
for (const r of rows) dong.push(idem(r.sql.trim()).replace(/;?$/, ";"), "");
mkdirSync(join(ROOT, "backend/migrations"), { recursive: true });
writeFileSync(join(ROOT, "backend/migrations/0001_baseline.sql"), dong.join("\n"));
if (boQua.length) console.log(`BỎ QUA ${boQua.length} DDL có biến động:\n  ` + boQua.join("\n  "));
console.log(`baseline: ${rows.filter((r) => r.type === "table").length} bảng, ${rows.filter((r) => r.type === "index").length} index, ${rows.filter((r) => r.type === "trigger").length} trigger`);
