// R3 — chợ trời, giao dịch tay và vứt đồ dùng chung định nghĩa "được chuyển nhượng":
// món có hạn (het) và món khoá bảo hiểm (kbh) không rời khỏi nhân vật.
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { makeDB } from "./d1shim.mjs";
import { duocChuyenNhuong } from "../src/chuyen-nhuong.js";
import { replaceOffer } from "../src/trade-items.js";

assert.equal(duocChuyenNhuong({ k: "ms:1", n: 1 }), true, "thiếu het = vĩnh viễn");
assert.equal(duocChuyenNhuong({ k: "ms:1", n: 1, kbh: 1 }), false, "khoá bảo hiểm không chuyển nhượng");
assert.equal(duocChuyenNhuong({ k: "ms:1", n: 1, kbh: 255 }), false);
assert.equal(duocChuyenNhuong({ k: "ms:1", n: 1, kbh: true }), false);
assert.equal(duocChuyenNhuong({ k: "ms:1", n: 1, het: Date.now() + 86400000 }), false, "món có hạn không chuyển nhượng");
// Hợp đồng đã chốt: mọi `het > 0` đều cấm (kể cả đã quá hạn) — không mở lại đường bán sau khi hết hạn.
assert.equal(duocChuyenNhuong({ k: "ms:1", n: 1, het: Date.now() - 86400000 }), false, "het quá khứ vẫn cấm (chốt nghiệp vụ)");
assert.equal(duocChuyenNhuong({ k: "ms:1", n: 1, het: 0 }), true, "het=0 là món vĩnh viễn");
assert.equal(duocChuyenNhuong(null), false);
console.log("PASS policy duocChuyenNhuong");

const hero = { bag: [{ u: 9, k: "ms:9", n: 1, kbh: 1 }] };
const doi = replaceOffer(hero, [], [{ u: 9, x: 0, y: 0 }]);
assert.equal(doi.error, "Vật phẩm này không thể chuyển nhượng", "giao dịch tay từ chối món khoá bảo hiểm");
console.log("PASS replaceOffer từ chối món khoá bảo hiểm");

const mod = await import("../src/index.js");
const db = makeDB(fileURLToPath(new URL("../schema.sql", import.meta.url)));
const env = { REALM_COMPAT: "1", DB: db, SESSION_KEY: "k", SESSION_TTL: "604800", TEST_MODE: "1",
  PHONG: { idFromName: (n) => n, get: () => ({ fetch: async () => new Response("{}") }) },
  ASSETS: { fetch: async () => new Response("", { status: 404 }) } };
const phien = {};
async function goi(who, ph, duong, body) {
  const res = await mod.default.fetch(new Request("https://t" + duong, { method: ph,
    headers: { "Content-Type": "application/json", ...(phien[who] ? { Cookie: phien[who] } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body) }), env);
  const sc = res.headers.get("Set-Cookie"); if (sc) phien[who] = sc.split(";")[0];
  return { status: res.status, j: await res.json().catch(() => null) };
}
const HERO = (n, bag = []) => ({ name: n, lvl: 30, exp: 0, series: 0, sex: "m",
  start: { str: 35, dex: 25, vit: 25, eng: 15 }, gold: 0, xu: 0, bag, equip: {}, skills: {}, attr: {}, viTri: { z: 19, x: 100, y: 100 } });
const uid = {};
async function tao(who, ten, bag = []) {
  assert.equal((await goi(who, "POST", "/api/dang-ky", { ten, mk: "secret123" })).status, 200);
  assert.equal((await goi(who, "POST", "/api/nv/0", { hero: HERO(ten, bag) })).status, 200);
  uid[who] = (await db.prepare("SELECT id FROM users WHERE ten = ?").bind(ten).first()).id;
}
const doc = async (who) => JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(uid[who]).first()).data);

const bagA = [
  { u: 101, k: "ms:101", n: 2 },
  { u: 102, k: "ms:102", n: 1, kbh: 1 },
  { u: 103, k: "ms:103", n: 1, het: Date.now() + 86400000 },
  { u: 104, k: "ms:104", n: 1, het: 0 },
  { u: 105, k: "ms:105", n: 1 },
];
await tao("a", "cho_cam", bagA);
const bag0 = (await doc("a")).bag;
const soLuong = (u) => bag0.find((b) => Number(b.u) === u).n;

// --- Chợ: đăng bán ---
const rKbh = await goi("a", "POST", "/api/cho", { o: 0, viec: "dinhGia", u: 102, n: 1, gia: 100 });
assert.equal(rKbh.status, 409, "đăng bán món kbh phải bị chặn");
assert.equal(rKbh.j.loi, "Vật phẩm này không thể chuyển nhượng");
const rHet = await goi("a", "POST", "/api/cho", { o: 0, viec: "dinhGia", u: 103, n: 1, gia: 100 });
assert.equal(rHet.status, 409, "đăng bán món có hạn phải bị chặn");
assert.equal(rHet.j.loi, "Vật phẩm này không thể chuyển nhượng");
const bagSau = (await doc("a")).bag;
assert.equal(bagSau.find((b) => Number(b.u) === 102).n, soLuong(102), "409 không được trừ món kbh");
assert.equal(bagSau.find((b) => Number(b.u) === 103).n, soLuong(103), "409 không được trừ món có hạn");
for (const u of [101, 104, 105]) {
  const r = await goi("a", "POST", "/api/cho", { o: 0, viec: "dinhGia", u, n: 1, gia: 100 });
  assert.equal(r.status, 200, "món hợp lệ phải đăng được (u=" + u + "): " + JSON.stringify(r.j));
}
assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM cho WHERE u IN (102,103)").first()).n, 0, "không được tạo tin cho món cấm");
console.log("PASS /api/cho chặn món het/kbh, món thường (kể cả het=0) vẫn đăng được");

