// Kiểm phúc duyên (F5): node --import ./register.mjs phucduyen.mjs
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { makeDB } from "./d1shim.mjs";
import { giayHopLe } from "../src/api/phucduyen.js";
import { GH } from "../src/gioihan.js";
import { ymdVN } from "../src/gio.js";
const mod = await import("../src/index.js");
const db = makeDB(fileURLToPath(new URL("../schema.sql", import.meta.url)));
const phongs = new Map();
const env = { DB: db, SESSION_KEY: "k", SESSION_TTL: "604800", TEST_MODE: "1",
  PHONG: { idFromName: (n) => n, get: (id) => { if (!phongs.has(id)) phongs.set(id, new mod.Phong({}, env)); const i = phongs.get(id); return { fetch: (a, b) => i.fetch(a instanceof Request ? a : new Request(a, b)) }; } },
  ASSETS: { fetch: async () => new Response("", { status: 404 }) } };
const jar = {};
async function goi(ai, ph, duong, body) {
  const res = await mod.default.fetch(new Request("https://t" + duong, { method: ph, headers: { "Content-Type": "application/json", ...(jar[ai] ? { Cookie: jar[ai] } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) }), env);
  const sc = res.headers.get("Set-Cookie"); if (sc) jar[ai] = sc.split(";")[0];
  return { status: res.status, j: await res.json().catch(() => null) };
}
const hero = (ten) => ({ name: ten, lvl: 30, exp: 0, gold: 1000, xu: 0, bag: [], equip: {}, skills: {}, attr: {}, viTri: { z: 11, x: 1, y: 1 } });
let ok = 0; const kiem = (ten, f) => f().then(() => { ok++; console.log("  ok  " + ten); }, (e) => { console.log("  LOI " + ten + ": " + e.message); process.exitCode = 1; });
const uid = async (ten) => (await db.prepare("SELECT id FROM users WHERE ten = ?").bind(ten).first()).id;
const doc = async (ten) => JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(await uid(ten)).first()).data);
const napGio = async (ten, giay) => {
  const h = await doc(ten);
  h.srv = h.srv || {};
  h.srv.fy = { ...(h.srv.fy || {}), s: (Number((h.srv.fy || {}).s) || 0) + giay };
  await db.prepare("UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0").bind(JSON.stringify(h), await uid(ten)).run();
};

await goi("pd1", "POST", "/api/dang-ky", { ten: "pd1xx", mk: "secret123" });
await goi("pd1", "POST", "/api/nv/0", { hero: hero("Hpd1") });
await goi("pd1", "POST", "/api/nhip", { o: 0, s: { z: 11, x: 1, y: 1 }, hp: 100, mp: 100 });

