// R3 — chợ trời và giao dịch tay dùng chung định nghĩa "được chuyển nhượng":
// món có hạn (het) và món khoá bảo hiểm (kbh) không được đăng bán / đem giao dịch.
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { makeDB } from "./d1shim.mjs";
import { duocChuyenNhuong } from "../src/chuyen-nhuong.js";
import { replaceOffer } from "../src/trade-items.js";

assert.equal(duocChuyenNhuong({ k: "ms:1", n: 1 }), true);
assert.equal(duocChuyenNhuong({ k: "ms:1", n: 1, kbh: 1 }), false, "khoá bảo hiểm không chuyển nhượng");
assert.equal(duocChuyenNhuong({ k: "ms:1", n: 1, het: Date.now() + 86400000 }), false, "món có hạn không chuyển nhượng");
assert.equal(duocChuyenNhuong(null), false);
console.log("PASS policy duocChuyenNhuong");

const hero = { bag: [{ u: 9, k: "ms:9", n: 1, kbh: 1 }] };
const doi = replaceOffer(hero, [], [{ u: 9, x: 0, y: 0 }]);
assert.ok(doi.error, "giao dịch tay phải từ chối món khoá bảo hiểm");
console.log("PASS replaceOffer từ chối món khoá bảo hiểm");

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
const bag = [
  { u: 101, k: "ms:101", n: 2 },
  { u: 102, k: "ms:102", n: 1, kbh: 1 },
  { u: 103, k: "ms:103", n: 1, het: Date.now() + 86400000 },
];
await goi("POST", "/api/dang-ky", { ten: "cho_cam", mk: "secret123" });
await goi("POST", "/api/nv/0", { hero: { name: "ChoCam", lvl: 30, exp: 0, series: 0, sex: "m",
  start: { str: 35, dex: 25, vit: 25, eng: 15 }, gold: 0, xu: 0, bag, equip: {}, skills: {}, attr: {}, viTri: { z: 19, x: 100, y: 100 } } });

const rKbh = await goi("POST", "/api/cho", { o: 0, viec: "dinhGia", u: 102, n: 1, gia: 100 });
assert.equal(rKbh.status, 409, "đăng bán món kbh phải bị chặn");
const rHet = await goi("POST", "/api/cho", { o: 0, viec: "dinhGia", u: 103, n: 1, gia: 100 });
assert.equal(rHet.status, 409, "đăng bán món có hạn phải bị chặn");
const rOk = await goi("POST", "/api/cho", { o: 0, viec: "dinhGia", u: 101, n: 1, gia: 100 });
assert.equal(rOk.status, 200, JSON.stringify(rOk.j));
const tin = await db.prepare("SELECT COUNT(*) AS n FROM cho WHERE u = 101").first();
assert.equal(tin.n, 1);
const khongBan = await db.prepare("SELECT COUNT(*) AS n FROM cho WHERE u IN (102,103)").first();
assert.equal(khongBan.n, 0, "không được tạo tin cho món cấm");
console.log("PASS /api/cho chặn món het/kbh, món thường vẫn đăng được");

// --- Tin chợ đăng trước bản vá: chứa món cấm vẫn không mua được ---
const uidCam = (await db.prepare("SELECT id FROM users WHERE ten = 'cho_cam'").first()).id;
await goi("POST", "/api/dang-ky", { ten: "cho_sell", mk: "secret123" });
await goi("POST", "/api/nv/0", { hero: { name: "ChoSell", lvl: 30, exp: 0, series: 0, sex: "m",
  start: { str: 35, dex: 25, vit: 25, eng: 15 }, gold: 0, xu: 0, bag: [], equip: {}, skills: {}, attr: {}, viTri: { z: 19, x: 100, y: 100 } } });
const uidSell = (await db.prepare("SELECT id FROM users WHERE ten = 'cho_sell'").first()).id;
const themTin = (uid, u, k, item) => db.prepare("INSERT INTO cho (user_id, ten, u, n, k, gia, item) VALUES (?,?,?,?,?,?,?)")
  .bind(uid, "ChoSell", u, 1, k, 10, item).run();
await themTin(uidSell, 301, "ms:301", JSON.stringify({ u: 301, k: "ms:301", n: 1, kbh: 1 }));
await themTin(uidSell, 302, "ms:302", JSON.stringify({ u: 302, k: "ms:302", n: 1, het: Date.now() + 86400000 }));
for (const u of [301, 302]) {
  const tin = await db.prepare("SELECT id FROM cho WHERE u = ?").bind(u).first();
  const gold0 = JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(uidCam).first()).data).gold;
  const r = await goi("POST", "/api/cho", { o: 0, viec: "mua", id: tin.id });
  assert.equal(r.status, 409, "mua tin cũ chứa món cấm phải bị chặn (u=" + u + ")");
  const gold1 = JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(uidCam).first()).data).gold;
  assert.equal(gold1, gold0, "không bị trừ vàng");
  assert.ok(await db.prepare("SELECT id FROM cho WHERE id = ?").bind(tin.id).first(), "tin vẫn còn cho người bán thu hồi");
}
console.log("PASS /api/cho không bán được tin cũ chứa het/kbh");

// --- Vứt xuống đất cũng là chuyển nhượng: chặn món cấm ---
const rVutDay = await goi("POST", "/api/do", { o: 0, act: "dat", u: 102, z: 19, x: 100, y: 100 });
assert.equal(rVutDay.status, 409, "vứt món kbh xuống đất phải bị chặn");
const conTrongTui = JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(uidCam).first()).data).bag.some((b) => Number(b.u) === 102);
assert.ok(conTrongTui, "món cấm vẫn nằm trong túi");
console.log("PASS /api/do chặn vứt món cấm xuống đất");

// --- Món cấm đã nằm trên đất từ trước: bị dọn, không nhặt được ---
const { groundDB } = await import("../src/dat-ben.js");
const gdb = await groundDB(env);
await gdb.prepare("INSERT INTO ground_items(id, zone, item, expires) VALUES (?,?,?,?)")
  .bind("gcam1", 19, JSON.stringify({ g: "gcam1", k: "ms:102", n: 1, kbh: 1, z: 19 }), Date.now() + 300000).run();
const truocNhat = JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(uidCam).first()).data).bag;
const rNhat = await goi("POST", "/api/nhip", { o: 0, s: { z: 19, x: 100, y: 100 }, nhat: ["gcam1"] });
assert.equal(rNhat.status, 200);
assert.equal(await gdb.prepare("SELECT id FROM ground_items WHERE id = ?").bind("gcam1").first(), null, "món cấm trên đất bị xoá");
const sauNhat = JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(uidCam).first()).data);
assert.equal(sauNhat.bag.length, truocNhat.length, "không có món nào được nhặt thêm");
console.log("PASS nhịp dọn món cấm trên đất, không cho nhặt");

