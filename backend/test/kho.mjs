// Kho đồ + rương + khoá/mật mã + về thành do máy chủ giữ (Q&A 11/11/2026 "client → máy chủ").
//   node --import ./register.mjs kho.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { makeDB } from "./d1shim.mjs";
const mod = await import("../src/index.js");
const { themMon, khoaMon } = await import("../src/tui.js");
const doc = (rel) => JSON.parse(fs.readFileSync(fileURLToPath(new URL(rel, import.meta.url)), "utf8").replace(/^﻿/, ""));
const DROPS = doc("../src/drops.json"), KTC = doc("../../assets/data/ky-tran-cac.json").items, MS = doc("../../assets/data/mobstats.json");
const db = makeDB(fileURLToPath(new URL("../schema.sql", import.meta.url)));
const env = { DB: db, SESSION_KEY: "k", SESSION_TTL: "604800", TEST_MODE: "1", PHONG: { idFromName: (n) => n, get: () => ({ fetch: async () => new Response("{}") }) }, ASSETS: { fetch: async () => new Response("", { status: 404 }) } };
const jar = {};
async function goi(ai, ph, duong, body) {
  const res = await mod.default.fetch(new Request("https://t" + duong, { method: ph, headers: { "Content-Type": "application/json", ...(jar[ai] ? { Cookie: jar[ai] } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) }), env);
  const sc = res.headers.get("Set-Cookie"); if (sc) jar[ai] = sc.split(";")[0];
  return { status: res.status, j: await res.json().catch(() => null) };
}
let ok = 0;
const kiem = (ten, f) => f().then(() => { ok++; console.log("  ok  " + ten); }, (e) => { console.log("  LOI " + ten + ": " + e.message); process.exitCode = 1; });
const HANG = doc("../src/hang-ban.json").tatCa, CH = doc("../src/cua-hang.json"), shop = CH.shops[0];
const thuoc = HANG.find((k) => k.startsWith("potion:")) || HANG[0];
const vk = { u: 1000001, n: 1, k: "meleeweapon:1" }, vk2 = { u: 1000002, n: 1, k: "meleeweapon:2", d: [["x", 1]] }, vk3 = { u: 1000003, n: 1, k: "meleeweapon:3" };
const hero = { name: "Kho1", lvl: 30, exp: 0, series: 0, sex: "m", start: { str: 35, dex: 25, vit: 25, eng: 15 }, gold: 20000000, xu: 400, bag: [vk, vk2, vk3, { u: 1000004, n: 10, k: thuoc }], equip: {}, skills: {}, attr: { str: 35, dex: 25, vit: 25, eng: 15 }, viTri: { z: shop.bai, x: shop.x, y: shop.y }, pd: { diem: 100 } };
await goi("a", "POST", "/api/dang-ky", { ten: "khotest1", mk: "secret123" });
await goi("a", "POST", "/api/nv/0", { hero });
const lam = (act, o = {}) => goi("a", "POST", "/api/do", { o: 0, act, ...o });
const doc0 = async () => (await goi("a", "GET", "/api/toi")).j;
const { kichO } = await import("../src/luoi.js");
const cell = (list, u) => list.find((b) => b.u === u);

await kiem("túi: mọi món có ô (x, y) hợp lệ sau thao tác đầu; không chồng nhau", async () => {
  const r = await lam("xep", { kho: "tui" }); assert.equal(r.status, 200);
  const bag = r.j.nv.bag; assert.equal(bag.length, 4);
  const seen = new Set();
  for (const b of bag) { assert.ok(Number.isInteger(b.x) && Number.isInteger(b.y), "thiếu ô " + b.u); const [w, h] = kichO(b.k); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const t = (b.x + i) + "," + (b.y + j); assert.ok(!seen.has(t), "chồng ô " + t); seen.add(t); } }
});
await kiem("dat: kéo-thả trong túi đổi ô; ô bị chiếm → 409; ra ngoài lưới → 409 (không bị hiểu thành vứt đất)", async () => {
  let r = await lam("dat", { u: 1000004, x: 5, y: 9 }); assert.equal(r.status, 200); const b = cell(r.j.nv.bag, 1000004); assert.deepEqual([b.x, b.y], [5, 9]);
  r = await lam("dat", { u: 1000004, x: 0, y: 0 }); assert.equal(r.status, 409);
  r = await lam("dat", { u: 1000004, x: 6, y: 0 }); assert.equal(r.status, 409);
  assert.ok(cell((await doc0()).nv[0].bag, 1000004), "món vẫn trong túi");
});
await kiem("cất vào rương → lấy ra; client PUT ruong giả không có tác dụng", async () => {
  let r = await lam("cat", { u: 1000001, r: 0 }); assert.equal(r.status, 200);
  assert.equal(r.j.nv.ruong.length, 1); assert.ok(!cell(r.j.nv.bag, 1000001));
  const nv = (await doc0()).nv[0]; nv.ruong.push({ u: 5555555, n: 99, k: "ms:1", x: 5, y: 0 }); nv.tienRuong = 9e9;
  await goi("a", "PUT", "/api/nv/0", { hero: nv });
  const sau = (await doc0()).nv[0]; assert.equal(sau.ruong.length, 1); assert.ok(!sau.tienRuong);
  r = await lam("lay", { u: 1000001, r: 0 }); assert.equal(r.status, 200); assert.ok(cell(r.j.nv.bag, 1000001)); assert.equal(r.j.nv.ruong.length, 0);
  r = await lam("lay", { u: 1000001, r: 0 }); assert.equal(r.status, 409, "lấy lần hai (đã hết) bị từ chối");
});
await kiem("hai yêu cầu `lay` song song cùng một món: chỉ MỘT bản trong túi (không nhân đôi)", async () => {
  await lam("cat", { u: 1000003, r: 0 });
  const [a, b] = await Promise.all([lam("lay", { u: 1000003, r: 0 }), lam("lay", { u: 1000003, r: 0 })]);
  assert.deepEqual([a.status, b.status].sort(), [200, 409]);
  const nv = (await doc0()).nv[0]; assert.equal(nv.bag.filter((x) => x.u === 1000003).length, 1); assert.equal(nv.ruong.filter((x) => x.u === 1000003).length, 0);
});
await kiem("rương mở rộng: thiếu Xu / mua đủ giá 50-100-200; cất vào rương phụ chưa mua → 409", async () => {
  let r = await lam("cat", { u: 1000003, r: 1 }); assert.equal(r.status, 409);
  r = await lam("moRuong"); assert.equal(r.status, 200); assert.equal(r.j.nv.xu, 350); assert.equal(r.j.nv.ruongMo, 1);
  r = await lam("cat", { u: 1000003, r: 1 }); assert.equal(r.status, 200); assert.equal(r.j.nv.ruongPhu[0].length, 1);
  r = await lam("moRuong"); assert.equal(r.j.nv.xu, 250); r = await lam("moRuong"); assert.equal(r.j.nv.xu, 50);
  r = await lam("moRuong"); assert.equal(r.status, 409, "đã đủ 3 rương");
  await lam("lay", { u: 1000003, r: 1 });
});
await kiem("mật mã rương: chưa đặt không khoá được; mật mã không hợp lệ bị từ chối; khoá chặn lấy đồ/rút tiền/mặc/tháo", async () => {
  let r = await lam("khoa"); assert.equal(r.status, 409);
  for (const xau of ["0", "000", "", "12345678901", "ab", "1 2"]) assert.equal((await lam("datMk", { moi: xau })).status, 409, "mk " + xau);
  assert.equal((await lam("datMk", { moi: "2468" })).status, 200);
  assert.equal((await lam("datMk", { moi: "1111" })).status, 409, "đặt lần hai phải dùng doiMk");
  const nv = (await doc0()).nv[0]; assert.ok(nv.coMk); assert.ok(!JSON.stringify(nv).includes("2468"), "mật mã không nằm trong dữ liệu nhân vật");
  await lam("cat", { u: 1000003, r: 0 }); await lam("gui", { n: 1000 });
  assert.equal((await lam("khoa")).status, 200);
  assert.equal((await lam("lay", { u: 1000003, r: 0 })).status, 409);
  assert.equal((await lam("rut", { n: 10 })).status, 409);
  assert.equal((await lam("mac", { u: 1000002, slot: "Weapon" })).status, 409);
});
await kiem("mở khoá: sai → 409, đúng → mở; sai 5 lần thì khoá thử, đúng cũng bị chặn", async () => {
  assert.equal((await lam("moKhoa", { mk: "1" })).status, 409);
  assert.equal((await lam("moKhoa", { mk: "2468" })).status, 200);
  assert.ok(!(await doc0()).nv[0].khoa);
  await lam("khoa");
  for (let i = 0; i < 5; i++) await lam("moKhoa", { mk: "999" });
  const r = await lam("moKhoa", { mk: "2468" }); assert.equal(r.status, 409); assert.match(r.j.error || r.j.loi || JSON.stringify(r.j), /phút|nhiều lần/);
  await db.prepare("UPDATE ruong_mk SET cho_den = 0, sai = 0").run();
  assert.equal((await lam("moKhoa", { mk: "2468" })).status, 200);
});
await kiem("đổi mật mã cần mật mã cũ; xóa pass: đăng ký → chưa tới ngày → 409; hủy", async () => {
  assert.equal((await lam("doiMk", { mk: "1", moi: "1357" })).status, 409);
  assert.equal((await lam("doiMk", { mk: "2468", moi: "1357" })).status, 200);
  assert.equal((await lam("moKhoa", { mk: "2468" })).status, 200, "chưa khoá → trả 200 'chưa khóa'");
  let r = await lam("xoaMk", { viec: "dangKy" }); assert.equal(r.status, 200); assert.equal(r.j.xoaMk.dk, 1); assert.ok(r.j.xoaMk.xoa > 20200101);
  r = await lam("xoaMk", { viec: "xacNhan" }); assert.equal(r.status, 409);
  r = await lam("xoaMk", { viec: "huy" }); assert.equal(r.j.xoaMk.dk, 0);
});
await kiem("gửi/rút tiền: không rút quá, không gửi quá số mang theo; số âm/0 bị từ chối", async () => {
  const g0 = (await doc0()).nv[0].gold;
  assert.equal((await lam("gui", { n: -5 })).status, 409); assert.equal((await lam("gui", { n: 0 })).status, 409);
  assert.equal((await lam("gui", { n: g0 + 1 })).status, 409);
  assert.equal((await lam("rut", { n: 99999999 })).status, 409);
  const r = await lam("rut", { n: 1000 }); assert.equal(r.status, 200); assert.equal(r.j.nv.gold, g0 + 1000);
});
await kiem("tách chồng: tách 3 từ 10 thuốc; tách hết; không tách món lẻ; tổng số lượng giữ nguyên", async () => {
  let r = await lam("tach", { u: 1000004, n: 3 }); assert.equal(r.status, 200);
  let ds = r.j.nv.bag.filter((b) => b.k === thuoc); assert.equal(ds.length, 2); assert.equal(ds.reduce((s, b) => s + b.n, 0), 10);
  r = await lam("tach", { u: 1000004, n: 1, het: 1 }); assert.equal(r.status, 200);
  ds = r.j.nv.bag.filter((b) => b.k === thuoc); assert.equal(ds.reduce((s, b) => s + b.n, 0), 10); assert.ok(ds.length > 3);
  assert.equal((await lam("tach", { u: 1000002, n: 1 })).status, 409);
  assert.equal(new Set(r.j.nv.bag.map((b) => b.u)).size, r.j.nv.bag.length, "mã u không trùng");
  r = await lam("xep", { kho: "tui" }); ds = r.j.nv.bag.filter((b) => b.k === thuoc); assert.equal(ds.length, 1); assert.equal(ds[0].n, 10);
});
await kiem("mặc đồ giữ dòng xanh `d`; tháo về lại có ô; mặc vào ô sai bị từ chối", async () => {
  let r = await lam("mac", { u: 1000002, slot: "Weapon" }); assert.equal(r.status, 200); assert.deepEqual(r.j.nv.equip.Weapon.d, [["x", 1]]);
  r = await lam("thao", { slot: "Weapon" }); assert.equal(r.status, 200); const b = cell(r.j.nv.bag, 1000002); assert.deepEqual(b.d, [["x", 1]]); assert.ok(Number.isInteger(b.x));
  assert.equal((await lam("mac", { u: 1000002, slot: "Cloth" })).status, 409);
});
await kiem("huỷ vật phẩm: đúng khoá/số lượng → mất; sai số lượng hoặc khoá → 409 (không mất)", async () => {
  assert.equal((await lam("huy", { ds: [{ u: 1000002, k: "meleeweapon:9", n: 1 }] })).status, 409);
  assert.equal((await lam("huy", { ds: [{ u: 1000004, k: thuoc, n: 99 }] })).status, 409);
  assert.equal((await lam("huy", { ds: [] })).status, 409);
  const r = await lam("huy", { ds: [{ u: 1000002, k: "meleeweapon:2", n: 1 }] }); assert.equal(r.status, 200); assert.ok(!cell(r.j.nv.bag, 1000002));
});
await kiem("Tiền trang: đổi Xu theo 5.000.000/Xu, không đủ thì 409, số âm bị từ chối", async () => {
  const d0 = (await doc0()).nv[0];
  assert.equal((await lam("doiXu", { n: -1 })).status, 409); assert.equal((await lam("doiXu", { n: 1e6 })).status, 409);
  const r = await lam("doiXu", { n: 2 }); assert.equal(r.status, 200); assert.equal(r.j.nv.xu, d0.xu + 2); assert.equal(r.j.nv.gold, d0.gold - 10000000);
});
await kiem("Kỳ Trân Các + phúc duyên: trừ đúng giá bảng; món ngoài bảng / thiếu tiền bị từ chối", async () => {
  const KT = doc("../src/ktc-gia.json"), kx = Object.keys(KT.xu)[0], kp = Object.keys(KT.pd)[0];
  assert.equal((await lam("muaKtc", { k: "ms:99999999", n: 1 })).status, 409);
  let d0 = (await doc0()).nv[0], r = await lam("muaKtc", { k: kx, n: 1 });
  if (d0.xu >= KT.xu[kx]) { assert.equal(r.status, 200); assert.equal(r.j.nv.xu, d0.xu - KT.xu[kx]); } else assert.equal(r.status, 409);
  d0 = (await doc0()).nv[0]; r = await lam("muaPd", { k: kp, n: 1 });
  if (d0.pd.diem >= KT.pd[kp]) { assert.equal(r.status, 200); assert.equal(r.j.nv.pd.diem, d0.pd.diem - KT.pd[kp]); } else assert.equal(r.status, 409);
  assert.equal((await lam("muaPd", { k: kp, n: 99999 })).status, 409);
});
await kiem("về thành: bán đồ ít dòng theo bộ lọc, mua thuốc theo bảng PC; xa cửa hàng → 409; bộ lọc ngoài 0–4 bị kẹp", async () => {
  await lam("loc", { n: 99 }); assert.equal((await doc0()).nv[0].locDo, 4);
  await lam("loc", { n: 1 });
  const d0 = (await doc0()).nv[0], nTrang = d0.bag.filter((b) => b.k.startsWith("meleeweapon") && !(b.d || []).length).length;
  const r = await lam("thanh", { ban: 1, mua: [[thuoc, 5], ["ms:99999999", 5]] });
  assert.equal(r.status, 200); assert.equal(r.j.thanh.ban, nTrang); assert.equal(r.j.thanh.mua, 5);
  const xa = JSON.parse(JSON.stringify(r.j.nv)); xa.viTri = { z: shop.bai, x: shop.x + 5000, y: shop.y };
  await db.prepare("UPDATE characters SET data = ? WHERE user_id = (SELECT id FROM users WHERE ten = 'khotest1')").bind(JSON.stringify(xa)).run();
  assert.equal((await lam("thanh", { ban: 1 })).status, 409);
  xa.viTri = { z: shop.bai, x: shop.x, y: shop.y };
  await db.prepare("UPDATE characters SET data = ? WHERE user_id = (SELECT id FROM users WHERE ten = 'khotest1')").bind(JSON.stringify(xa)).run();
});
await kiem("catDo: cất đồ đủ dòng vào rương; Thổ Địa Phù trừ 1; luat gửi giá rương", async () => {
  await lam("loc", { n: 1 });
  const dd = { u: 1000010, n: 1, k: "meleeweapon:4", d: [["x", 1]] }, ph = { u: 1000011, n: 2, k: "townportal:1" };
  const nv = (await doc0()).nv[0]; nv.bag.push(dd, ph);
  await db.prepare("UPDATE characters SET data = ? WHERE user_id = (SELECT id FROM users WHERE ten = 'khotest1')").bind(JSON.stringify(nv)).run();
  let r = await lam("catDo"); assert.equal(r.status, 200); assert.ok(r.j.nv.ruong.some((b) => b.u === 1000010)); assert.ok(!r.j.nv.bag.some((b) => b.u === 1000010));
  r = await lam("phu", { u: 1000011 }); assert.equal(r.status, 200); assert.equal(cell(r.j.nv.bag, 1000011).n, 1);
  assert.equal((await lam("phu", { u: 1000004 })).status, 409, "không phải Thổ Địa Phù");
  const sv = (await goi("a", "GET", "/api/toi")).j; if (sv && sv.sv) { assert.deepEqual(sv.sv.luat.ruong.moRong, [50, 100, 200]); assert.equal(sv.sv.luat.tienTrang.luongMotXu, 5000000); }
});
await kiem("sửa đồ: chưa có hao mòn do máy chủ ghi → 409 (client không tự khai được độ bền)", async () => {
  assert.equal((await lam("sua", { u: 1000004 })).status, 409);
});
console.log(`\nkho: ${ok} kiểm tra đạt`);
