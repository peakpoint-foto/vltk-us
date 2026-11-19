import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { makeDB } from "./d1shim.mjs";

const root = new URL("../../", import.meta.url);
const fixturePath = fileURLToPath(new URL("./fixtures/backend-golden-trace.json", import.meta.url));
const mod = await import("../src/index.js");

const CLOCK = 1700000000000;
const SEED = 20261119;
const HERO = { name: "Golden", lvl: 30, exp: 0, series: 0, sex: "m", start: { str: 35, dex: 25, vit: 25, eng: 15 }, gold: 0, xu: 0, bag: [], equip: {}, skills: {}, attr: {}, viTri: { z: 19, x: 100, y: 100 } };
const KILLS = [[19, 11, 30, 0, 0, 100, 100]];
const HITS = Array.from({ length: 80 }, () => [11, 0, 0]);

function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1103515245) + 12345) >>> 0) / 4294967296);
}

function screenshot(db) {
  const names = db.raw.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all().map((r) => r.name);
  const out = {};
  for (const name of names) out[name] = db.raw.prepare(`SELECT * FROM ${name} ORDER BY rowid`).all();
  return out;
}

const norm = (v) => {
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}(\.\d+)?Z?$/.test(v)) return "<time>";
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)) return "<date>";
  if (Array.isArray(v)) return v.map(norm);
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, norm(x)]));
  return v;
};

async function run() {
  const RealDate = Date;
  const wall = CLOCK + Number(process.env.GOLDEN_WALL_SHIFT_MS || 0);
  let now = CLOCK;
  const tick = () => (now += 1000);
  class FakeDate extends RealDate {
    constructor(...args) { if (args.length === 0) super(wall); else super(...args); }
    static now() { return tick(); }
  }
  globalThis.Date = FakeDate;
  Math.random = rng(SEED);
  let uuid = 0;
  const realUuid = crypto.randomUUID, realRandom = crypto.getRandomValues;
  crypto.randomUUID = () => `00000000-0000-4000-8000-${String(++uuid).padStart(12, "0")}`;
  crypto.getRandomValues = (arr) => { for (let i = 0; i < arr.length; i++) arr[i] = (++uuid) & 255; return arr; };
  try {
    const phong = [];
    const db = makeDB(fileURLToPath(new URL("../schema.sql", import.meta.url)));
    const env = {
      REALM_COMPAT: "1",
      DB: db,
      SESSION_KEY: "k",
      SESSION_TTL: "604800",
      TEST_MODE: "1",
      PVE_ACTOR_PREVIEW: "1",
      ASSETS: { fetch: async () => new Response("", { status: 404 }) },
      PHONG: { idFromName: (n) => n, get: () => ({ fetch: async (url, opts) => { phong.push({ url: String(url), method: String(opts && opts.method || "GET"), body: opts && opts.body != null ? String(opts.body) : null }); return new Response(JSON.stringify({ online: 1 }), { status: 200, headers: { "Content-Type": "application/json" } }); } }) },    };
    const ses = { a: {}, b: {} };
    const calls = [];
    async function goi(method, path, body, session = ses.a) {
      const res = await mod.default.fetch(new Request("https://t" + path, {
        method,
        headers: { "Content-Type": "application/json", ...(session.a ? { Cookie: session.a } : {}) },
        body: body === undefined ? undefined : JSON.stringify(body),
      }), env);
      const setCookie = res.headers.get("Set-Cookie");
      if (setCookie) session.a = setCookie.split(";")[0];
      const text = await res.text();
      const json = text ? JSON.parse(text) : null;
      calls.push({ method, path, status: res.status, body: json });
      return { status: res.status, body: json };
    }
    const uid = () => db.raw.prepare("SELECT id FROM users WHERE ten='golden_user'").get().id;
    const doc = () => JSON.parse(db.raw.prepare("SELECT data FROM characters WHERE user_id=?").get(uid()).data);
    const save = (hero) => db.raw.prepare("UPDATE characters SET data=? WHERE user_id=? AND slot=0").run(JSON.stringify(hero), uid());

    await goi("POST", "/api/dang-ky", { ten: "golden_user", mk: "secret123" });
    await goi("POST", "/api/nv/0", { hero: HERO });
    await goi("GET", "/api/toi");
    await goi("POST", "/api/nhip", { o: 0, s: { z: 19, x: 100, y: 100 }, hit: HITS, k: KILLS });
    await goi("POST", "/api/nhip", { o: 0, s: { z: 19, x: 100, y: 100 }, hit: HITS, k: KILLS });

    const hero = doc();
    hero.viTri = { z: 53, x: 7548, y: 3966 };
    hero.srv.vt = { z: 53, x: 7548, y: 3966, t: Date.now() + 3600000, credit: 400 };
    await goi("PUT", "/api/nv/0", { hero });
    await goi("POST", "/api/nhip", { o: 0, s: { z: 53, x: 7548, y: 3966 }, hit: [], k: [] });
    await goi("POST", "/api/sat-thu", { o: 0, viec: "mo" });
    await goi("POST", "/api/sat-thu", { o: 0, viec: "nhan" });
    await goi("POST", "/api/da-tau", { o: 0, viec: "mo" });
    await goi("POST", "/api/pve-claim", { o: 0 });

    await goi("POST", "/api/dang-ky", { ten: "golden_friend", mk: "secret123" }, ses.b);
    await goi("POST", "/api/nv/0", { hero: { ...HERO, name: "Friend" } }, ses.b);
    await goi("POST", "/api/loi-nhan", { o: 0, viec: "gui", ten: "golden_friend", chu: "Thư vàng" });
    await goi("POST", "/api/loi-nhan", { o: 0, viec: "ds" }, ses.b);
    await goi("POST", "/api/loi-nhan", { o: 0, viec: "doc", id: 1 }, ses.b);

    db.raw.prepare("UPDATE users SET admin=1 WHERE id=?").run(uid());
    await goi("POST", "/api/quan-tri/cong-tac", { viec: "dat", ten: "diem-danh", bat: true });
    await goi("POST", "/api/diem-danh", { o: 0, viec: "mo" });
    await goi("POST", "/api/diem-danh", { o: 0, viec: "nhan" });
    await goi("POST", "/api/quan-tri/cong-tac", { viec: "dat", ten: "diem-danh", bat: false });
    await goi("POST", "/api/diem-danh", { o: 0, viec: "mo" });
    await goi("POST", "/api/quan-tri/cong-tac", { viec: "dat", ten: "diem-danh", bat: true });
    await goi("POST", "/api/diem-danh", { o: 0, viec: "mo" });

    const dead = doc();
    dead.srv.mau = { hp: 10, mp: 0, t: Date.now() };
    save(dead);
    await goi("POST", "/api/nhip", { o: 0, s: { z: 53, x: 7548, y: 3966, hp: 0, mp: 0 }, hit: [], k: [] });
    await goi("POST", "/api/travel", { o: 0, kind: "revive-info" });

    return norm({ version: 1, clock: CLOCK, seed: SEED, calls, phong, db: screenshot(db) });
  } finally {
    globalThis.Date = RealDate;
    crypto.randomUUID = realUuid;
    crypto.getRandomValues = realRandom;
  }
}

