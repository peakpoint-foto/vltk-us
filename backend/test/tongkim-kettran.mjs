// R1 — Tống Kim: chỉ quản trị kết thúc trận; điểm lấy từ tk_tran; trả thưởng đúng một lần,
// ghi nhân vật có CAS theo user_id/slot (không tra theo tên); túi đầy thì vào hàng chờ nhận;
// quyết toán chạy lại được khi DO đóng trận hoặc lần chốt trước lỗi giữa chừng.
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { makeDB } from "./d1shim.mjs";
const mod = await import("../src/index.js");
const db = makeDB(fileURLToPath(new URL("../schema.sql", import.meta.url)));
const env = { REALM_COMPAT: "1", DB: db, SESSION_KEY: "k", SESSION_TTL: "604800", TEST_MODE: "1",
  PHONG: { idFromName: (n) => n, get: () => ({ fetch: async () => new Response("{}") }) },
  ASSETS: { fetch: async () => new Response("", { status: 404 }) } };
const jars = {};
async function goi(who, ph, duong, body) {
  const res = await mod.default.fetch(new Request("https://t" + duong, { method: ph,
    headers: { "Content-Type": "application/json", Origin: "https://t", ...(jars[who] ? { Cookie: jars[who] } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body) }), env);
  const sc = res.headers.get("Set-Cookie"); if (sc) jars[who] = sc.split(";")[0];
  return { status: res.status, j: await res.json().catch(() => null) };
}
const HERO = (n, bag = []) => ({ name: n, lvl: 30, exp: 0, series: 0, sex: "m", start: { str: 35, dex: 25, vit: 25, eng: 15 }, gold: 0, xu: 0, bag, equip: {}, skills: {}, attr: {}, viTri: { z: 19, x: 100, y: 100 } });
async function tao(who, ten, nv, bag) {
  assert.equal((await goi(who, "POST", "/api/dang-ky", { ten, mk: "secret123" })).status, 200);
  assert.equal((await goi(who, "POST", "/api/nv/0", { hero: HERO(nv, bag) })).status, 200);
  return (await db.prepare("SELECT id FROM users WHERE ten = ?").bind(ten).first()).id;
}
const doc = async (uid) => JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(uid).first()).data);
const uidAdmin = await tao("admin", "tkq_admin", "QuanTriTK");
await db.prepare("UPDATE users SET admin = 1 WHERE id = ?").bind(uidAdmin).run();
// Hai nhân vật TRÙNG TÊN ở hai tài khoản: thưởng phải theo danh tính máy chủ (user_id/slot), không theo tên.
const uidA = await tao("a", "tkq_a", "TrungTen");
const uidB = await tao("b", "tkq_b", "TrungTen");

let ok = 0;
const kiem = async (ten, f) => {
  try { await f(); ok++; console.log("PASS " + ten); }
  catch (e) { console.log("FAIL " + ten + " — " + e.message); process.exitCode = 1; }
};
const moTran = async () => {
  assert.equal((await goi("admin", "POST", "/api/tong-kim", { o: 0, viec: "moTran" })).status, 200);
  return (await db.prepare("SELECT id FROM tk_tran WHERE trang_thai = 1 ORDER BY id DESC LIMIT 1").first()).id;
};
const xt = (tran, uid, phe, ha = 1) => db.prepare("INSERT INTO tk_nguoi (ten, tran_id, phe, ha, chet, user_id, slot) VALUES (?,?,?,?,0,?,0)").bind(`NV${uid}`, tran, phe, ha, uid).run();

await kiem("người thường gọi ketTran → 403", async () => {
  await moTran();
  const r = await goi("a", "POST", "/api/tong-kim", { o: 0, viec: "ketTran", diemTong: 999999, diemKim: 0 });
  assert.equal(r.status, 403);
  assert.ok(await db.prepare("SELECT id FROM tk_tran WHERE trang_thai = 1").first());
  await db.prepare("UPDATE tk_tran SET trang_thai = 2, tra_thuong = 1 WHERE trang_thai = 1").run();
});

await kiem("điểm lấy từ tk_tran, không lấy từ body", async () => {
  const tran = await moTran();
  await db.prepare("UPDATE tk_tran SET diem_tong = 100, diem_kim = 50 WHERE id = ?").bind(tran).run();
  const r = await goi("admin", "POST", "/api/tong-kim", { o: 0, viec: "ketTran", diemTong: 999999, diemKim: 0 });
  assert.equal(r.status, 200);
  assert.deepEqual(r.j.tran.diem, { tong: 100, kim: 50 });
  assert.equal(r.j.tran.thang, 0);
});

