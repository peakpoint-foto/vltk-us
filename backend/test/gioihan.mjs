import {vdJoin,vdPacket} from './vd-fixture-packets.mjs';
// Kiểm tra giới hạn chống gian lận: node --import ./register.mjs gioihan.mjs
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { makeDB } from "./d1shim.mjs";
import EXP_TABLE from "../src/exp-table.json" with { type: "json" };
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
const hero = (ten, lvl = 30) => ({ name: ten, lvl, exp: 0, gold: 1000, xu: 0, bag: [], equip: {}, skills: {}, attr: {}, viTri: { z: 11, x: 1, y: 1 } });
import { killCanThiet as kc } from "../src/gioihan.js";
const tongExp = (h) => h.exp + EXP_TABLE.slice(0, h.lvl - 1).reduce((a, v) => a + v, 0);
const luu = async (ten) => JSON.parse((await db.prepare("SELECT c.data FROM characters c JOIN users u ON u.id=c.user_id WHERE u.ten=?").bind(ten).first()).data);
const nkSo = async (loai) => (await db.prepare("SELECT COUNT(*) n FROM nhat_ky WHERE viec=?").bind("canh-bao:" + loai).first()).n;
let ok = 0; const kiem = (ten, f) => f().then(() => { ok++; console.log("  ok  " + ten); }, (e) => { console.log("  LOI " + ten + ": " + e.message); process.exitCode = 1; });

for (const t of ["tn1", "tn2", "tn3"]) { await goi(t, "POST", "/api/dang-ky", { ten: t + "xx", mk: "secret123" }); await goi(t, "POST", "/api/nv/0", { hero: hero("H" + t) }); }
await db.prepare("UPDATE users SET admin=1 WHERE ten='tn3xx'").run();