const isChild = process.env.GOLDEN_CHILD === "1";
if (isChild) {
  const result = await run();
  process.stdout.write(JSON.stringify(result));
} else {
  const self = fileURLToPath(import.meta.url);
  const chay = (extraEnv = {}) => {
    const r = spawnSync(process.execPath, ["--import", "./backend/test/register.mjs", self], {
      cwd: fileURLToPath(root), env: { ...process.env, GOLDEN_CHILD: "1", ...extraEnv }, encoding: "utf8", timeout: 120000,
    });
    assert.equal(r.status, 0, "lần chạy golden thất bại: " + (r.stderr || "").slice(-2000));
    return JSON.parse(r.stdout);
  };
  const a = chay();
  const b = chay();
  assert.deepEqual(a, b, "hai lần chạy độc lập phải cùng golden trace");
  for (const shift of [86400000, 31536000000]) {
    const lech = chay({ GOLDEN_WALL_SHIFT_MS: String(shift) });
    assert.deepEqual(a, lech, `golden trace phụ thuộc đồng hồ thật (lệch ${shift}ms)`);
  }

  if (process.env.UPDATE_GOLDEN === "1") {
    mkdirSync(new URL("./fixtures/", import.meta.url), { recursive: true });
    writeFileSync(fixturePath, JSON.stringify(a, null, 2) + "\n");
    console.log("backend-golden-trace: đã ghi fixture");
  } else {
    assert.ok(existsSync(fixturePath), "thiếu fixture golden; chạy UPDATE_GOLDEN=1");
    const expected = JSON.parse(readFileSync(fixturePath, "utf8"));
    assert.deepEqual(a, expected, "golden trace lệch fixture (kiểm tra thay đổi hành vi có chủ đích)");
    const mutated = structuredClone(expected);
    mutated.calls[0].status = 599;
    assert.throws(() => assert.deepEqual(a, mutated), "đột biến response phải làm test đỏ");
    const mutatedDb = structuredClone(expected);
    mutatedDb.db.so_nhip[0].kill += 1;
    assert.throws(() => assert.deepEqual(a, mutatedDb), "đột biến snapshot D1 phải làm test đỏ");
    console.log(`backend-golden-trace: ${a.calls.length} request, ${Object.keys(a.db).length} bảng, ổn định qua 2 lần chạy`);
  }
}
