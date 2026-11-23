// Rà soát nhịp (S4-13, S4-14).
//   node --import ./backend/test/register.mjs backend/test/nhip-ra-soat.mjs
//
// S4-13: kill bị bỏ ở kiểm HP khai báo / ngưỡng k[9] KHÔNG được làm mất sổ sát thương đã tích lũy.
// S4-14: nhân vật đã chết đầu nhịp không được ghi đòn / nhận kill mới; vẫn nhặt được đồ đã rơi.
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { makeDB } from "./d1shim.mjs";

const mod = await import("../src/index.js");
const db = makeDB(fileURLToPath(new URL("../schema.sql", import.meta.url)));
const env = {REALM_COMPAT:'1',
  DB: db, SESSION_KEY: "k", SESSION_TTL: "604800", TEST_MODE: "1",
  PHONG: { idFromName: (n) => n, get: () => ({ fetch: async () => new Response("{}") }) },
  ASSETS: { fetch: async () => new Response("", { status: 404 }) },
};
const jar = {};
async function goi(ph, duong, body) {
  const res = await mod.default.fetch(new Request("https://t" + duong, {
    method: ph,
    headers: { "Content-Type": "application/json", ...(jar.a ? { Cookie: jar.a } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  }), env);
  const sc = res.headers.get("Set-Cookie");
  if (sc) jar.a = sc.split(";")[0];
  return { status: res.status, j: await res.json().catch(() => null) };
}

const HERO = { name: "RS", lvl: 30, exp: 0, series: 0, sex: "m", start: { str: 35, dex: 25, vit: 25, eng: 15 }, gold: 0, xu: 0, bag: [], equip: {}, skills: {}, attr: {}, viTri: { z: 19, x: 100, y: 100 } };
await goi("POST", "/api/dang-ky", { ten: "rs_nhip", mk: "secret123" });
await goi("POST", "/api/nv/0", { hero: HERO });

const uid = (await db.prepare("SELECT id FROM users WHERE ten = 'rs_nhip'").first()).id;
const doc = async () => JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(uid).first()).data);
const luu = async (h) => db.prepare("UPDATE characters SET data = ?, ver = ver + 1 WHERE user_id = ? AND slot = 0").bind(JSON.stringify(h), uid).run();
async function moi(srv) {
  const h = await doc();
  h.lvl = 30; h.exp = 0; h.gold = 0; h.bag = []; h.dat = []; delete h.srv;
  if (srv) h.srv = srv;
  h.viTri = { z: 19, x: 100, y: 100 };
  await luu(h);
  return h;
}

let ok = 0, total = 0;
const kiem = async (ten, f) => {
  total++;
  try { await f(); ok++; console.log("PASS " + ten); }
  catch (e) { console.log("FAIL " + ten + " — " + e.message); process.exitCode = 1; }
};

const V = { z: 19, x: 100, y: 100 };
// quái 11 bãi 19 cấp 30: 420 máu theo bảng máy chủ
const KILL = [19, 11, 30, 0, 0, 100, 100];
const KILL_HP_SAI = [19, 11, 30, 0, 0, 100, 100, 0, 5000];
const KILL_K9_THIEU = [19, 11, 30, 0, 0, 100, 100, 0, 420, 10, 0, 0];

await kiem("S4-13: kill bị bỏ vì hpMax khai lệch -> sổ sát thương giữ nguyên, kill sửa đúng ở nhịp sau vẫn nhận", async () => {
  await moi({ dmg: { "11": 500 } });
  const r1 = await goi("POST", "/api/nhip", { o: 0, s: V, k: [KILL_HP_SAI] });
  assert.equal(r1.status, 200);
  assert.equal(r1.j.nhipBo.mau, 1, "kill khai hpMax sai phải bị bỏ");
  assert.equal(r1.j.tui?.exp ?? 0, 0);
  assert.equal(Number((await doc()).srv.dmg["11"]), 500, "kill bị bỏ không được trừ sổ");
  const r2 = await goi("POST", "/api/nhip", { o: 0, s: V, k: [KILL] });
  assert.equal(r2.status, 200);
  assert.equal(r2.j.nhipBo.mau, 0, "kill sửa đúng phải được nhận");
  assert.ok((r2.j.tui?.exp ?? 0) > 0, "phải có EXP");
  assert.equal(Number((await doc()).srv.dmg["11"]), 80, "kill nhận thì sổ trừ đúng một con máu");
});