await kiem("thưởng theo user_id/slot, không theo tên trùng", async () => {
  const tran = await moTran();
  await db.prepare("UPDATE tk_tran SET diem_tong = 0, diem_kim = 10 WHERE id = ?").bind(tran).run();
  await xt(tran, uidA, 1, 3);
  const truocB = (await doc(uidB)).gold;
  const r = await goi("admin", "POST", "/api/tong-kim", { o: 0, viec: "ketTran" });
  assert.equal(r.status, 200);
  const sauA = await doc(uidA), sauB = await doc(uidB);
  assert.ok(sauA.gold > 0, "người trong bảng xếp hạng phải nhận vàng");
  assert.equal(sauB.gold, truocB, "nhân vật trùng tên ở tài khoản khác không được nhận");
  const bien = await db.prepare("SELECT COUNT(*) AS n, SUM(da_nhan) AS da FROM tk_thuong WHERE tran_id = ?").bind(tran).first();
  assert.equal(bien.n, 1);
  assert.equal(bien.da, 1);
});

await kiem("gọi lại / song song chỉ trả thưởng một lần", async () => {
  const tran = await moTran();
  await db.prepare("UPDATE tk_tran SET diem_tong = 10, diem_kim = 0 WHERE id = ?").bind(tran).run();
  await xt(tran, uidA, 0);
  const gold0 = (await doc(uidA)).gold;
  const [r1, r2] = await Promise.all([
    goi("admin", "POST", "/api/tong-kim", { o: 0, viec: "ketTran" }),
    goi("admin", "POST", "/api/tong-kim", { o: 0, viec: "ketTran" }),
  ]);
  assert.ok([r1.status, r2.status].every((s) => s === 200 || s === 409), `status ${r1.status}/${r2.status}`);
  assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM tk_thuong WHERE tran_id = ?").bind(tran).first()).n, 1);
  const gold1 = (await doc(uidA)).gold;
  assert.ok(gold1 > gold0, "phải nhận đúng một lần thưởng");
  await goi("admin", "POST", "/api/tong-kim", { o: 0, viec: "ketTran" });
  assert.equal((await doc(uidA)).gold, gold1, "gọi thêm không cộng thêm");
  assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM tk_thuong WHERE tran_id = ?").bind(tran).first()).n, 1);
});

await kiem("DO tự đóng trận: ketTran chốt tiếp, không mất thưởng", async () => {
  const tran = await moTran();
  await db.prepare("UPDATE tk_tran SET diem_tong = 20, diem_kim = 5 WHERE id = ?").bind(tran).run();
  await xt(tran, uidA, 0, 2);
  // DO đóng trận (finishTkScore) — không tạo biên nhận.
  await db.prepare("UPDATE tk_tran SET trang_thai = 2, thang = 0, ket_luc = datetime('now') WHERE id = ? AND trang_thai = 1").bind(tran).run();
  const gold0 = (await doc(uidA)).gold;
  const r = await goi("admin", "POST", "/api/tong-kim", { o: 0, viec: "ketTran" });
  assert.equal(r.status, 200, JSON.stringify(r.j));
  assert.ok((await doc(uidA)).gold > gold0, "trận do DO đóng vẫn phải trả thưởng");
  assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM tk_thuong WHERE tran_id = ?").bind(tran).first()).n, 1);
});

await kiem("huyTran: không thưởng, không cộng điểm phe", async () => {
  const tran = await moTran();
  await db.prepare("UPDATE tk_tran SET diem_tong = 30, diem_kim = 0 WHERE id = ?").bind(tran).run();
  await xt(tran, uidA, 0, 5);
  const truoc = await db.prepare("SELECT diem FROM tong_kim WHERE user_id = ? AND slot = 0").bind(uidA).first();
  const gold0 = (await doc(uidA)).gold;
  const r = await goi("admin", "POST", "/api/tong-kim", { o: 0, viec: "huyTran" });
  assert.equal(r.status, 200);
  assert.equal((await doc(uidA)).gold, gold0, "huỷ trận không phát vàng");
  assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM tk_thuong WHERE tran_id = ?").bind(tran).first()).n, 0);
  const sau = await db.prepare("SELECT diem FROM tong_kim WHERE user_id = ? AND slot = 0").bind(uidA).first();
  assert.equal(sau ? sau.diem : 0, truoc ? truoc.diem : 0, "huỷ trận không cộng điểm");
  assert.equal((await db.prepare("SELECT huy FROM tk_tran WHERE id = ?").bind(tran).first()).huy, 1);
});

