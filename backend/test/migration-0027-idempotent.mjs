// Migration 0027 (online.c) phải chạy được, và chạy lại được, ở cả ba trạng thái D1: trống, bảng cũ không có c, bảng đã có c.
// Hai bản (prod: portal/migrations, staging: backend/staging-migrations) phải giống nhau từng byte.
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const read = (p) => readFileSync(root + p, "utf8");
const sql = read("portal/migrations/0027_online_mode.sql");
assert.equal(read("backend/staging-migrations/0027_online_mode.sql"), sql, "bản prod và staging của 0027 phải giống nhau");

const COT_MOI = ["user_id", "ten", "zone", "slot", "luc", "c"];
const cot = (db) => db.prepare("PRAGMA table_info(online)").all().map((c) => c.name);
const bang = (db) => db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'online%' ORDER BY name").all().map((r) => r.name);
const hang = (db) => db.prepare("SELECT user_id,ten,zone,slot,luc,c FROM online ORDER BY user_id").all().map((r) => ({ ...r }));

function chay(ten, dung, kiem) {
  const db = new DatabaseSync(":memory:");
  dung(db);
  for (let lan = 1; lan <= 2; lan++) {
    db.exec(sql);
    assert.deepEqual(cot(db), COT_MOI, `${ten}: cột sau lần chạy ${lan}`);
    assert.deepEqual(bang(db), ["online"], `${ten}: không để lại bảng tạm sau lần ${lan}`);
    kiem(db, lan);
  }
  // bảng sau migration phải ghi được đúng câu upsert của solieu.js ghiOnline
  db.prepare("INSERT INTO online (user_id, ten, zone, slot, luc, c) VALUES (?,?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET ten=excluded.ten, zone=excluded.zone, slot=excluded.slot, luc=excluded.luc, c=excluded.c WHERE online.luc IS NULL OR online.luc <= excluded.luc")
    .run(99, "t", 1, 0, "2026-11-21 00:00:00.000", 1);
  assert.equal(db.prepare("SELECT c FROM online WHERE user_id=99").get().c, 1, `${ten}: ghi c sau migration`);
  const hong = db.prepare("PRAGMA integrity_check").get();
  assert.equal(hong.integrity_check, "ok");
}

chay("D1 trống (chưa có bảng online)", () => {}, (db) => assert.deepEqual(hang(db), []));
chay("bảng cũ chưa có cột c", (db) => {
  db.exec("CREATE TABLE online (user_id INTEGER PRIMARY KEY, ten TEXT, zone INTEGER, slot INTEGER, luc TEXT)");
  db.exec("INSERT INTO online VALUES (1,'a',10,0,'2026-11-21 01:00:00.000'),(2,'b',20,1,'2026-11-21 01:00:05.000')");
}, (db) => assert.deepEqual(hang(db), [
  { user_id: 1, ten: "a", zone: 10, slot: 0, luc: "2026-11-21 01:00:00.000", c: 0 },
  { user_id: 2, ten: "b", zone: 20, slot: 1, luc: "2026-11-21 01:00:05.000", c: 0 },
]));
chay("bảng đã có cột c (schema.js / baseline)", (db) => {
  db.exec("CREATE TABLE online (user_id INTEGER PRIMARY KEY, ten TEXT, zone INTEGER, slot INTEGER, luc TEXT, c INTEGER NOT NULL DEFAULT 0)");
  db.exec("INSERT INTO online VALUES (1,'a',10,0,'2026-11-21 01:00:00.000',1)");
}, (db, lan) => {
  const r = hang(db);
  assert.equal(r.length, 1); assert.equal(r[0].ten, "a"); assert.equal(r[0].zone, 10);
  assert.equal(r[0].c, 0, "c của dòng cũ về 0 (ghi lại ở nhịp kế tiếp)");
});
// lần chạy dở dang trước đó để lại bảng tạm: migration vẫn chạy xong và dọn
chay("còn bảng tạm online__0027 từ lần chạy dở", (db) => {
  db.exec("CREATE TABLE online (user_id INTEGER PRIMARY KEY, ten TEXT, zone INTEGER, slot INTEGER, luc TEXT)");
  db.exec("CREATE TABLE online__0027 (x INTEGER)");
}, () => {});

console.log("migration 0027: 4 trạng thái × 2 lần chạy, hai bản byte-identical — PASS");
