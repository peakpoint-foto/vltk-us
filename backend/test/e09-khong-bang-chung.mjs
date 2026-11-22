// E09 — nhịp legacy không được mint thưởng khi không có bằng chứng sát thương.
//   node --import ./register.mjs e09-khong-bang-chung.mjs
//
// Tái hiện đúng probe E09 (bãi 19 / quái 11 / cấp 30): 0 actor, 0 đòn, vẫn +195 EXP +118 ngân lượng.
// Điều kiện đóng: (1) không đòn + không khai sát thương -> bỏ kill;
//                  (2) có `hit` đủ máu                        -> nhận thưởng;
//                  (3) client chỉ tự khai `k[9]` (candidate-2)  -> BỎ, không thưởng;
//                  (4) đòn ở nhịp trước, kill ở nhịp sau      -> vẫn nhận, nhưng sổ bị trừ.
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

const HERO = { name: "E09", lvl: 30, exp: 0, series: 0, sex: "m", start: { str: 35, dex: 25, vit: 25, eng: 15 }, gold: 0, xu: 0, bag: [], equip: {}, skills: {}, attr: {}, viTri: { z: 19, x: 100, y: 100 } };
await goi("POST", "/api/dang-ky", { ten: "e09_legacy", mk: "secret123" });
await goi("POST", "/api/nv/0", { hero: HERO });

const uid = (await db.prepare("SELECT id FROM users WHERE ten = 'e09_legacy'").first()).id;
const doc = async () => JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(uid).first()).data);
const luu = async (h) => db.prepare("UPDATE characters SET data = ?, ver = ver + 1 WHERE user_id = ? AND slot = 0").bind(JSON.stringify(h), uid).run();
async function moi() {
  const h = await doc();
  h.lvl = 30; h.exp = 0; h.gold = 0; h.bag = []; h.dat = []; delete h.srv;
  h.viTri = { z: 19, x: 100, y: 100 };
  await luu(h);
  return h;
}

let ok = 0;
const kiem = async (ten, f) => {
  try { await f(); ok++; console.log("PASS " + ten); }
  catch (e) { console.log("FAIL " + ten + " — " + e.message); process.exitCode = 1; }
};

const V = { z: 19, x: 100, y: 100 };
// [bãi, mã quái, cấp, loại, hệ, x, y] — quái 11 bãi 19: 420 máu theo bảng máy chủ
const KILL = [19, 11, 30, 0, 0, 100, 100];

await kiem("E09: kill không đòn, không khai sát thương -> 0 EXP, 0 ngân lượng, 0 đồ rơi", async () => {
  await moi();
  const r = await goi("POST", "/api/nhip", { o: 0, s: V, k: [KILL] });
  assert.equal(r.status, 200);
  assert.equal(r.j.nhipBo.mau, 1, "kill phải bị bỏ vì thiếu bằng chứng sát thương");
  assert.equal(r.j.tui?.exp ?? 0, 0, "EXP không được tăng");
  assert.equal(r.j.tui?.gold ?? 0, 0, "ngân lượng không được tăng");
  assert.equal((r.j.dat || []).length, 0, "không được rơi đồ");
  const after = await doc();
  assert.equal(after.exp || 0, 0);
  assert.equal(after.gold || 0, 0);
  assert.equal((after.dat || []).length, 0);
});

await kiem("E09: kill khai bãi khác vẫn bị bỏ (không dùng kill để đổi bãi)", async () => {
  await moi();
  const r = await goi("POST", "/api/nhip", { o: 0, s: V, k: [[2, 11, 30, 0, 0, 100, 100]] });
  assert.equal(r.status, 200);
  assert.equal(r.j.tui?.exp ?? 0, 0);
});

await kiem("Hợp lệ: 80 đòn vào quái 11 -> kill được nhận thưởng", async () => {
  await moi();
  const hit = Array.from({ length: 80 }, () => [11, 0, 0]);
  const r = await goi("POST", "/api/nhip", { o: 0, s: V, k: [KILL], hit });
  assert.equal(r.status, 200);
  assert.equal(r.j.nhipBo.mau, 0, "kill hợp lệ không được bị bỏ");
  assert.ok((r.j.tui?.exp ?? 0) > 0, "EXP phải tăng khi có bằng chứng sát thương");
});

