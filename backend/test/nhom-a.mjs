// Nhóm A (17/11/2026): vòng sáng tân thủ (dưới cấp 100) + tăng ích tổ đội (chỉ bản quái chung).
//   node --import ./backend/test/register.mjs backend/test/nhom-a.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { makeDB } from "./d1shim.mjs";
import { TAN_THU, vongTanThuBat } from "../src/tan-thu-vong.js";
import { TANG_ICH, tangIchTheoN, xoaDemTangIch } from "../src/tang-ich-doi.js";
import { hoiThemMoiGiay } from "../src/tui-hoi.js";
import { svInfo } from "../src/util.js";
import CATALOG from "../src/travel-catalog.json";
import PH from "../src/phong-hoa.json";
import TK from "../src/tong-kim.json";

let n = 0; const pass = (m) => { n++; console.log("PASS", m); };
// ---- vòng sáng tân thủ
assert.deepEqual({ ...TAN_THU, khongO: 0 }, { capDuoi: 100, hoiSinhLuc: 50, hoiNoiLuc: 50, tocChay: 30, khongO: 0 });
const maps = JSON.parse(readFileSync(new URL("../../assets/data/maplist.json", import.meta.url), "utf8")).maps;
const bf = Object.entries(maps).filter(([, v]) => v.type === "Battlefield").map(([k]) => Number(k));
assert.deepEqual([...TAN_THU.khongO].sort((a, b) => a - b), [...new Set([...bf, PH.bai])].sort((a, b) => a - b), "khongO = bản đồ Battlefield của maplist + Phong Hỏa");
for (const z of [TK.bai, CATALOG.signup.z, PH.bai]) assert.ok(TAN_THU.khongO.includes(z), "chiến trường " + z);
const farms = Object.entries(CATALOG.zones).filter(([, e]) => ["chính", "phụ"].includes(e.kind)).map(([k]) => Number(k));
for (const z of farms) assert.ok(!TAN_THU.khongO.includes(z), "bãi luyện công " + z + " có vòng sáng");
pass("vòng sáng tân thủ: khongO = chiến trường (maplist Battlefield, Tống Kim, ghi danh) + Phong Hỏa; 38 bãi luyện công đều có vòng");
assert.ok(vongTanThuBat({ lvl: 99 }, 19) && !vongTanThuBat({ lvl: 100 }, 19) && !vongTanThuBat({ lvl: 10 }, TK.bai) && !vongTanThuBat({ lvl: 10 }, PH.bai) && vongTanThuBat({ lvl: 10 }, 1) && !vongTanThuBat({ lvl: 10 }), "zone không rõ thì không tính");
pass("vòng sáng chỉ dưới cấp 100 và ngoài PK / chiến trường (kể cả thành, thôn)");
assert.equal(hoiThemMoiGiay({ lvl: 10, bag: [] }, { zone: 19 }), 50); assert.equal(hoiThemMoiGiay({ lvl: 10, bag: [{ k: "ms:5131", n: 1 }] }, { zone: 19, tangIchHoi: 16 }), 30 + 50 + 16);
assert.equal(hoiThemMoiGiay({ lvl: 10, bag: [] }, { zone: TK.bai }), 0); assert.equal(hoiThemMoiGiay({ lvl: 120, bag: [] }, { zone: 19 }), 0);
pass("hồi thêm cho phép mỗi giây: vòng 50 + túi 30 + tăng ích đội");
// ---- tăng ích tổ đội
assert.deepEqual(TANG_ICH, { toc: 5, hoi: 2, kn: 5, moc: [2, 4, 6, 8], toiDa: 8 });
assert.deepEqual(tangIchTheoN(1), { n: 1, toc: 0, hoi: 0, kn: 0 }); assert.deepEqual(tangIchTheoN(2), { n: 2, toc: 10, hoi: 4, kn: 5 });
assert.deepEqual(tangIchTheoN(3), { n: 3, toc: 15, hoi: 6, kn: 5 }); assert.deepEqual(tangIchTheoN(4), { n: 4, toc: 20, hoi: 8, kn: 10 });
assert.deepEqual(tangIchTheoN(8), { n: 8, toc: 40, hoi: 16, kn: 20 }); assert.deepEqual(tangIchTheoN(12), tangIchTheoN(8));
pass("tăng ích tổ đội: +5 %/người tốc chạy + tốc đánh (tối đa 40 %), +2 hồi/người, EXP +5 % mỗi mốc 2/4/6/8");
const lu = svInfo({}).luat; assert.equal(lu.tanThu.capDuoi, 100); assert.deepEqual(lu.tangIchDoi.moc, [2, 4, 6, 8]);
pass("luat.tanThu và luat.tangIchDoi gửi cho client");