await kiem("nhip: kill giả 200 liên tiếp bị cắt về giới hạn", async () => {
  const k = Array.from({ length: 200 }, () => [11, 1, 30, 0, 0, 1, 1]);
  const r1 = await goi("tn1", "POST", "/api/nhip", { o: 0, s: { z: 11, x: 1, y: 1 }, k });   // lần đầu: 30 + 5*30 = 180 (+ cắt theo ngân sách sát thương PvE)
  const a = await luu("tn1xx"); const e1 = a.exp + EXP_TABLE.slice(29, 29 + (a.lvl - 30)).reduce((s, v) => s + v, 0);
  await goi("tn1", "POST", "/api/nhip", { o: 0, s: { z: 11, x: 1, y: 1 }, k });   // ngay sau: chỉ ~30
  const b = await luu("tn1xx"); const e2 = b.exp + EXP_TABLE.slice(29, 29 + (b.lvl - 30)).reduce((s, v) => s + v, 0);
  const mot = Math.round(EXP_TABLE[29] / kc(30));
  const giu1 = 180 - ((r1.j.nhipBo && r1.j.nhipBo.mau) || 0);   // số kill được nhận sau khi máy chủ cắt theo ngân sách
  assert.ok(Math.abs(e1 - giu1 * mot) < 180 * 60, `lần 1 ${giu1} kill, exp=${e1}`);
  assert.ok(e2 - e1 < 40 * mot * 1.6, `lần 2 chỉ ~30 kill, tăng=${e2 - e1}`);
  assert.ok((await nkSo("nhip-kill")) >= 1, "có ghi nhat_ky");
});
await kiem("nhip: cấp quái giả 999 chỉ tính tối đa cấp nhân vật + 10", async () => {
  const truoc = await luu("tn2xx");
  await goi("tn2", "POST", "/api/nhip", { o: 0, s: { z: 11, x: 1, y: 1 }, k: [[11, 1, 999, 0, 0, 1, 1]] });
  const sau = await luu("tn2xx");
  assert.equal(sau.exp - truoc.exp, Math.round(EXP_TABLE[39] / kc(40)));
});
await kiem("nhip: kill hệ số cao (kind 3) vượt tỉ lệ bị tính như quái thường", async () => {
  const truoc = await luu("tn2xx");
  const k = Array.from({ length: 30 }, () => [11, 1, truoc.lvl, 3, 0, 1, 1]);
  await goi("tn2", "POST", "/api/nhip", { o: 0, s: { z: 11, x: 1, y: 1 }, k });
  const sau = await luu("tn2xx"); const tang = tongExp(sau) - tongExp(truoc);
  const choPhep = 30 + 5 * 0;                         // nhịp ngay sau nhịp trước (~0 s) -> 30 kill
  const dacBiet = Math.floor(3 + 0.25 * choPhep), mot = EXP_TABLE[truoc.lvl - 1] / kc(truoc.lvl);
  const toiDa = (dacBiet * 8 + (30 - dacBiet)) * mot * 1.3 + 100, khongGioiHan = 30 * 8 * mot * 0.9;
  assert.ok(tang <= toiDa && tang < khongGioiHan, `tăng ${Math.round(tang)}, tối đa ${Math.round(toiDa)}, không giới hạn ${Math.round(khongGioiHan)}`);
});
await kiem("PUT: nâng cấp giả 30 -> 150 bị chặn, trả kep, giữ cấp cũ", async () => {
  const r = await goi("tn1", "PUT", "/api/nv/0", { hero: { ...hero("Htn1", 150), exp: 5 } });
  assert.equal(r.status, 200); assert.ok(r.j.kep, "có kep");
  assert.ok((await luu("tn1xx")).lvl < 60);
  assert.ok((await nkSo("luu-lvl")) >= 1);
});
await kiem("PUT: cấp/EXP do máy chủ giữ — client tự tăng +3 cấp cũng bị bỏ, trả kep (kiểm phát hành 11/11)", async () => {
  const cu = await luu("tn2xx");
  const r = await goi("tn2", "PUT", "/api/nv/0", { hero: { ...cu, lvl: cu.lvl + 3, exp: 7 } });
  assert.ok(r.j.kep, "có kep"); assert.equal((await luu("tn2xx")).lvl, cu.lvl);
});
await kiem("PUT: giữ dấu thời gian srv do máy chủ lưu", async () => {
  const cu = await luu("tn2xx"); assert.ok(cu.srv && cu.srv.nk);
  await goi("tn2", "PUT", "/api/nv/0", { hero: { ...cu, srv: { nk: 1 } } });
  assert.equal((await luu("tn2xx")).srv.nk, cu.srv.nk);
});
await kiem("PUT: tài khoản quản trị không bị giới hạn", async () => {
  const r = await goi("tn3", "PUT", "/api/nv/0", { hero: { ...hero("Htn3", 150) } });
  assert.ok(!r.j.kep); assert.equal((await luu("tn3xx")).lvl, 150);
});
await kiem("Viêm Đế: sát thương giả 1e12 bị cắt theo máu mục tiêu và tốc độ", async () => {
  const p = new mod.Phong({}, env); const sock = { ten: "A", uid: 1, zone: 853, phong: null, ws: { send() {} } }; p.socks.add(sock);
  p.phongVDcua = async () => ({ khoa: "vd-853", bd: Date.now()-10000 }); await p.vaoPhongVD(sock,vdJoin(sock)); const ph = sock.phong; ph.sinh=Date.now()-1; const q = ph.q[0]; const uid = q[0], hpMax = q[5]; // active-wave fixture, not a preparation-time rejection
  p.satThuongVD(sock,vdPacket(sock,{ s: 1, d: [[uid, 1e12]] }));
  const mat = hpMax - ph.hp.get(uid);
  assert.ok(mat > 0 && mat <= Math.max(100000, hpMax * 0.25) + 1, `mất ${mat}`);
  for (let i = 0; i < 10; i++) p.satThuongVD(sock,vdPacket(sock,{ s: 2 + i, d: ph.q.map((r) => [r[0], 1e12]) }));
  const tong = ph.q.reduce((s, r) => s + (r[5] - ph.hp.get(r[0])), 0);
  assert.ok(tong <= 3_000_000 + 1_500_000 * 0.5, `tổng ${tong} (bung no 3M)`);
  for (const [, v] of p.phongVD) if (v.dangChay) clearInterval(v.dangChay);
});
console.log(process.exitCode ? "CÓ LỖI" : `tất cả ${ok} kiểm tra đạt`);
process.exit(process.exitCode || 0);
