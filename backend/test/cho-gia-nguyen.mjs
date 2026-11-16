// F6 — chợ trời chỉ nhận giá nguyên (giá lẻ 1.5 từng lưu vào cột gia và sinh vàng lẻ trong ví).
//   node --import ./register.mjs cho-gia-nguyen.mjs
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { makeDB } from "./d1shim.mjs";
const mod = await import("../src/index.js");
const db = makeDB(fileURLToPath(new URL("../schema.sql", import.meta.url)));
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
const reg = async (ten) => { delete jar.a; await goi("POST", "/api/dang-ky", { ten, mk: "secret123" }); const c = jar.a; return c; };
const mk = (name, gold, bag) => ({ name, lvl: 30, exp: 0, series: 0, sex: "m", start: { str: 35, dex: 25, vit: 25, eng: 15 }, gold, xu: 0, bag, equip: {}, skills: {}, attr: {}, viTri: { z: 19, x: 100, y: 100 } });
const cA = await reg("cho_ban_a"); await goi("POST", "/api/nv/0", { hero: mk("ChoBanA", 0, [{ u: 501, n: 5, k: "ms:392" }]) });
const cB = await reg("cho_mua_b"); await goi("POST", "/api/nv/0", { hero: mk("ChoMuaB", 1000, []) });
const gold = async (ten) => JSON.parse((await db.prepare("SELECT c.data FROM characters c JOIN users u ON u.id=c.user_id WHERE u.ten=?").bind(ten).first()).data).gold;
jar.a = cA; const r1 = await goi("POST", "/api/cho", { o: 0, viec: "dinhGia", u: 501, n: 1, gia: 1.5 });
const tin = await db.prepare("SELECT id, gia, typeof(gia) AS kieu FROM cho ORDER BY id DESC LIMIT 1").first();
jar.a = cB; const r2 = tin ? await goi("POST", "/api/cho", { o: 0, viec: "mua", id: tin.id }) : null;
assert.equal(r1.status, 200);
assert.ok(tin, "tin phải được đăng");
assert.equal(tin.kieu, "integer", "giá lưu phải là số nguyên");
assert.equal(tin.gia, 1);
assert.equal(r2.status, 200);
assert.equal(await gold("cho_ban_a"), 1);
assert.equal(await gold("cho_mua_b"), 999);
for (const v of [await gold("cho_ban_a"), await gold("cho_mua_b")]) assert.ok(Number.isInteger(v), "vàng phải nguyên: " + v);
console.log("PASS F6: giá lẻ 1.5 -> 1, vàng nguyên");