// ---- qua /api/nhip
const mod = await import("../src/index.js");
const db = makeDB(fileURLToPath(new URL("../schema.sql", import.meta.url)));
const env = { REALM_COMPAT: "1", DB: db, SESSION_KEY: "k", SESSION_TTL: "604800", TEST_MODE: "1",
  PHONG: { idFromName: (x) => x, get: () => ({ fetch: async () => new Response("{}") }) }, ASSETS: { fetch: async () => new Response("", { status: 404 }) } };
const jar = {};
async function goi(ph, duong, body) {
  const res = await mod.default.fetch(new Request("https://t" + duong, { method: ph, headers: { "Content-Type": "application/json", ...(jar.a ? { Cookie: jar.a } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) }), env);
  const sc = res.headers.get("Set-Cookie"); if (sc) jar.a = sc.split(";")[0];
  return { status: res.status, j: await res.json().catch(() => null) };
}
const HERO = { name: "NhomA", lvl: 30, exp: 0, series: 0, sex: "m", start: { str: 35, dex: 25, vit: 25, eng: 15 }, gold: 0, xu: 0, bag: [], equip: {}, skills: {}, attr: {}, viTri: { z: 19, x: 100, y: 100 } };
await goi("POST", "/api/dang-ky", { ten: "nhoma2", mk: "secret123" }); // tài khoản đồng đội (đăng ký trước để cookie cuối là tài khoản 1)
await goi("POST", "/api/dang-ky", { ten: "nhoma1", mk: "secret123" }); await goi("POST", "/api/nv/0", { hero: HERO });
const uid = (await db.prepare("SELECT id FROM users WHERE ten = 'nhoma1'").first()).id;
const doc = async () => JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(uid).first()).data);
const luu = async (h) => db.prepare("UPDATE characters SET data = ?, ver = ver + 1 WHERE user_id = ? AND slot = 0").bind(JSON.stringify(h), uid).run();
const dat = async (lvl, srv = {}) => { const h = await doc(); Object.assign(h, { lvl, exp: 0, gold: 0, bag: [], dat: [], viTri: { z: 19, x: 100, y: 100 }, srv }); await luu(h); };
let ok = 0;
const kiem = async (ten, f) => { try { await f(); ok++; console.log("PASS " + ten); } catch (e) { console.log("FAIL " + ten + " — " + e.message + "\n" + e.stack.split("\n").slice(1, 3).join("\n")); process.exitCode = 1; } };
// hồi máu: mốc 10 máu, 5 giây trước, báo 100 %
const hoi = async (lvl, z) => { await dat(lvl, { mau: { hp: 10, mp: 10, t: Date.now() - 5000 }, nk: Date.now() - 5000 }); const r = await goi("POST", "/api/nhip", { o: 0, s: { z, x: 100, y: 100, hp: 100, mp: 100 } }); assert.equal(r.status, 200); return { r, hp: (await doc()).srv.mau.hp }; };
await kiem("hồi máu: cấp 99 ở bãi luyện công được nới trần 50/giây; cấp 100 bị kẹp về trần chung", async () => {
  const a = await hoi(99, 19), b = await hoi(100, 19);
  assert.ok(a.hp > b.hp, `cấp 99: ${a.hp} phải > cấp 100: ${b.hp}`);
  assert.ok(a.hp - 10 >= 200, `nới ≥ 50×5 = 250 (hp ${a.hp})`);
});
// tăng ích kinh nghiệm: đội 2 người cùng bãi 19 online, bản quái chung do máy chủ ghi (viTri.c)
const KILL = [19, 11, 30, 0, 0, 100, 100], hit = Array.from({ length: 80 }, () => [11, 0, 0]);
const datBan = async (chung) => {
  await dat(30, { nk: Date.now() - 10000 });
  const h = await doc();
  h.viTri = { z: 19, x: 100, y: 100 };
  h.srv = h.srv || {};
  if (chung) { h.viTri.c = 1; h.srv.vt = { ...(h.srv.vt || {}), z: 19, c: 1 }; }
  else { delete h.viTri.c; if (h.srv.vt) delete h.srv.vt.c; }
  await luu(h);
};
const kn = async (chung, guiCo = chung) => {
  await datBan(chung);
  const r = await goi("POST", "/api/nhip", { o: 0, bai: 19, s: { z: 19, x: 100, y: 100, ...(guiCo ? { c: 1 } : {}) }, k: [KILL], hit });
  assert.equal(r.status, 200);
  assert.equal(r.j.nhipBo.mau, 0);
  return (await doc()).exp;
};
await kiem("tăng ích EXP: chưa vào đội → như thường; đội 2 người cùng bãi chung → +5 %; bản riêng → không tăng", async () => {
  xoaDemTangIch(); const co = await kn(true);
  const id2 = (await db.prepare("SELECT id FROM users WHERE ten = 'nhoma2'").first()).id;
  const r = await db.prepare("INSERT INTO doi (chu, ten) VALUES (?, ?)").bind(uid, "nhoma1").run(); const doiId = r.meta.last_row_id;
  await db.prepare("INSERT INTO doi_thanh_vien (doi_id, user_id, ten) VALUES (?,?,?)").bind(doiId, uid, "nhoma1").run();
  await db.prepare("INSERT INTO doi_thanh_vien (doi_id, user_id, ten) VALUES (?,?,?)").bind(doiId, id2, "nhoma2").run();
  for (const u of [uid, id2]) await db.prepare("INSERT OR REPLACE INTO online (user_id, ten, zone, slot, luc, c) VALUES (?,?,?,?,datetime('now'),1)").bind(u, "x", 19, 0).run();
  xoaDemTangIch(); const doi2 = await kn(true); xoaDemTangIch(); const rieng = await kn(false);
  assert.ok(co > 0 && rieng === co, `bản riêng ${rieng} = không đội ${co}`);
  assert.equal(doi2, Math.round(co / 1.0 * 1.05) , `đội 2 người +5 %: ${doi2} vs ${co}`);
});
await kiem("cờ s.c từ client bị bỏ qua: chỉ bản quái máy chủ ghi (viTri.c) mới có tăng ích", async () => {
  xoaDemTangIch(); const nen = await kn(false, false);
  xoaDemTangIch(); const gia = await kn(false, true);
  assert.equal(gia, nen, "bản riêng + gửi c:1 không được cộng EXP");
  const h = await doc();
  assert.ok(!h.viTri.c && !(h.srv.vt && h.srv.vt.c), "client không ghi được viTri.c/srv.vt.c");
  const id2 = (await db.prepare("SELECT id FROM users WHERE ten = 'nhoma2'").first()).id;
  await db.prepare("UPDATE online SET c = 1 WHERE user_id IN (?,?)").bind(uid, id2).run();
  xoaDemTangIch(); const that = await kn(true, false);
  assert.ok(that > nen, `bản chung do máy chủ ghi phải cộng EXP: ${that} vs ${nen}`);
});
await kiem("PUT giả viTri.c cho nhân vật legacy bị bỏ qua (chỉ travel ghi bản quái)", async () => {
  await dat(30, { nk: Date.now() - 10000 });
  const truoc = await doc();
  const hero = JSON.parse(JSON.stringify(truoc));
  hero.viTri = { z: 19, x: 100, y: 100, c: 1 };
  const r = await goi("PUT", "/api/nv/0", { hero });
  assert.equal(r.status, 200);
  const sau = await doc();
  assert.notEqual(Number(sau.viTri && sau.viTri.c) | 0, 1, "client không được đặt viTri.c");
  assert.equal(sau.viTri.z, 19);
});
await kiem("rời bãi bằng nhịp: cờ bản chung bị xoá và không tự khôi phục", async () => {
  await dat(30, { nk: Date.now() - 10000 });
  const h = await doc();
  h.viTri = { z: 19, x: 100, y: 100, c: 1 };
  h.srv = h.srv || {}; h.srv.vt = { z: 19, x: 100, y: 100, c: 1 };
  await luu(h);
  const r1 = await goi("POST", "/api/nhip", { o: 0, bai: 53, s: { z: 53, x: 100, y: 100 } });
  assert.equal(r1.status, 200);
  const ho = await doc();
  assert.equal(Number(ho.srv.vt && ho.srv.vt.c) | 0, 0, "sang bãi khác phải bỏ cờ chung");
  const r2 = await goi("POST", "/api/nhip", { o: 0, bai: 53, s: { z: 53, x: 100, y: 100, c: 1 } });
  assert.equal(r2.status, 200);
  const h2 = await doc();
  assert.equal(Number(h2.srv.vt && h2.srv.vt.c) | 0, 0, "client gửi c:1 không tự khôi phục");
});
await kiem("nhịp mang epoch cũ bị từ chối trước khi ghi (không xoá cờ bản chung)", async () => {
  await dat(30, { nk: Date.now() - 10000 });
  const h = await doc();
  h.lvl = 30;
  h.viTri = { z: 53, x: 100, y: 100, c: 1 };
  h.srv = h.srv || {}; h.srv.travelEpoch = 5; h.srv.vt = { z: 53, x: 100, y: 100, c: 1 };
  await luu(h);
  const r = await goi("POST", "/api/nhip", { o: 0, epoch: 4, s: { z: 19, x: 100, y: 100 } });
  assert.equal(r.status, 409, "phải trả 409");
  assert.equal(r.j && r.j.ma, "travel-stale");
  const sau = await doc();
  assert.equal(sau.viTri.z, 53);
  assert.equal(Number(sau.srv.vt.c) | 0, 1, "cờ bản chung phải còn");
  const ok = await goi("POST", "/api/nhip", { o: 0, epoch: 5, s: { z: 53, x: 100, y: 100 } });
  assert.equal(ok.status, 200);
});
await kiem("presence ghi ngay khi bản quái đổi (không chờ 60 giây)", async () => {
  await dat(30, { nk: Date.now() - 10000 });
  const h = await doc();
  h.viTri = { z: 19, x: 100, y: 100 };
  h.srv = h.srv || {}; delete h.srv.vt;
  await luu(h);
  await goi("POST", "/api/nhip", { o: 0, bai: 19, s: { z: 19, x: 100, y: 100 } });
  let onl = await db.prepare("SELECT c FROM online WHERE user_id = ?").bind(uid).first();
  assert.equal(Number(onl && onl.c) | 0, 0);
  const h2 = await doc();
  h2.viTri = { z: 19, x: 100, y: 100, c: 1 };
  h2.srv = h2.srv || {}; h2.srv.vt = { z: 19, x: 100, y: 100, c: 1 };
  await luu(h2);
  await goi("POST", "/api/nhip", { o: 0, bai: 19, s: { z: 19, x: 100, y: 100 } });
  onl = await db.prepare("SELECT c FROM online WHERE user_id = ?").bind(uid).first();
  assert.equal(Number(onl && onl.c) | 0, 1, "đổi bản quái phải ghi presence ngay");
});
console.log(`\n${n + ok} PASS (${n} đơn vị + ${ok} nhịp)`);
