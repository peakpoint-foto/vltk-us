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
