// Số đỏ Nhận thưởng (`ntc`) + báo mốc giờ online (`onlBao`) qua /api/nhip (17/11/2026).
//   node --import ./backend/test/register.mjs backend/test/ntc-onl.mjs
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { makeDB } from "./d1shim.mjs";
import { datCongTac } from "../src/congtac.js";
import { ymdVN } from "../src/gio.js";
import { thuongCho, tichLuyOnl, baoMocOnl } from "../src/thuong-cho.js";

const mod = await import("../src/index.js");
const db = makeDB(fileURLToPath(new URL("../schema.sql", import.meta.url)));
const env = {REALM_COMPAT:'1', DB: db, SESSION_KEY: "k", SESSION_TTL: "604800", TEST_MODE: "1", QUAN_TRI_DEVTOOL: "1",
  PHONG: { idFromName: (n) => n, get: () => ({ fetch: async () => new Response("{}") }) },
  ASSETS: { fetch: async () => new Response("", { status: 404 }) } };
for (const t of ["thuong-dn", "thuong-online", "thuong-cap", "phuc-duyen"]) await datCongTac(env, t, true);
const jar = {};
async function goi(ph, duong, body) {
  const res = await mod.default.fetch(new Request("https://t" + duong, { method: ph, headers: { "Content-Type": "application/json", ...(jar.a ? { Cookie: jar.a } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) }), env);
  const sc = res.headers.get("Set-Cookie"); if (sc) jar.a = sc.split(";")[0];
  return { status: res.status, j: await res.json().catch(() => null) };
}
const HERO = { name: "Thuong", lvl: 30, exp: 0, series: 0, sex: "m", start: { str: 35, dex: 25, vit: 25, eng: 15 }, gold: 0, xu: 0, bag: [], equip: {}, skills: {}, attr: {}, viTri: { z: 19, x: 100, y: 100 } };
await goi("POST", "/api/dang-ky", { ten: "thuong1", mk: "secret123" });
await goi("POST", "/api/nv/0", { hero: HERO });
const uid = (await db.prepare("SELECT id FROM users WHERE ten = 'thuong1'").first()).id;
const doc = async () => JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(uid).first()).data);
const luu = async (h) => db.prepare("UPDATE characters SET data = ?, ver = ver + 1 WHERE user_id = ? AND slot = 0").bind(JSON.stringify(h), uid).run();
const dat = async (lvl, srv = {}) => { const h = await doc(); Object.assign(h, { lvl, exp: 0, bag: [], dat: [], viTri: { z: 19, x: 100, y: 100 }, srv }); await luu(h); };
const V = { z: 19, x: 100, y: 100 };
const nhip = (nk) => goi("POST", "/api/nhip", { o: 0, s: V });
let ok = 0;
const kiem = async (ten, f) => { try { await f(); ok++; console.log("PASS " + ten); } catch (e) { console.log("FAIL " + ten + " — " + e.message + "\n" + e.stack.split("\n").slice(1, 3).join("\n")); process.exitCode = 1; } };

await kiem("tài khoản mới, cấp 30: có 'dn' (đăng nhập 42 ngày), chưa có mốc cấp / online / phúc duyên", async () => {
  await dat(30); const r = await nhip(); assert.equal(r.status, 200);
  assert.deepEqual(r.j.ntc, ["dn"]); assert.equal(r.j.onlBao, undefined);
});
await kiem("nhận thưởng đăng nhập hôm nay → 'dn' hết", async () => {
  const r = await goi("POST", "/api/thuong-dn", { o: 0, nhan: 1 }); assert.equal(r.status, 200, JSON.stringify(r.j));
  await dat(30); assert.deepEqual((await nhip()).j.ntc, []);
});
await kiem("đủ cấp mốc thưởng → 'cap'; nhận hết mốc đã đủ → hết", async () => {
  await dat(60); const r = await nhip(); assert.deepEqual(r.j.ntc, ["cap"]);
  const ds = (await goi("POST", "/api/thuong-cap", { o: 0, viec: "xem" })).j.ds; const duMoc = ds.filter((m) => m.duCap).map((m) => m.cap); assert.ok(duMoc.length >= 1);
  for (const cap of duMoc) { const x = await goi("POST", "/api/thuong-cap", { o: 0, viec: "nhan", cap }); assert.equal(x.status, 200, JSON.stringify(x.j)); }
  assert.deepEqual((await nhip()).j.ntc, []);
});
await kiem("online: vừa đủ 1 giờ → onlBao đúng một lần + 'onl'; nhận thưởng → hết", async () => {
  const hom = ymdVN();
  await dat(150, { onl: { ng: hom, s: 3595, nhan: 0, da: 0 }, nk: Date.now() - 10000 });
  let r = await nhip(); assert.equal(r.status, 200);
  assert.equal(r.j.onlBao.length, 1); assert.match(r.j.onlBao[0], /Online nhận thưởng.*1 giờ.*lần 1\/6/); assert.ok(r.j.ntc.includes("onl"));
  const h = await doc(); h.srv.nk = Date.now() - 10000; await luu(h);
  r = await nhip(); assert.equal(r.j.onlBao, undefined, "chỉ báo lúc bước qua mốc"); assert.ok(r.j.ntc.includes("onl"));
  const x = await goi("POST", "/api/thuong-online", { o: 0, viec: "nhan" }); assert.equal(x.status, 200, JSON.stringify(x.j));
  const h2 = await doc(); h2.srv.nk = Date.now() - 10000; await luu(h2);
  assert.ok(!(await nhip()).j.ntc.includes("onl"));
});
await kiem("online: dưới cấp 150 hoặc hết 6 lần/ngày thì không báo", async () => {
  const hom = ymdVN();
  const h = {}; const g = { lvl: 100, srv: { onl: { ng: hom, s: 3600, nhan: 0, da: 0 } } };
  assert.deepEqual(baoMocOnl(g, 3590, 3600), []); assert.ok(!thuongCho(g).includes("onl"));
  const g2 = { lvl: 150, srv: { onl: { ng: hom, s: 99999, nhan: 6, da: 0 } } }; assert.deepEqual(baoMocOnl(g2, 3590, 3600), []); assert.ok(!thuongCho(g2).includes("onl"));
  assert.equal(tichLuyOnl({ onl: { ng: hom - 1, s: 9999, da: 0 } }), 0); void h;
});
await kiem("phúc duyên: ≥ 2 giờ hợp lệ → 'pd'", async () => {
  await dat(30, { fy: { s: 7300, ng: 0, ln: 0 } }); assert.ok((await nhip()).j.ntc.includes("pd"));
  await dat(30, { fy: { s: 7000, ng: 0, ln: 0 } }); assert.ok(!(await nhip()).j.ntc.includes("pd"));
});
await kiem("tắt công tắc tính năng → phần thưởng đó không còn trong ntc", async () => {
  await dat(60, { fy: { s: 9000, ng: 0, ln: 0 } }); let n = (await nhip()).j.ntc; assert.ok(n.includes("cap") && n.includes("pd"));
  await datCongTac(env, "thuong-cap", false); await datCongTac(env, "phuc-duyen", false);
  n = (await nhip()).j.ntc; assert.ok(!n.includes("cap") && !n.includes("pd"));
});
console.log(`${ok} passed`);