await kiem("huyTran trên trận DO đã đóng: không thưởng, không cộng điểm", async () => {
  const tran = await moTran();
  await db.prepare("UPDATE tk_tran SET diem_tong = 50, diem_kim = 0, trang_thai = 2, thang = 0, tra_thuong = 0 WHERE id = ?").bind(tran).run();
  await xt(tran, uidA, 0, 3);
  await db.prepare("INSERT INTO tong_kim (user_id, slot, phe, diem, luc) VALUES (?,0,0,0,datetime('now')) " +
    "ON CONFLICT(user_id, slot) DO NOTHING").bind(uidA).run();
  const truoc = await db.prepare("SELECT diem FROM tong_kim WHERE user_id = ? AND slot = 0").bind(uidA).first();
  const gold0 = (await doc(uidA)).gold;
  const r = await goi("admin", "POST", "/api/tong-kim", { o: 0, viec: "huyTran" });
  assert.equal(r.status, 200);
  assert.equal((await doc(uidA)).gold, gold0, "huỷ trận đã đóng không phát vàng");
  assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM tk_thuong WHERE tran_id = ?").bind(tran).first()).n, 0);
  const sau = await db.prepare("SELECT diem FROM tong_kim WHERE user_id = ? AND slot = 0").bind(uidA).first();
  assert.equal(sau.diem, truoc.diem, "huỷ trận không cộng điểm phe");
  const row = await db.prepare("SELECT huy, tra_thuong FROM tk_tran WHERE id = ?").bind(tran).first();
  assert.equal(row.huy, 1);
  assert.equal(row.tra_thuong, 1);
});

await kiem("lần chốt trước lỗi giữa chừng: chạy lại không nhân đôi", async () => {
  const tran = await moTran();
  await db.prepare("UPDATE tk_tran SET diem_tong = 40, diem_kim = 1 WHERE id = ?").bind(tran).run();
  await xt(tran, uidA, 0, 4);
  const diemTruoc = (await db.prepare("SELECT diem FROM tong_kim WHERE user_id = ? AND slot = 0").bind(uidA).first())?.diem ?? 0;
  assert.equal((await goi("admin", "POST", "/api/tong-kim", { o: 0, viec: "ketTran" })).status, 200);
  const gold1 = (await doc(uidA)).gold;
  const diem1 = (await db.prepare("SELECT diem FROM tong_kim WHERE user_id = ? AND slot = 0").bind(uidA).first())?.diem ?? 0;
  assert.equal(diem1 - diemTruoc, 100, "lần chốt đầu cộng +100");
  // Giả lập crash sau khi ghi biên nhận nhưng TRƯỚC lô điểm+cờ: trả điểm về mức trước chốt
  // và mở cờ. Chạy lại phải: không cộng vàng/món lần hai, điểm phe chỉ áp đúng MỘT lần.
  await db.prepare("UPDATE tong_kim SET diem = ? WHERE user_id = ? AND slot = 0").bind(diemTruoc, uidA).run();
  await db.prepare("UPDATE tk_tran SET tra_thuong = 0 WHERE id = ?").bind(tran).run();
  const r = await goi("admin", "POST", "/api/tong-kim", { o: 0, viec: "ketTran" });
  assert.equal(r.status, 200);
  assert.equal((await doc(uidA)).gold, gold1, "không cộng vàng lần hai");
  assert.equal((await db.prepare("SELECT diem FROM tong_kim WHERE user_id = ? AND slot = 0").bind(uidA).first())?.diem ?? 0, diemTruoc + 100, "điểm phe chỉ áp một lần");
  assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM tk_thuong WHERE tran_id = ?").bind(tran).first()).n, 1);
  // Chốt lại lần nữa: cờ đã 1 → không cộng thêm.
  assert.equal((await goi("admin", "POST", "/api/tong-kim", { o: 0, viec: "ketTran" })).status, 409);
  assert.equal((await db.prepare("SELECT diem FROM tong_kim WHERE user_id = ? AND slot = 0").bind(uidA).first())?.diem ?? 0, diemTruoc + 100);
});

