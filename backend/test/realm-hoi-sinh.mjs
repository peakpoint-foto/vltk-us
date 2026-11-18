// R5 — realm có REALM_ID: nhịp báo hp > 0 chỉ hồi sinh ở bãi thành/thôn.
// Chết ở bãi luyện công mà gửi hp > 0 vẫn phải chết cho tới khi gọi API revive.
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { makeDB } from "./d1shim.mjs";
const mod = await import("../src/index.js");
const db = makeDB(fileURLToPath(new URL("../schema.sql", import.meta.url)));
const env = { REALM_COMPAT: "1", REALM_ID: "ctc", DB: db, SESSION_KEY: "k", SESSION_TTL: "604800", TEST_MODE: "1",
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
const HERO = { name: "RealmHoiSinh", lvl: 30, exp: 0, series: 0, sex: "m", start: { str: 35, dex: 25, vit: 25, eng: 15 }, gold: 0, xu: 0, bag: [], equip: {}, skills: {}, attr: {}, viTri: { z: 19, x: 100, y: 100 } };
await goi("POST", "/api/dang-ky", { ten: "realm_hs", mk: "secret123" });
await goi("POST", "/api/nv/0", { hero: HERO });
const uid = (await db.prepare("SELECT id FROM users WHERE ten = 'realm_hs'").first()).id;
const doc = async () => JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(uid).first()).data);
const luu = async (h) => db.prepare("UPDATE characters SET data = ?, ver = ver + 1 WHERE user_id = ? AND slot = 0").bind(JSON.stringify(h), uid).run();

async function chetO(zone) {
  const h = await doc();
  h.lvl = 30; h.exp = 0; h.bag = []; h.dat = [];
  h.viTri = { z: zone, x: 100, y: 100 };
  h.srv = { vt: { z: zone, x: 100, y: 100 }, mau: { hp: 0, mp: 10, t: Date.now() }, chet: { id: "dead-1", luc: Date.now() } };
  await luu(h);
}

await chetO(19);
const r1 = await goi("POST", "/api/nhip", { o: 0, zone: 19, hp: 50, mp: 50 });
assert.equal(r1.status, 200, JSON.stringify(r1.j));
const sau1 = await doc();
assert.ok(sau1.srv && sau1.srv.chet, "chết ở bãi luyện công: nhịp hp>0 không được hồi sinh");
assert.equal(Number(sau1.srv.mau.hp), 0, "máu vẫn 0");
console.log("PASS bãi luyện công: nhịp hp>0 không hồi sinh miễn phí");

await chetO(37);
const r2 = await goi("POST", "/api/nhip", { o: 0, zone: 37, hp: 50, mp: 50 });
assert.equal(r2.status, 200, JSON.stringify(r2.j));
const sau2 = await doc();
assert.ok(!(sau2.srv && sau2.srv.chet), "bãi thành: nhịp hp>0 hồi sinh như cũ");
assert.ok(Number(sau2.srv.mau.hp) > 0, "máu được đặt lại");
console.log("PASS bãi thành 37: nhịp hp>0 vẫn hồi sinh");
