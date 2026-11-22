// F22 (AUDIT-2026-11-22): các wrangler*.toml bind cùng database_name phải dùng cùng migrations_dir,
// nếu không `d1 migrations apply` sẽ replay sai chuỗi migration lên DB.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const dir = fileURLToPath(new URL("../", import.meta.url));
const configs = readdirSync(dir).filter((f) => /^wrangler.*\.toml$/.test(f));
assert.ok(configs.length >= 2, "phải tìm thấy các wrangler*.toml");

const parseD1 = (text) => {
  const out = [];
  let cur = null;
  for (const raw of text.replace(/^﻿/, "").split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, "").trim();
    if (/^\[\[.*d1_databases\]\]$/.test(line)) { cur = {}; out.push(cur); continue; }
    if (line.startsWith("[")) { cur = null; continue; }
    const m = cur && line.match(/^(\w+)\s*=\s*"([^"]*)"/);
    if (m) cur[m[1]] = m[2];
  }
  return out;
};

const byDb = new Map();
for (const f of configs) {
  for (const d of parseD1(readFileSync(join(dir, f), "utf8"))) {
    if (!d.database_name) continue;
    const mig = d.migrations_dir ?? "migrations";
    assert.ok(existsSync(join(dir, mig)), `${f}: migrations_dir không tồn tại: ${mig}`);
    if (!byDb.has(d.database_name)) byDb.set(d.database_name, []);
    byDb.get(d.database_name).push({ f, mig });
  }
}
for (const [db, list] of byDb) {
  const dirs = new Set(list.map((x) => x.mig));
  assert.equal(dirs.size, 1, `${db} bị bind với nhiều migrations_dir: ${list.map((x) => `${x.f}=${x.mig}`).join(", ")}`);
}
assert.equal(byDb.get("vltk-web-staging")?.[0].mig, "staging-migrations", "staging DB phải theo staging-migrations");
console.log("wrangler-config ok");