await kiem("túi đầy: thưởng vào hàng chờ, không mất món", async () => {
  const day = Array.from({ length: 60 }, (_, i) => ({ u: 5000 + i, n: 1, k: "srv:" + (5000 + i), x: i % 6, y: Math.floor(i / 6) }));
  const uidC = await tao("c", "tkq_c", "TuiDay", day);
  const tran = await moTran();
  await db.prepare("UPDATE tk_tran SET diem_tong = 0, diem_kim = 5 WHERE id = ?").bind(tran).run();
  await xt(tran, uidC, 1, 2);
  assert.equal((await goi("admin", "POST", "/api/tong-kim", { o: 0, viec: "ketTran" })).status, 200);
  const bien = await db.prepare("SELECT mon, cho_nhan FROM tk_thuong WHERE tran_id = ? AND user_id = ?").bind(tran, uidC).first();
  const mon = JSON.parse(bien.mon), cho = JSON.parse(bien.cho_nhan);
  assert.ok(mon.length > 0, "biên nhận phải ghi đủ món");
  assert.equal(cho.length, mon.length, "túi đầy thì món nằm ở hàng chờ");
  // Mở hai ô rồi nhận lại (biên nhận có thể có 2 món).
  const h = await doc(uidC);
  h.bag.splice(0, 2);
  await db.prepare("UPDATE characters SET data = ?, ver = ver + 1 WHERE user_id = ? AND slot = 0").bind(JSON.stringify(h), uidC).run();
  const nhan = await goi("c", "POST", "/api/tong-kim", { o: 0, viec: "nhanThuong" });
  assert.equal(nhan.status, 200);
  const sau = await doc(uidC);
  const co = sau.bag.find((b) => Number(b.u) === Number(mon[0].u));
  assert.ok(co && Number(co.n) >= 1, "món chờ phải vào túi sau khi có chỗ");
  assert.deepEqual(JSON.parse((await db.prepare("SELECT cho_nhan FROM tk_thuong WHERE tran_id = ? AND user_id = ?").bind(tran, uidC).first()).cho_nhan), []);
});

await kiem("hai người nhận: điểm phe chỉ cộng một lần, quyết toán chốt lại được", async () => {
  const tran = await moTran();
  await db.prepare("UPDATE tk_tran SET diem_tong = 0, diem_kim = 30 WHERE id = ?").bind(tran).run();
  await xt(tran, uidA, 1, 2);
  await xt(tran, uidB, 1, 1);
  for (const [uid, phe] of [[uidA, 1], [uidB, 1]]) {
    await db.prepare("INSERT INTO tong_kim (user_id, slot, phe, diem, luc) VALUES (?,?,?,0,datetime('now')) " +
      "ON CONFLICT(user_id, slot) DO UPDATE SET phe = excluded.phe").bind(uid, 0, phe).run();
  }
  const truocA = (await db.prepare("SELECT diem FROM tong_kim WHERE user_id = ? AND slot = 0").bind(uidA).first()).diem;
  const truocB = (await db.prepare("SELECT diem FROM tong_kim WHERE user_id = ? AND slot = 0").bind(uidB).first()).diem;
  assert.equal((await goi("admin", "POST", "/api/tong-kim", { o: 0, viec: "ketTran" })).status, 200);
  const dA = (await db.prepare("SELECT diem FROM tong_kim WHERE user_id = ? AND slot = 0").bind(uidA).first()).diem;
  const dB = (await db.prepare("SELECT diem FROM tong_kim WHERE user_id = ? AND slot = 0").bind(uidB).first()).diem;
  assert.equal(dA - truocA, 100, "thắng phe nhận +100");
  assert.equal(dB - truocB, 100);
  assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM tk_thuong WHERE tran_id = ?").bind(tran).first()).n, 2);
  // Gọi lại sau khi đã chốt: từ chối, không cộng thêm điểm/biên nhận.
  assert.equal((await goi("admin", "POST", "/api/tong-kim", { o: 0, viec: "ketTran" })).status, 409);
  assert.equal((await db.prepare("SELECT diem FROM tong_kim WHERE user_id = ? AND slot = 0").bind(uidA).first()).diem, dA);
  assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM tk_thuong WHERE tran_id = ?").bind(tran).first()).n, 2);
});