// --- Tin chợ đăng trước bản vá: chứa món cấm vẫn không mua được ---
await tao("b", "cho_sell", []);
const themTin = (u, k, item) => db.prepare("INSERT INTO cho (user_id, ten, u, n, k, gia, item) VALUES (?,?,?,?,?,?,?)")
  .bind(uid.b, "ChoSell", u, 1, k, 10, item).run();
await themTin(301, "ms:301", JSON.stringify({ u: 301, k: "ms:301", n: 1, kbh: 1 }));
await themTin(302, "ms:302", JSON.stringify({ u: 302, k: "ms:302", n: 1, het: Date.now() + 86400000 }));
// Cấp đủ vàng cho người mua để chắc chắn 409 đến từ policy, không phải "không đủ vàng".
{
  const h = await doc("a"); h.gold = 50000;
  await db.prepare("UPDATE characters SET data = ?, ver = ver + 1 WHERE user_id = ? AND slot = 0").bind(JSON.stringify(h), uid.a).run();
}
const goldBan0 = (await doc("b")).gold;
for (const u of [301, 302]) {
  const tin = await db.prepare("SELECT id FROM cho WHERE u = ?").bind(u).first();
  const bagTruoc = (await doc("a")).bag.length;
  const gold0 = (await doc("a")).gold;
  const r = await goi("a", "POST", "/api/cho", { o: 0, viec: "mua", id: tin.id });
  assert.equal(r.status, 409, "mua tin cũ chứa món cấm phải bị chặn (u=" + u + ")");
  assert.equal(r.j.loi, "Tin bán chứa vật phẩm không thể chuyển nhượng");
  assert.equal((await doc("a")).gold, gold0, "không bị trừ vàng");
  assert.equal((await doc("a")).bag.length, bagTruoc, "không nhận món cấm");
  assert.equal((await doc("b")).gold, goldBan0, "người bán không được cộng vàng");
  assert.ok(await db.prepare("SELECT id FROM cho WHERE id = ?").bind(tin.id).first(), "tin vẫn còn cho người bán thu hồi");
}
console.log("PASS /api/cho không bán được tin cũ chứa het/kbh");

// --- Giao dịch tay qua API: đặt món cấm bị 409, túi không đổi ---
await tao("c", "cho_trade", []);
const xin = await goi("a", "POST", "/api/giao-dich", { o: 0, viec: "xin", ten: "cho_trade" });
assert.equal(xin.status, 200, JSON.stringify(xin.j));
const ph = await db.prepare("SELECT id, rev FROM giao_dich WHERE a_user = ? ORDER BY id DESC LIMIT 1").bind(uid.a).first();
for (const u of [102, 103]) {
  const truoc = (await doc("a")).bag.find((b) => Number(b.u) === u).n;
  const r = await goi("a", "POST", "/api/giao-dich", { o: 0, viec: "dat", u, n: 1, id: ph.id, rev: ph.rev });
  assert.equal(r.status, 409, "đặt món cấm vào giao dịch phải 409 (u=" + u + ")");
  assert.equal(r.j.loi, "Vật phẩm này không thể chuyển nhượng");
  assert.equal((await doc("a")).bag.find((b) => Number(b.u) === u).n, truoc, "túi không đổi khi 409");
}
console.log("PASS /api/giao-dich 409 cho món kbh/het, túi không đổi");

// --- Vứt xuống đất cũng là chuyển nhượng: chặn món cấm ---
const rVutDay = await goi("a", "POST", "/api/do", { o: 0, act: "dat", u: 102, z: 19, x: 100, y: 100 });
assert.equal(rVutDay.status, 409, "vứt món kbh xuống đất phải bị chặn");
assert.ok((await doc("a")).bag.some((b) => Number(b.u) === 102), "món cấm vẫn nằm trong túi");
console.log("PASS /api/do chặn vứt món cấm xuống đất");

// --- Món cấm đã nằm trên đất từ trước: bị dọn, không nhặt được ---
const { groundDB } = await import("../src/dat-ben.js");
const gdb = await groundDB(env);
await gdb.prepare("INSERT INTO ground_items(id, zone, item, expires) VALUES (?,?,?,?)")
  .bind("gcam1", 19, JSON.stringify({ g: "gcam1", k: "ms:102", n: 1, kbh: 1, z: 19 }), Date.now() + 300000).run();
const truocNhat = (await doc("a")).bag;
const rNhat = await goi("a", "POST", "/api/nhip", { o: 0, s: { z: 19, x: 100, y: 100 }, nhat: ["gcam1"] });
assert.equal(rNhat.status, 200);
assert.equal(await gdb.prepare("SELECT id FROM ground_items WHERE id = ?").bind("gcam1").first(), null, "món cấm trên đất bị xoá");
assert.equal((await doc("a")).bag.length, truocNhat.length, "không có món nào được nhặt thêm");
console.log("PASS nhịp dọn món cấm trên đất, không cho nhặt");
