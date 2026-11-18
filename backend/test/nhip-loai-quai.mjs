// R2 — /api/nhip không tin loại quái client khai. Bãi công khai ép kind = 0;
// chỉ bản quái riêng / Sát thủ / thuyền / quái chung mới giữ loại đặc biệt.
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { makeDB } from "./d1shim.mjs";
import { loaiQuaiMayChu } from "../src/quai-loai.js";

assert.equal(loaiQuaiMayChu(0), 0);
assert.equal(loaiQuaiMayChu(1), 0, "bãi công khai không có nguồn → thường");
assert.equal(loaiQuaiMayChu(2), 0);
assert.equal(loaiQuaiMayChu(3), 0);
assert.equal(loaiQuaiMayChu(4), 0, "kind 4 ngoài ải → thường");
assert.equal(loaiQuaiMayChu(9), 0);
assert.equal(loaiQuaiMayChu(-1), 0);
assert.equal(loaiQuaiMayChu(2.7), 0, "không phải số nguyên → thường");
assert.equal(loaiQuaiMayChu(4294967297), 0, "không được tràn 32-bit thành 1");
assert.equal(loaiQuaiMayChu("2", { privateEncounter: true }), 2, "chuỗi số nguyên vẫn hiểu");
assert.equal(loaiQuaiMayChu(2, { privateEncounter: true }), 2, "bản quái riêng giữ kind máy chủ ghi");
assert.equal(loaiQuaiMayChu(1, { satThu: true }), 3, "boss nhiệm vụ luôn là sát thủ (không tin nhãn boss)");
assert.equal(loaiQuaiMayChu(3, { satThu: true }), 3);
assert.equal(loaiQuaiMayChu(2, { satThu: true }), 3, "Sát thủ không nhận nhãn tinh anh");
assert.equal(loaiQuaiMayChu(1, { thuyen: true }), 0, "thuyền không có bản ghi sinh boss → thường");
assert.equal(loaiQuaiMayChu(2, { thuyen: true }), 0);
assert.equal(loaiQuaiMayChu(2, { quaiChung: true }), 0, "bản quái chung thưởng qua receipt DO, không qua nhịp");
assert.equal(loaiQuaiMayChu(4, { vuotAi: true }), 4, "kind 4 chỉ trong ải Vượt Ải");
assert.equal(loaiQuaiMayChu(1, { vuotAi: true }), 0, "ải không nhận nhãn boss khác");
console.log("PASS policy loaiQuaiMayChu");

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
const HERO = { name: "NhipLoai", lvl: 30, exp: 0, series: 0, sex: "m", start: { str: 35, dex: 25, vit: 25, eng: 15 }, gold: 0, xu: 0, bag: [], equip: {}, skills: {}, attr: {}, viTri: { z: 19, x: 100, y: 100 } };
await goi("POST", "/api/dang-ky", { ten: "nhip_loai", mk: "secret123" });
await goi("POST", "/api/nv/0", { hero: HERO });
const uid = (await db.prepare("SELECT id FROM users WHERE ten = 'nhip_loai'").first()).id;
const doc = async () => JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(uid).first()).data);
const luu = async (h) => db.prepare("UPDATE characters SET data = ?, ver = ver + 1 WHERE user_id = ? AND slot = 0").bind(JSON.stringify(h), uid).run();
const V = { z: 19, x: 100, y: 100 };

async function nhip(kind) {
  const h = await doc();
  h.lvl = 30; h.exp = 0; h.gold = 0; h.bag = []; h.dat = []; delete h.srv;
  h.viTri = { z: 19, x: 100, y: 100 };
  await luu(h);
  const r0 = Math.random;
  Math.random = () => 0.99; // tắt rơi ngẫu nhiên để so sánh EXP
  try {
    const hit = Array.from({ length: 80 }, () => [11, 0, 0]);
    const r = await goi("POST", "/api/nhip", { o: 0, s: V, hit, k: [[19, 11, 30, kind, 0, 100, 100]] });
    assert.equal(r.status, 200, JSON.stringify(r.j));
    const sau = await doc();
    return { r, exp: Number(sau.exp) || 0, gold: Number(sau.gold) || 0, dat: (r.j.dat || []).length, bo: r.j.nhipBo };
  } finally { Math.random = r0; }
}

const goc = await nhip(0);
assert.ok(goc.exp > 0, "kind 0 phải có EXP");
for (const kind of [1, 2, 3]) {
  const kq = await nhip(kind);
  assert.equal(kq.exp, goc.exp, "kind " + kind + " trên bãi công khai phải thưởng như kind 0 (EXP)");
  assert.equal(kq.dat, goc.dat, "kind " + kind + " không được sinh thêm món rơi");
}
console.log("PASS /api/nhip ép kind đặc biệt về 0 trên bãi công khai");

// kind = 0 giữ nguyên hành vi.
const thuong = await nhip(0);
assert.equal(thuong.exp, goc.exp);
console.log("PASS /api/nhip kind 0 giữ nguyên thưởng");

// R2: khai kind khác 0 không được né kiểm máu quái (hpKhai quá nhỏ vẫn bị bỏ).
{
  const h = await doc();
  h.lvl = 30; h.exp = 0; h.gold = 0; h.bag = []; h.dat = []; delete h.srv;
  h.viTri = { z: 19, x: 100, y: 100 };
  await luu(h);
  const hit = Array.from({ length: 80 }, () => [11, 0, 0]);
  const r = await goi("POST", "/api/nhip", { o: 0, s: V, hit, k: [[19, 11, 30, 2, 0, 100, 100, 0, 1]] });
  assert.equal(r.status, 200);
  assert.equal(Number((await doc()).exp) || 0, 0, "khai kind 2 + máu giả không được nhận EXP");
}
console.log("PASS khai kind khác 0 không né kiểm máu quái");

// R2: boss Sát thủ dùng cấp NHIỆM VỤ (stBoss.lv), không dùng cấp client khai.
async function satThu(khai) {
  const h = await doc();
  h.lvl = 100; h.exp = 0; h.bag = []; h.dat = []; h.satThu = { nv: 1 }; delete h.srv;
  h.viTri = { z: 3, x: 1884, y: 1386 };
  await luu(h);
  const r = await goi("POST", "/api/nhip", { o: 0, s: { z: 3, x: 1884, y: 1386 }, k: [[3, 761, khai, 3, 0, 1884, 1386]] });
  assert.equal(r.status, 200, JSON.stringify(r.j));
  return Number((await doc()).exp) || 0;
}
const expA = await satThu(25);
const expB = await satThu(100);
assert.ok(expA > 0, "boss Sát thủ phải có EXP");
assert.equal(expA, expB, "khai cấp 100 không được tăng EXP boss Sát thủ (cấp lấy từ nhiệm vụ)");
console.log("PASS boss Sát thủ: cấp thưởng lấy từ nhiệm vụ, k[2] không đổi EXP");
