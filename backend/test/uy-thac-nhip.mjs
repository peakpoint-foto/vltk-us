// Ủy thác qua /api/nhip + /api/do (17/11/2026): công tắc mặc định tắt, đo tốc độ từ kill được nhận, chốt biên nhận, Bạch Câu Hoàn.
//   node --import ./backend/test/register.mjs backend/test/uy-thac-nhip.mjs
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { makeDB } from "./d1shim.mjs";
import { datCongTac, dsCongTac } from "../src/congtac.js";

const mod = await import("../src/index.js");
const db = makeDB(fileURLToPath(new URL("../schema.sql", import.meta.url)));
const env = {REALM_COMPAT:'1', DB: db, SESSION_KEY: "k", SESSION_TTL: "604800", TEST_MODE: "1", QUAN_TRI_DEVTOOL: "1",
  PHONG: { idFromName: (n) => n, get: () => ({ fetch: async () => new Response("{}") }) },
  ASSETS: { fetch: async () => new Response("", { status: 404 }) } };
const jar = {};
async function goi(ph, duong, body) {
  const res = await mod.default.fetch(new Request("https://t" + duong, { method: ph, headers: { "Content-Type": "application/json", ...(jar.a ? { Cookie: jar.a } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) }), env);
  const sc = res.headers.get("Set-Cookie"); if (sc) jar.a = sc.split(";")[0];
  return { status: res.status, j: await res.json().catch(() => null) };
}
const HERO = { name: "UyThac", lvl: 30, exp: 0, series: 0, sex: "m", start: { str: 35, dex: 25, vit: 25, eng: 15 }, gold: 0, xu: 0, bag: [], equip: {}, skills: {}, attr: {}, viTri: { z: 19, x: 100, y: 100 } };
await goi("POST", "/api/dang-ky", { ten: "uythac1", mk: "secret123" });
await goi("POST", "/api/nv/0", { hero: HERO });
const uid = (await db.prepare("SELECT id FROM users WHERE ten = 'uythac1'").first()).id;
const doc = async () => JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(uid).first()).data);
const luu = async (h) => db.prepare("UPDATE characters SET data = ?, ver = ver + 1 WHERE user_id = ? AND slot = 0").bind(JSON.stringify(h), uid).run();
const moi = async (srv = {}, bag = []) => { const h = await doc(); Object.assign(h, { lvl: 30, exp: 0, gold: 0, bag, dat: [], viTri: { z: 19, x: 100, y: 100 }, srv }); await luu(h); return h; };
const V = { z: 19, x: 100, y: 100, auto: 1 };
let ok = 0;
const kiem = async (ten, f) => { try { await f(); ok++; console.log("PASS " + ten); } catch (e) { console.log("FAIL " + ten + " — " + e.message + "\n" + e.stack.split("\n").slice(1, 3).join("\n")); process.exitCode = 1; } };
const daVang = (gio) => ({ ut: { dang: 1, z: 19, t: Date.now() - gio * 3600e3, toc: { 19: [90, 300] } } });   // đã đo 0,3 kill/giây

