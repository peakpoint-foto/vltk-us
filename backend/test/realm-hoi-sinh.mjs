// R5 — realm có REALM_ID: nhịp báo hp > 0 chỉ hồi sinh ở bãi thành mà MÁY CHỦ đã ghi.
// Chết ở bãi luyện công, hoặc giả bãi thành trong nhịp, đều không được hồi sinh miễn phí.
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
const conChet = async () => { const s = await doc(); return !!(s.srv && s.srv.chet) && Number(s.srv.mau.hp) === 0; };

// 1) Chết ở bãi luyện công: mọi alias zone đều không được hồi sinh.
await chetO(19);
for (const body of [
  { o: 0, zone: 19, hp: 100, mp: 100 },
  { o: 0, zone: 37, hp: 100, mp: 100 },
  { o: 0, s: { z: 37, x: 100, y: 100 }, hp: 100, mp: 100 },
  { o: 0, s: { zone: 37, x: 100, y: 100 }, hp: 100, mp: 100 },
]) {
  const r = await goi("POST", "/api/nhip", body);
  assert.ok(r.status === 200 || r.status === 409, "nhịp không được 500: " + r.status);
  assert.ok(await conChet(), "chết ở bãi 19 vẫn phải chết sau nhịp " + JSON.stringify(body));
}
assert.equal((await doc()).viTri.z, 19, "không được đổi bãi khi đang chết");
console.log("PASS chết ở bãi luyện công: nhịp hp>0 (mọi alias zone) không hồi sinh");

// 2) Giả bãi thành bằng zone client: bị từ chối, không đổi bãi.
await chetO(19);
const rGia = await goi("POST", "/api/nhip", { o: 0, zone: 37, hp: 100, mp: 100 });
assert.equal(rGia.status, 409, "nhịp đổi bãi khi đang chết phải 409");
assert.equal(rGia.j.ma, "dang-chet");
assert.ok(await conChet());
assert.equal((await doc()).viTri.z, 19);
// Nhịp tiếp theo ở bãi cũ cũng không hồi sinh.
await goi("POST", "/api/nhip", { o: 0, zone: 19, hp: 100, mp: 100 });
assert.ok(await conChet());
console.log("PASS giả zone thành một nhịp/hai nhịp: vẫn chết tại bãi cũ");

// 3) Chết tại bãi thành (máy chủ ghi): nhịp hp>0 hồi sinh như cũ.
await chetO(37);
const rThanh = await goi("POST", "/api/nhip", { o: 0, zone: 37, hp: 50, mp: 50 });
assert.equal(rThanh.status, 200, JSON.stringify(rThanh.j));
const sau = await doc();
assert.ok(!(sau.srv && sau.srv.chet), "bãi thành: nhịp hp>0 hồi sinh");
assert.ok(Number(sau.srv.mau.hp) > 0, "máu được đặt lại");
console.log("PASS chết tại bãi thành 37: nhịp hp>0 hồi sinh");

// 4) Người sống vẫn hồi máu bình thường ở bãi luyện công.
{
  const h = await doc();
  h.srv = { vt: { z: 19, x: 100, y: 100 }, mau: { hp: 10, mp: 10, t: Date.now() - 3000 } };
  h.viTri = { z: 19, x: 100, y: 100 };
  await luu(h);
  const r = await goi("POST", "/api/nhip", { o: 0, zone: 19, hp: 20, mp: 20 });
  assert.equal(r.status, 200);
  assert.ok(Number((await doc()).srv.mau.hp) > 10, "người sống vẫn hồi máu");
}
console.log("PASS người sống vẫn hồi máu bình thường");
