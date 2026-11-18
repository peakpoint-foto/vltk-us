// R6 — D1 trống → migrate baseline → smoke /api/dang-ky, /api/nv, /api/nhip.
// Baseline sinh bởi tools/migrations/tao-baseline.mjs từ 4 nguồn; test chạy lại lần 2 để chắc idempotent.
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { makeDB } from "./d1shim.mjs";

const baseline = readFileSync(fileURLToPath(new URL("../migrations/0001_baseline.sql", import.meta.url)), "utf8");
{
  const db = new DatabaseSync(":memory:");
  db.exec(baseline);
  db.exec(baseline); // idempotent
  const dem = (type) => db.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type = ? AND name NOT LIKE 'sqlite_%'").get(type).n;
  assert.ok(dem("table") >= 80, "baseline phải có đủ bảng: " + dem("table"));
  assert.ok(dem("index") >= 30, "baseline phải có index: " + dem("index"));
  for (const t of ["users", "characters", "cho", "giao_dich", "tong_kim", "tk_tran", "tk_nguoi", "tk_thuong", "room_rewards", "ground_items", "lich_hd", "bang_hoi", "pve_runs"]) {
    assert.ok(db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(t), "thiếu bảng " + t);
  }
  // Mọi DDL tĩnh trong backend/src phải có trong baseline (không bỏ sót nguồn thứ 5).
  const co = new Set(db.prepare("SELECT name FROM sqlite_master WHERE name NOT LIKE 'sqlite_%'").all().map((r) => r.name));
  const duyet = (dir, ds = []) => {
    for (const f of readdirSync(dir)) {
      const p = join(dir, f);
      if (statSync(p).isDirectory()) duyet(p, ds);
      else if (f.endsWith(".js")) ds.push(p);
    }
    return ds;
  };
  const thieu = [];
  const goc = fileURLToPath(new URL("../src/", import.meta.url));
  for (const f of duyet(goc)) {
    for (const dong of readFileSync(f, "utf8").split(/\r?\n/)) {
      const s = dong.trim();
      if (s.startsWith("//") || s.startsWith("*") || s.startsWith("/*")) continue; // comment, không phải DDL chạy
      for (const m of dong.matchAll(/CREATE\s+(?:UNIQUE\s+)?(?:TABLE|INDEX|TRIGGER)\s+IF\s+NOT\s+EXISTS\s+([a-z_][a-z0-9_]*)\s*[\s(]/gi)) {
        const ten = m[1];
        if (!co.has(ten)) thieu.push(`${f.slice(goc.length)}: ${ten}`);
      }
    }
  }
  assert.deepEqual(thieu, [], "DDL trong backend/src chưa có trong baseline:\n" + thieu.join("\n"));
  db.close();
}
console.log("PASS baseline: D1 trống → migrate 2 lần không lỗi, đủ bảng/index, phủ mọi DDL tĩnh trong backend/src");

// Smoke thật qua worker với env.DB chỉ có baseline (không chạy schema.sql).
const mod = await import("../src/index.js");
const db = makeDB(fileURLToPath(new URL("../migrations/0001_baseline.sql", import.meta.url)));
const env = { REALM_COMPAT: "1", DB: db, SESSION_KEY: "k", SESSION_TTL: "604800", TEST_MODE: "1",
  PHONG: { idFromName: (n) => n, get: () => ({ fetch: async () => new Response("{}") }) },
  ASSETS: { fetch: async () => new Response("", { status: 404 }) } };
const jar = {};
async function goi(ph, duong, body) {
  const res = await mod.default.fetch(new Request("https://t" + duong, { method: ph,
    headers: { "Content-Type": "application/json", ...(jar.a ? { Cookie: jar.a } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body) }), env);
  const sc = res.headers.get("Set-Cookie"); if (sc) jar.a = sc.split(";")[0];
  return { status: res.status, j: await res.json().catch(() => null) };
}
const reg = await goi("POST", "/api/dang-ky", { ten: "baseline_smoke", mk: "secret123" });
assert.equal(reg.status, 200, JSON.stringify(reg.j));
const hero = { name: "BaselineSmoke", lvl: 10, exp: 0, series: 0, sex: "m", start: { str: 35, dex: 25, vit: 25, eng: 15 }, gold: 0, xu: 0, bag: [], equip: {}, skills: {}, attr: {}, viTri: { z: 19, x: 100, y: 100 } };
const nv = await goi("POST", "/api/nv/0", { hero });
assert.equal(nv.status, 200, JSON.stringify(nv.j));
const nhip = await goi("POST", "/api/nhip", { o: 0, s: { z: 19, x: 100, y: 100 } });
assert.equal(nhip.status, 200, JSON.stringify(nhip.j));
console.log("PASS smoke: /api/dang-ky, /api/nv, /api/nhip xanh trên D1 dựng từ baseline");