await kiem("công thức PC: quá 4 giờ thì mỗi 2 giờ thêm mất 1 giờ hợp lệ", async () => {
  assert.equal(giayHopLe(3 * 3600), 3 * 3600);
  assert.equal(giayHopLe(4 * 3600), 4 * 3600);
  assert.equal(giayHopLe(6 * 3600), 6 * 3600 - 3600);
  assert.equal(giayHopLe(8 * 3600), 8 * 3600 - 2 * 3600);
  assert.equal(giayHopLe(-5), 0);
});
await kiem("mở: chưa đủ 2 giờ -> không cho đổi, có menu say + talk", async () => {
  const r = await goi("pd1", "POST", "/api/phuc-duyen", { o: 0, viec: "mo" });
  assert.equal(r.status, 200);
  assert.ok(r.j.say && r.j.say.text && Array.isArray(r.j.say.opts));
  assert.equal(r.j.say.opts.find(([n]) => n.startsWith("Đổi")).at(1), null);
  assert.ok(Array.isArray(r.j.talk) && r.j.talk.length);
  assert.equal(r.j.nv.du, false);
});
await kiem("about: 5 dòng giải thích; shop: 93 + điểm hiện có", async () => {
  const a = await goi("pd1", "POST", "/api/phuc-duyen", { o: 0, viec: "about" });
  assert.equal(a.status, 200);
  assert.equal(a.j.talk.length, 5);
  const s = await goi("pd1", "POST", "/api/phuc-duyen", { o: 0, viec: "shop" });
  assert.equal(s.j.shop, 93);
  assert.equal(s.j.diem, 0);
});
await kiem("1 giờ 59 phút: chưa đủ -> 409 chua-du-gio", async () => {
  await napGio("pd1xx", 7140 - 10);
  const r = await goi("pd1", "POST", "/api/phuc-duyen", { o: 0, viec: "nhan" });
  assert.equal(r.status, 409);
  assert.equal(r.j.ma, "chua-du-gio");
});
await kiem("đủ 2 giờ -> +2 điểm, trừ 2 giờ tích luỹ, ghi ngày/số lần", async () => {
  await napGio("pd1xx", 60);
  const r = await goi("pd1", "POST", "/api/phuc-duyen", { o: 0, viec: "nhan" });
  assert.equal(r.status, 200, JSON.stringify(r.j));
  assert.equal(r.j.nhan, 2);
  const h = await doc("pd1xx");
  assert.equal(h.pd.diem, 2);
  assert.equal(h.srv.fy.da, 7200);
  assert.equal(h.srv.fy.ng, ymdVN());
  assert.equal(h.srv.fy.ln, 1);
  assert.equal(r.j.diem, 2);
});
await kiem("lần thứ 2 trong ngày: +2 điểm thưởng", async () => {
  await napGio("pd1xx", 7200);
  const r = await goi("pd1", "POST", "/api/phuc-duyen", { o: 0, viec: "nhan" });
  assert.equal(r.status, 200, JSON.stringify(r.j));
  assert.equal(r.j.nhan, 4);        // 2 điểm gốc + 2 thưởng lần 2
  assert.equal((await doc("pd1xx")).pd.diem, 6);
});
await kiem("tối đa 100 điểm mỗi lần (tích 400 giờ)", async () => {
  await napGio("pd1xx", 400 * 3600);
  const r = await goi("pd1", "POST", "/api/phuc-duyen", { o: 0, viec: "nhan" });
  assert.equal(r.status, 200, JSON.stringify(r.j));
  assert.equal(r.j.nhan, 100 + GH.phucDuyen.lan2);   // vẫn là lần thứ 3 trong ngày -> +2
  assert.equal(r.j.nv.tong > 399 * 3600, true, "phần chưa đổi còn lại vẫn giữ");
});
await kiem("sang ngày mới: lần nhận không còn +2", async () => {
  const h = await doc("pd1xx");
  h.srv.fy = { s: 7200, da: 0, ng: ymdVN() - 1, ln: 3 };   // đúng 2 giờ, ngày hôm qua đã nhận 3 lần
  await db.prepare("UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0").bind(JSON.stringify(h), await uid("pd1xx")).run();
  const r = await goi("pd1", "POST", "/api/phuc-duyen", { o: 0, viec: "nhan" });
  assert.equal(r.j.nhan, 2);
  assert.equal((await doc("pd1xx")).srv.fy.ln, 1, "đếm lại từ 1 cho ngày mới");
});
await kiem("điểm dùng được ở cửa hàng 93 (muaPd trừ đúng giá KTC.pd)", async () => {
  const truoc = await doc("pd1xx");
  const gia = 10;   // KTC.pd["ms:71"] = 10
  assert.ok(truoc.pd.diem >= gia, "phải còn điểm để mua, đang " + truoc.pd.diem);
  const r = await goi("pd1", "POST", "/api/do", { o: 0, act: "muaPd", k: "ms:71", n: 1 });
  assert.equal(r.status, 200, JSON.stringify(r.j));
  const sau = await doc("pd1xx");
  assert.equal(sau.pd.diem, truoc.pd.diem - gia);
  assert.equal((sau.bag || []).filter((b) => b.k === "ms:71").reduce((a, b) => a + (Number(b.n) || 0), 0), 1);
});
console.log(process.exitCode ? "CÓ LỖI" : `tất cả ${ok} kiểm tra đạt`);
process.exit(process.exitCode || 0);
