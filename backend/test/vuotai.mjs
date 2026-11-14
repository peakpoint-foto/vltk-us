// Vượt Ải: máy chủ giữ tiến độ đợt + thưởng khi xong ải — node --import ./register.mjs vuotai.mjs
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { makeDB } from "./d1shim.mjs";
import {registerActivityFixture,activityFixtureIntent} from './activity-fixture-intents.mjs';
const mod = await import("../src/index.js");
const db = makeDB(fileURLToPath(new URL("../schema.sql", import.meta.url)));
const env = { DB: db, SESSION_KEY: "k", SESSION_TTL: "604800", TEST_MODE: "1",
  PHONG: { idFromName: (n) => n, get: () => ({ fetch: async () => new Response("{}") }) },
  ASSETS: { fetch: async () => new Response("", { status: 404 }) } };
const jar = {};
async function goi(ai, phuong, duong, body) {
  if(duong==='/api/vuot-ai'&&['ra','chet'].includes(body?.viec)){const u=await db.prepare("SELECT id FROM users WHERE ten='vax'").first();body=await activityFixtureIntent(db,u.id,body,'va');}
  const res = await mod.default.fetch(new Request("https://t" + duong, { method: phuong, headers: { "Content-Type": "application/json", ...(jar[ai] ? { Cookie: jar[ai] } : {}) }, body: body ? JSON.stringify(body) : undefined }), env);
  const sc = res.headers.get("Set-Cookie"); if (sc) jar[ai] = sc.split(";")[0];
  return { status: res.status, j: await res.json().catch(() => null) };
}
const doc = async () => JSON.parse((await db.prepare("SELECT c.data FROM characters c JOIN users u ON u.id=c.user_id WHERE u.ten='vax'").first()).data);
const ghi = async (h) => db.prepare("UPDATE characters SET data = ? WHERE user_id = (SELECT id FROM users WHERE ten='vax')").bind(JSON.stringify(h)).run();
let ok = 0; const kiem = (ten, f) => Promise.resolve().then(f).then(() => { ok++; console.log("  ok  " + ten); }, (e) => { console.log("  LOI " + ten + ": " + e.message); process.exitCode = 1; });

await goi("a", "POST", "/api/dang-ky", { ten: "vax", mk: "secret123" });
await goi("a", "POST", "/api/nv/0", { hero: { name: "Vax", sex: "m", series: 0 } });
let h = await doc(); h.lvl = 100; h.gold = 100000; await ghi(h);
await registerActivityFixture(db,(await db.prepare("SELECT id FROM users WHERE ten='vax'").first()).id);

await kiem("vào ải: máy chủ đặt hero.va.dang (đợt 1, tổng 28, hẹn giờ xuất quái)", async () => {
  const r = await goi("a", "POST", "/api/vuot-ai", { viec: "vao", o: 0, cap: 2 });
  assert.equal(r.status, 200, JSON.stringify(r.j));
  const s = await doc();
  assert.ok(s.va && s.va.dang, "thiếu va.dang");
  assert.equal(s.va.dang.dot, 1);
  assert.equal(s.va.dang.tong, 28);
  assert.ok(s.va.dang.bd > Date.now(), "phải hẹn giờ xuất quái");
  assert.equal(s.va.dang.ket, 0);
});

await kiem("chưa tới giờ xuất quái thì không cho báo xong đợt; sai số đợt cũng bị từ chối", async () => {
  let s = await doc(); s.va.dang.bd = Date.now() + 60000; await ghi(s);
  assert.equal((await goi("a", "POST", "/api/vuot-ai", { viec: "xongDot", o: 0, dot: 1 })).status, 409, "chưa tới giờ phải 409");
  s = await doc(); s.va.dang.bd = Date.now() - 1000; s.va.dang.xongLuc = 0; await ghi(s);
  assert.equal((await goi("a", "POST", "/api/vuot-ai", { viec: "xongDot", o: 0, dot: 5 })).status, 409, "sai đợt phải 409");
});

await kiem("báo xong đợt: dot +1, không nhảy đợt; chống spam 5 giây", async () => {
  const r = await goi("a", "POST", "/api/vuot-ai", { viec: "xongDot", o: 0, dot: 1 });
  assert.equal(r.status, 200, JSON.stringify(r.j));
  assert.equal(r.j.va.dot, 2);
  const lai = await goi("a", "POST", "/api/vuot-ai", { viec: "xongDot", o: 0, dot: 2 });
  assert.equal(lai.status, 409, "vừa xong đợt trước phải bị chặn (chống spam)");
  const s = await doc();
  assert.equal(s.va.dang.dot, 2, "dot không được nhảy");
});

await kiem("hết đủ 28 đợt: máy chủ đặt ket = 1 (trước đây không có đường nào đặt ket)", async () => {
  let s = await doc();
  for (let d = 2; d <= 28; d++) {
    s = await doc();
    s.va.dang.bd = Date.now() - 1000; s.va.dang.xongLuc = 0;
    await ghi(s);
    const r = await goi("a", "POST", "/api/vuot-ai", { viec: "xongDot", o: 0, dot: d });
    assert.equal(r.status, 200, "dot " + d + ": " + JSON.stringify(r.j));
  }
  s = await doc();
  assert.equal(s.va.dang.ket, 1, "phải đánh dấu xong ải");
  assert.equal(s.va.dang.dot, 28, "đợt cuối giữ nguyên");
});

await kiem("ra sau khi xong ải: nhận EXP theo bậc (xong = 1), ghi sổ vuot_ai", async () => {
  const r = await goi("a", "POST", "/api/vuot-ai", { viec: "ra", o: 0 });
  assert.equal(r.status, 200, JSON.stringify(r.j));
  assert.ok(r.j.vaKq && r.j.vaKq.kn > 0, "phải có thưởng: " + JSON.stringify(r.j));
  const s = await doc();
  assert.equal(s.va.dang, null, "ra phải xoá va.dang");
  const so = await db.prepare("SELECT COUNT(*) AS n FROM vuot_ai WHERE user_id = (SELECT id FROM users WHERE ten='vax')").first();
  assert.ok(so.n >= 1, "phải ghi sổ vuot_ai");
});

console.log(process.exitCode ? "CÓ LỖI" : `tất cả ${ok} kiểm tra đạt`);
process.exit(process.exitCode || 0);