await kiem("công tắc 'uy-thac' mặc định TẮT (danh sách công tắc báo tắt)", async () => {
  const d = await dsCongTac(env); const e = d.ds.find((x) => x.ten === "uy-thac");
  assert.ok(e && e.bat === false); assert.ok(d.tat.includes("uy-thac"));
});
await kiem("công tắc tắt: vắng 2 giờ rồi vào lại → không ủy thác, không thưởng", async () => {
  await moi(daVang(2));
  const r = await goi("POST", "/api/nhip", { o: 0, s: V });
  assert.equal(r.status, 200); assert.equal(r.j.uyThac, undefined);
  const h = await doc(); assert.equal(h.exp || 0, 0); assert.equal(h.gold || 0, 0);
});
await datCongTac(env, "uy-thac", true);
await kiem("bật công tắc → hiện bật", async () => { assert.equal((await dsCongTac(env)).ds.find((x) => x.ten === "uy-thac").bat, true); });
await kiem("công tắc bật: vắng 2 giờ khi đang tự đánh ở bãi 19 → biên nhận + thưởng lưu vào nhân vật", async () => {
  await moi(daVang(2));
  const r = await goi("POST", "/api/nhip", { o: 0, s: V });
  assert.equal(r.status, 200); const u = r.j.uyThac; assert.ok(u, JSON.stringify(r.j).slice(0, 300));
  assert.equal(u.baiId, 19); assert.equal(u.giay, 2 * 3600); assert.equal(u.quai, Math.floor(0.3 * 2 * 3600 * 0.3)); assert.equal(u.tiLe, 0.3);
  assert.ok(u.kn > 0 && u.tien > 0); assert.ok(u.vang >= 2 * 3600 - 5);
  const h = await doc(); assert.ok(h.exp > 0 || h.lvl > 30); assert.ok(h.gold >= u.tien); assert.equal(r.j.tui.gold, h.gold);
  assert.equal(h.srv.ut.fr, 2 * 3600); assert.equal(h.srv.ut.dang, 1, "đang tự đánh tiếp ở nhịp này");
  const r2 = await goi("POST", "/api/nhip", { o: 0, s: V }); assert.equal(r2.j.uyThac, undefined, "biên nhận một lần");
});
await kiem("không tự đánh (auto=0) thì vắng không ủy thác", async () => {
  await moi({ ut: { dang: 0, z: 19, t: Date.now() - 3600e3, toc: { 19: [300, 300] } } });
  const r = await goi("POST", "/api/nhip", { o: 0, s: { ...V, auto: 0 } }); assert.equal(r.j.uyThac, undefined);
});
await kiem("vắng quá 2 giờ, chưa có Bạch Câu Hoàn → chỉ 2 giờ, báo thiếu Bạch Câu Hoàn", async () => {
  await moi(daVang(9));
  const r = await goi("POST", "/api/nhip", { o: 0, s: V }); const u = r.j.uyThac;
  assert.equal(u.giay, 2 * 3600); assert.equal(u.thieuBch, 1); assert.equal(u.conGiay, 0);
});
await kiem("chưa đo tốc độ → báo lý do, không thưởng", async () => {
  await moi({ ut: { dang: 1, z: 19, t: Date.now() - 3600e3 } });
  const r = await goi("POST", "/api/nhip", { o: 0, s: V }); assert.equal(r.j.uyThac.khongDo, 1); assert.equal(r.j.uyThac.giay, 0);
  assert.equal((await doc()).exp || 0, 0);
});
await kiem("dùng Bạch Câu Hoàn Đặc Biệt (ms:1157): +4 giờ, trừ 1 viên, hero.bch do máy chủ giữ", async () => {
  await moi({}, [{ u: 5, k: "ms:1157", n: 2 }]);
  const r = await goi("POST", "/api/do", { o: 0, act: "dung", u: 5, k: "ms:1157" });
  assert.equal(r.status, 200, JSON.stringify(r.j)); const h = await doc();
  assert.equal(h.bch, 4 * 3600); assert.equal(h.bag.find((b) => b.k === "ms:1157").n, 1);
  // client không tự cộng giờ qua PUT
  const hh = await doc(); hh.bch = 99 * 3600; await goi("PUT", "/api/nv/0", { hero: hh });
  assert.equal((await doc()).bch, 4 * 3600);
});
await kiem("vắng 6 giờ với 8 giờ BCH: 2 miễn phí + 4 BCH, còn 4 giờ BCH", async () => {
  const h = await moi(daVang(6)); h.bch = 8 * 3600; await luu(h);
  const r = await goi("POST", "/api/nhip", { o: 0, s: V }); const u = r.j.uyThac;
  assert.equal(u.giay, 6 * 3600); assert.equal(u.bch, 4 * 3600); assert.equal((await doc()).bch, 4 * 3600);
});
await kiem("đo tốc độ từ kill máy chủ chấp nhận: nhịp liên tục ghi mẫu bãi 19", async () => {
  const hit = Array.from({ length: 80 }, () => [11, 0, 0]), KILL = [19, 11, 30, 0, 0, 100, 100];
  const h = await moi({ nk: Date.now() - 10000 }); void h;
  const r = await goi("POST", "/api/nhip", { o: 0, s: V, k: [KILL], hit }); assert.equal(r.status, 200); assert.equal(r.j.nhipBo.mau, 0);
  const m = (await doc()).srv.ut.toc["19"]; assert.ok(m && m[0] === 1 && m[1] > 5 && m[1] <= 20, JSON.stringify(m));
  // đánh tay (auto=0) không ghi mẫu
  await moi({ nk: Date.now() - 10000 }); await goi("POST", "/api/nhip", { o: 0, s: { ...V, auto: 0 }, k: [KILL], hit });
  assert.equal(((await doc()).srv.ut || {}).toc, undefined);
});
await kiem("route quan-tri/uy-thac (công cụ thử): xem giờ + thử ủy thác 1 giờ, chỉ quản trị", async () => {
  await moi(daVang(0).ut ? { ut: { toc: { 19: [300, 300] } } } : {});
  let r = await goi("POST", "/api/quan-tri/uy-thac", { o: 0, xem: 1 }); assert.equal(r.status, 403);
  await db.prepare("UPDATE users SET admin = 1 WHERE id = ?").bind(uid).run();
  r = await goi("POST", "/api/quan-tri/uy-thac", { o: 0, xem: 1 }); assert.equal(r.status, 200, JSON.stringify(r.j)); assert.equal(r.j.trangThai.gioNgay, 6); assert.equal(r.j.trangThai.dung, 0);
  r = await goi("POST", "/api/quan-tri/uy-thac", { o: 0, gio: 1, bai: 19, boCap: 1 }); assert.equal(r.status, 200, JSON.stringify(r.j));
  assert.equal(r.j.uyThac.giay, 3600); assert.equal(r.j.trangThai.dung, 3600); assert.equal(r.j.tui.gold, (await doc()).gold);
  r = await goi("POST", "/api/quan-tri/uy-thac", { o: 0, gio: 1, bai: 53 }); assert.equal(r.status, 400);
});
await kiem("chia lô qua /api/nhip: nhịp sau chốt tiếp phần dư, không mất", async () => {
  await moi({ ut: { dang: 1, z: 19, t: Date.now() - 3 * 3600e3, toc: { 19: [400, 100] } } });
  const r1 = await goi("POST", "/api/nhip", { o: 0, s: V });
  const u1 = r1.j.uyThac;
  assert.ok(u1 && u1.quai > 0 && u1.conTiep === 1, JSON.stringify(u1));
  const h1 = await doc();
  assert.ok(h1.srv.ut.du > 0, "phải giữ phần dư sau nhịp đầu");
  const du1 = h1.srv.ut.du;
  const r2 = await goi("POST", "/api/nhip", { o: 0, s: V });
  const u2 = r2.j.uyThac;
  assert.ok(u2 && u2.quai > 0, JSON.stringify(r2.j).slice(0, 300));
  assert.ok((await doc()).srv.ut.du < du1, "nhịp sau phải tiêu bớt phần dư");
});
console.log(`${ok} passed`);