await kiem("F1: chỉ tự khai k[9] đủ máu (không có hit) -> BỎ kill, không thưởng", async () => {
  await moi();
  // k[8]=hpMax 420, k[9]=tổng sát thương 430: trước candidate-2 vẫn mint thưởng
  const k = [19, 11, 30, 0, 0, 100, 100, 0, 420, 430, 0, 0];
  const r = await goi("POST", "/api/nhip", { o: 0, s: V, k: [k] });
  assert.equal(r.status, 200);
  assert.equal(r.j.nhipBo.mau, 1, "k[9] tự khai không phải bằng chứng");
  assert.equal(r.j.tui?.exp ?? 0, 0);
  assert.equal(r.j.tui?.gold ?? 0, 0);
});

await kiem("F1: bot gửi 30 nhịp dồn dập x10 kill k[9] tự khai -> 0 thưởng", async () => {
  await moi();
  const k = [19, 11, 30, 0, 0, 100, 100, 0, 420, 430, 0, 0];
  for (let i = 0; i < 30; i++) await goi("POST", "/api/nhip", { o: 0, s: V, k: Array.from({ length: 10 }, () => k) });
  const h = await doc();
  assert.equal(h.exp || 0, 0); assert.equal(h.gold || 0, 0); assert.equal((h.dat || []).length, 0);
});

await kiem("F1: hit tự khai 300 đòn/nhịp x 60 nhịp dồn dập -> sổ sát thương bị kẹp theo ngân sách thời gian thật", async () => {
  await moi();
  const hit = Array.from({ length: 300 }, () => [11, 1, 1]);
  await goi("POST", "/api/nhip", { o: 0, s: V, hit });
  const dmg1 = Number((await doc()).srv?.dmg?.["11"]) || 0;
  for (let i = 0; i < 29; i++) await goi("POST", "/api/nhip", { o: 0, s: V, hit });
  const dmg30 = Number((await doc()).srv?.dmg?.["11"]) || 0;
  for (let i = 0; i < 30; i++) await goi("POST", "/api/nhip", { o: 0, s: V, hit });
  const dmg60 = Number((await doc()).srv?.dmg?.["11"]) || 0;
  assert.ok(dmg1 > 0, "nhịp đầu phải có sổ");
  assert.ok(dmg30 <= dmg1 * 10, `30 nhịp dồn dập phải bị kẹp (không phải 30x): ${dmg30} so với nhịp đầu ${dmg1}`);
  assert.ok(dmg60 <= dmg30 * 1.05, `thùng đã cạn, 30 nhịp nữa gần như không thêm: ${dmg30} -> ${dmg60}`);
});

await kiem("F1: kill hợp lệ có hit, 30 nhịp dồn dập -> tổng thưởng bị kẹp bởi thùng kill (≈killNen kill, không phải 300)", async () => {
  await moi();
  const hit = Array.from({ length: 150 }, () => [11, 0, 0]);
  await goi("POST", "/api/nhip", { o: 0, s: V, k: [KILL], hit });
  const e1 = (await doc()).exp || 0;                       // EXP của đúng 1 kill hợp lệ
  assert.ok(e1 > 0, "kill tham chiếu phải có EXP");
  await moi();
  for (let i = 0; i < 30; i++) await goi("POST", "/api/nhip", { o: 0, s: V, k: Array.from({ length: 10 }, () => KILL), hit });
  const h = await doc();
  assert.equal(h.lvl, 30, "không được lên cấp bằng nhịp dồn dập");
  assert.ok((h.exp || 0) <= e1 * 40, `EXP ${h.exp} vượt ~40 kill (${e1}/kill): thùng kill không có tác dụng`);
});

await kiem("Đòn ở nhịp trước, kill ở nhịp sau: vẫn nhận nhưng sổ sát thương bị trừ", async () => {
  await moi();
  const hit = Array.from({ length: 80 }, () => [11, 0, 0]);
  const r1 = await goi("POST", "/api/nhip", { o: 0, s: V, hit });
  assert.equal(r1.status, 200);
  const h = await doc();
  const soTruoc = Number(h.srv?.dmg?.["11"]) || 0;
  assert.ok(soTruoc >= 420, "sổ phải có ít nhất 1 con máu: " + soTruoc);
  const r2 = await goi("POST", "/api/nhip", { o: 0, s: V, k: [KILL] });
  assert.equal(r2.status, 200);
  assert.equal(r2.j.nhipBo.mau, 0, "sổ còn máu thì kill phải được nhận");
  const h2 = await doc();
  assert.ok((Number(h2.srv?.dmg?.["11"]) || 0) < soTruoc, "sổ phải bị trừ sau kill");
});

const failed = 8 - ok;
console.log(`${ok} passed; ${failed} failed`);
if (failed) process.exitCode = 1;