await kiem("biên nhận ghi dở: chỉ tạo người còn thiếu, không nhân đôi", async () => {
  const tran = await moTran();
  await db.prepare("UPDATE tk_tran SET diem_tong = 0, diem_kim = 40, trang_thai = 2, thang = 1, tra_thuong = 0 WHERE id = ?").bind(tran).run();
  await xt(tran, uidA, 1, 2);
  await xt(tran, uidB, 1, 1);
  await db.prepare("INSERT INTO tk_thuong (khoa,user_id,slot,tran_id,ten,phe,ha,chet,hang,exp,gold,diem,mon,da_nhan,cho_nhan) " +
    "VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,0,'[]')").bind(`tk:${tran}:${uidA}:0`, uidA, 0, tran, "NVa", 1, 2, 0, 1, 10, 1000, 10, "[]").run();
  const r = await goi("admin", "POST", "/api/tong-kim", { o: 0, viec: "ketTran" });
  assert.equal(r.status, 200);
  const ds = (await db.prepare("SELECT user_id, exp FROM tk_thuong WHERE tran_id = ? ORDER BY user_id").bind(tran).all()).results;
  assert.equal(ds.length, 2, "phải có đủ hai biên nhận");
  assert.equal(ds.find((x) => x.user_id === uidA).exp, 10, "biên nhận đã có không bị ghi đè");
});

await kiem("trận treo quá 1 giờ: mở Mộ binh quan tự quyết toán", async () => {
  const tran = await moTran();
  await db.prepare("UPDATE tk_tran SET diem_tong = 0, diem_kim = 60, trang_thai = 2, thang = 1, tra_thuong = 0, " +
    "ket_luc = datetime('now','-2 hours') WHERE id = ?").bind(tran).run();
  await xt(tran, uidA, 1, 3);
  const r = await goi("a", "POST", "/api/tong-kim", { o: 0, viec: "mo" });
  assert.equal(r.status, 200);
  assert.equal((await db.prepare("SELECT tra_thuong FROM tk_tran WHERE id = ?").bind(tran).first()).tra_thuong, 1);
  assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM tk_thuong WHERE tran_id = ?").bind(tran).first()).n, 1);
});

await kiem("nâng schema: trận đang mở nhận 0, trận đã đóng nhận 1", async () => {
  const { writeFileSync, mkdtempSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { makeDB: taoDB } = await import("./d1shim.mjs");
  const { tkSchema } = await import("../src/tk-schema.js");
  const thuMuc = mkdtempSync(join(tmpdir(), "tk-schema-"));
  const file = join(thuMuc, "cu.sql");
  writeFileSync(file, [
    "CREATE TABLE tk_tran (id INTEGER PRIMARY KEY, trang_thai INTEGER NOT NULL DEFAULT 1);",
    "CREATE TABLE tk_nguoi (ten TEXT NOT NULL, tran_id INTEGER NOT NULL, phe INTEGER NOT NULL, ha INTEGER NOT NULL DEFAULT 0, chet INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (ten, tran_id));",
    "CREATE TABLE tk_thuong (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, slot INTEGER NOT NULL, tran_id INTEGER NOT NULL, ten TEXT NOT NULL, phe INTEGER NOT NULL, ha INTEGER NOT NULL DEFAULT 0, chet INTEGER NOT NULL DEFAULT 0, hang INTEGER NOT NULL, exp INTEGER NOT NULL DEFAULT 0, gold INTEGER NOT NULL DEFAULT 0, diem INTEGER NOT NULL DEFAULT 0, mon TEXT NOT NULL DEFAULT '[]', luc TEXT NOT NULL DEFAULT (datetime('now')));",
    "INSERT INTO tk_tran (id, trang_thai) VALUES (1,1),(2,2);",
  ].join("\n"));
  const dbCu = taoDB(file);
  await tkSchema(dbCu);
  const mo = await dbCu.prepare("SELECT tra_thuong FROM tk_tran WHERE id = 1").first();
  const dong = await dbCu.prepare("SELECT tra_thuong FROM tk_tran WHERE id = 2").first();
  assert.equal(mo.tra_thuong, 0, "trận đang mở phải còn 0");
  assert.equal(dong.tra_thuong, 1, "trận đã đóng trước bản vá phải là 1");
});

console.log("Tổng: " + ok + " kiểm tra đạt");