await kiem("S4-13: kill bị bỏ vì k[9] khai thấp hơn ngưỡng -> sổ sát thương giữ nguyên", async () => {
  await moi({ dmg: { "11": 500 } });
  const r1 = await goi("POST", "/api/nhip", { o: 0, s: V, k: [KILL_K9_THIEU] });
  assert.equal(r1.status, 200);
  assert.equal(r1.j.nhipBo.mau, 1);
  assert.equal(Number((await doc()).srv.dmg["11"]), 500);
});

await kiem("S4-13: kill nhận bình thường vẫn trừ sổ đúng một lần", async () => {
  await moi({ dmg: { "11": 900 } });
  const r = await goi("POST", "/api/nhip", { o: 0, s: V, k: [KILL] });
  assert.equal(r.j.nhipBo.mau, 0);
  assert.equal(Number((await doc()).srv.dmg["11"]), 480);
});

const chet = { chet: { id: "00000000-0000-4000-8000-000000000001", luc: Date.now() }, mau: { hp: 0, mp: 0, t: Date.now() } };

await kiem("S4-14: chết đầu nhịp -> hit/kill mới không ghi sổ, không EXP, không rơi đồ", async () => {
  await moi({ ...chet });
  const hit = Array.from({ length: 80 }, () => [11, 0, 0]);
  const r = await goi("POST", "/api/nhip", { o: 0, s: V, k: [KILL], hit });
  assert.equal(r.status, 200);
  assert.equal(r.j.tui?.exp ?? 0, 0, "không EXP");
  assert.equal(r.j.tui?.gold ?? 0, 0, "không ngân lượng");
  assert.equal((r.j.dat || []).length, 0, "không rơi đồ");
  const h = await doc();
  assert.equal(h.exp || 0, 0);
  assert.equal(Number(h.srv?.dmg?.["11"]) || 0, 0, "không ghi sát thương mới");
  assert.equal((h.dat || []).length, 0);
  assert.ok(h.srv.chet, "vẫn đang chết");
});

await kiem("S4-14: chết đầu nhịp vẫn nhặt được đồ đã rơi trước đó", async () => {
  const h0 = await moi({ ...chet });
  h0.dat = [{ g: "d1", k: "ms:1094", n: 1, sl: 1, z: 19, x: 100, y: 100, t: Date.now() }];
  h0.datSeq = 1;
  await luu(h0);
  const r = await goi("POST", "/api/nhip", { o: 0, s: V, nhat: ["d1"] });
  assert.equal(r.status, 200);
  assert.ok(r.j.nhat.mat.includes("d1"), "món đã rơi phải nhặt được: " + JSON.stringify(r.j.nhat));
  const h = await doc();
  assert.ok(h.bag.some((b) => b.k === "ms:1094" || b.id === "ms:1094" || JSON.stringify(b).includes("ms:1094")), "món phải vào túi");
});

await kiem("Đối chứng: còn sống -> hit + kill vẫn nhận thưởng như cũ", async () => {
  await moi();
  const hit = Array.from({ length: 80 }, () => [11, 0, 0]);
  const r = await goi("POST", "/api/nhip", { o: 0, s: V, k: [KILL], hit });
  assert.equal(r.j.nhipBo.mau, 0);
  assert.ok((r.j.tui?.exp ?? 0) > 0);
});

console.log(`${ok} passed; ${total - ok} failed`);
if (ok !== total) process.exitCode = 1;
