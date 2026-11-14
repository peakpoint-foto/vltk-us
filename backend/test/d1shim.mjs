// D1 giả bằng node:sqlite. Bảng/cột chưa có trong schema.sql được tự tạo theo câu SQL (chỉ để smoke test).
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";

export function makeDB(schemaPath) {
  const db = new DatabaseSync(":memory:");
  try { db.exec(readFileSync(schemaPath, "utf8").replace(/^﻿/, "")); } catch (e) { console.error("schema:", e.message); }
  const bien = (a) => a.map((v) => (v === undefined ? null : typeof v === "boolean" ? (v ? 1 : 0) : v));
  const bang = (sql) => [...sql.matchAll(/\b(?:FROM|JOIN|UPDATE|INTO)\s+([a-z_][a-z0-9_]*)/gi)].map((m) => m[1]);
  function heal(sql, e) {
    const msg = String(e.message || e);
    let m;
    if ((m = msg.match(/no such table: (\w+)/))) { db.exec(`CREATE TABLE IF NOT EXISTS ${m[1]} (id INTEGER PRIMARY KEY AUTOINCREMENT)`); return true; }
    if ((m = msg.match(/table (\w+) has no column named (\w+)/))) { db.exec(`ALTER TABLE ${m[1]} ADD COLUMN ${m[2]}`); return true; }
    if (/ON CONFLICT clause does not match/.test(msg)) {
      const t = sql.match(/INSERT\s+(?:OR\s+\w+\s+)?INTO\s+(\w+)/i), c = sql.match(/ON CONFLICT\s*\(([^)]+)\)/i);
      if (t && c) { db.exec(`CREATE UNIQUE INDEX IF NOT EXISTS u_${t[1]}_${c[1].replace(/\W+/g, "_")} ON ${t[1]} (${c[1]})`); return true; }
    }
    if ((m = msg.match(/no such column: (?:\w+\.)?(\w+)/))) {
      for (const t of bang(sql)) {
        const cols = db.prepare(`PRAGMA table_info(${t})`).all().map((c) => c.name);
        if (cols.length && !cols.includes(m[1])) { db.exec(`ALTER TABLE ${t} ADD COLUMN ${m[1]}`); return true; }
      }
    }
    return false;
  }
  function chay(sql, args, kieu) {
    for (let i = 0; i < 40; i++) {
      try {
        const st = db.prepare(sql);
        if (kieu === "run") { const r = st.run(...bien(args)); return { success: true, meta: { changes: r.changes, last_row_id: Number(r.lastInsertRowid) } }; }
        if (kieu === "first") { const r = st.get(...bien(args)); return r ? { ...r } : null; }
        return { success: true, results: st.all(...bien(args)).map((r) => ({ ...r })) };
      } catch (e) { if (!heal(sql, e)) throw e; }
    }
    throw new Error("heal vòng lặp: " + sql);
  }
  const stmt = (sql, args = []) => ({
    bind: (...a) => stmt(sql, a),
    first: async (col) => { const r = chay(sql, args, "first"); return col && r ? r[col] : r; },
    all: async () => chay(sql, args, "all"),
    run: async () => chay(sql, args, "run"),
    _sql: sql, _args: args,
  });
  return {
    raw: db,
    prepare: (sql) => stmt(sql),
    // Như D1: cả lô là MỘT giao dịch — lỗi ở câu nào thì hoàn tác tất cả; chạy đồng bộ nên không xen kẽ với yêu cầu khác.
    batch: async (list) => {
      db.exec("BEGIN");
      try { const out = []; for (const s of list) out.push(chay(s._sql, s._args, /^\s*(SELECT|PRAGMA)\b/i.test(s._sql)?"all":"run")); db.exec("COMMIT"); return out; }
      catch (e) { try { db.exec("ROLLBACK"); } catch {} throw e; }
    },
    exec: async (sql) => db.exec(sql),
  };
}
