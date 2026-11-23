// Rà soát Tống Kim T05: (a) đòn vào bot "người" phải đúng PHE địch, (d) thưởng Tống Kim trao qua nhanMon
// (khoá + thuộc tính) nhưng biên nhận / hàng chờ vẫn giữ u = mã loại để worker cũ đọc được khi rollback.
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { makeDB } from "./d1shim.mjs";
import * as TK from "../src/phong/tongkim.js";
const { TONGKIM } = TK;

const schema = fileURLToPath(new URL("../schema.sql", import.meta.url));
let ok = 0;
const kiem = async (ten, f) => {
  try { await f(); ok++; console.log("PASS " + ten); }
  catch (e) { console.log("FAIL " + ten + " — " + e.message); process.exitCode = 1; }
};

// ---------- (a) satThuongBinhTK: bot
const BOT_MAU = 500000;
function dung(pheNguoi = 0, viTri = { x: 1600, y: 1600, z: 380 }) {
  const ph = {
    ket: 0, finishing: false, phe: new Map(pheNguoi === null ? [] : [["A", pheNguoi]]), bi: [], mau: new Map(), mauMax: new Map(),
    bot: [[9000, "Tống thủ 1", 0, "shaolin", 0, 100, 0, 0, -1], [9010, "Kim thủ 1", 1, "tianwang", 0, 100, 0, 0, -1]],
    botVT: new Map([[9000, { x: 1600, y: 1600 }], [9010, { x: 5000, y: 5000 }]]),
    botHP: new Map([[9000, BOT_MAU], [9010, BOT_MAU]]),
    botHoi: [], botChoang: new Map(), botCham: new Map(), diem: [0, 0], tin: [],
  };
  const sock = {
    ten: "A", uid: 1, o: 0, characterId: 1, zone: 380, roomZone: 380, closed: false, phongTK: ph, viTri,
    tkActor: { uid: 1, o: 0, cid: 1, ver: 0, epoch: 0, z: 380, dead: false },
    chiso: { dmg: [10, 10] }, skills: {},
  };
  const ctx = Object.create(TONGKIM);
  ctx.env = {}; ctx.luuDiemTK = () => {}; ctx.phatTK = () => {}; ctx.socks = new Set();
  const goi = (m) => ctx.satThuongBinhTK(sock, { frame: { cid: 1, epoch: 0 }, ...m });
  return { ph, sock, goi };
}

await kiem("kiemTraPheBot: chỉ bot phe địch, phải biết phe người đánh", () => {
  const { ph } = dung();
  assert.equal(TK.kiemTraPheBot(ph, 9010, 0).ok, true);
  assert.equal(TK.kiemTraPheBot(ph, 9000, 1).ok, true);
  assert.equal(TK.kiemTraPheBot(ph, 9000, 0).lyDo, "danh-phe-minh");
  assert.equal(TK.kiemTraPheBot(ph, 9010, undefined).lyDo, "chua-chon-phe");
  assert.equal(TK.kiemTraPheBot(ph, 9010, -1).lyDo, "chua-chon-phe");
  assert.equal(TK.kiemTraPheBot(ph, 9999, 0).lyDo, "khong-co-bot");
});

await kiem("S2S3-6: không giết bot đồng minh để cộng điểm cho phe địch", async () => {
  const { ph, goi } = dung(0);
  ph.botHP.set(9000, 1);
  await goi({ d: [[9000, 10, "", 0]] });
  assert.equal(ph.botHP.get(9000), 1, "bot cùng phe không được mất máu");
  assert.equal(ph.bot.length, 2, "bot cùng phe không được bị hạ");
  assert.deepEqual(ph.diem, [0, 0], "không cộng điểm cho phe đối diện");
});

await kiem("S2S3-6: người chưa có phe không bị coi là Tống", async () => {
  const { ph, goi } = dung(null);
  await goi({ d: [[9010, 10, "", 0]] });
  assert.equal(ph.botHP.get(9010), BOT_MAU);
  assert.deepEqual(ph.diem, [0, 0]);
});

await kiem("đánh bot địch vẫn trừ máu và hạ bot cộng điểm phe mình (không kiểm tầm: bẫy đặt trước vẫn trúng)", async () => {
  const { ph, goi } = dung(0);   // người đứng ở (1600,1600), bot Kim ở (5000,5000)
  await goi({ d: [[9010, 10, "", 0]] });
  assert.ok(ph.botHP.get(9010) < BOT_MAU, "đòn vào bot địch phải trừ máu");
  ph.botHP.set(9010, 1);
  await goi({ d: [[9010, 10, "", 0]] });
  assert.equal(ph.bot.some((r) => r[0] === 9010), false);
  assert.deepEqual(ph.diem, [5, 0]);
});

await kiem("tkd.st giữ nguyên hành vi cũ (ngoài phạm vi T05)", async () => {
  const { ph, goi } = dung(0);
  await goi({ d: [], st: [[9010, 5, 8]] });
  assert.ok(ph.botChoang.has(9010));
});

// ---------- (d) thưởng Tống Kim qua nhanMon
{
  const db = makeDB(schema);
  const mod = await import("../src/index.js");
  const env = { REALM_COMPAT: "1", DB: db, SESSION_KEY: "k", SESSION_TTL: "604800", TEST_MODE: "1",
    PHONG: { idFromName: (n) => n, get: () => ({ fetch: async () => new Response("{}") }) },
    ASSETS: { fetch: async () => new Response("", { status: 404 }) } };
  const jars = {};
  const goi = async (who, ph, duong, body) => {
    const res = await mod.default.fetch(new Request("https://t" + duong, { method: ph,
      headers: { "Content-Type": "application/json", Origin: "https://t", ...(jars[who] ? { Cookie: jars[who] } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body) }), env);
    const sc = res.headers.get("Set-Cookie"); if (sc) jars[who] = sc.split(";")[0];
    return { status: res.status, j: await res.json().catch(() => null) };
  };
  const HERO = (n) => ({ name: n, lvl: 30, exp: 0, series: 0, sex: "m", start: { str: 35, dex: 25, vit: 25, eng: 15 }, gold: 0, xu: 0, bag: [], equip: {}, skills: {}, attr: {}, viTri: { z: 19, x: 100, y: 100 } });
  const tao = async (who, ten, nv) => {
    assert.equal((await goi(who, "POST", "/api/dang-ky", { ten, mk: "secret123" })).status, 200);
    assert.equal((await goi(who, "POST", "/api/nv/0", { hero: HERO(nv) })).status, 200);
    return (await db.prepare("SELECT id FROM users WHERE ten = ?").bind(ten).first()).id;
  };
  const doc = async (uid) => JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(uid).first()).data);
  const ghiBag = async (uid, bag) => {
    const h = await doc(uid); h.bag = bag;
    await db.prepare("UPDATE characters SET data = ?, ver = ver + 1 WHERE user_id = ? AND slot = 0").bind(JSON.stringify(h), uid).run();
  };
  const uidAdmin = await tao("admin", "t05_admin", "QuanTri05");
  await db.prepare("UPDATE users SET admin = 1 WHERE id = ?").bind(uidAdmin).run();
  const uidA = await tao("a", "t05_a", "NguoiNhan05");
  const ketTran = async (hang1Phe) => {
    assert.equal((await goi("admin", "POST", "/api/tong-kim", { o: 0, viec: "moTran" })).status, 200);
    const tran = (await db.prepare("SELECT id FROM tk_tran WHERE trang_thai = 1 ORDER BY id DESC LIMIT 1").first()).id;
    await db.prepare("UPDATE tk_tran SET diem_tong = ?, diem_kim = ? WHERE id = ?").bind(hang1Phe === 0 ? 10 : 0, hang1Phe === 1 ? 10 : 0, tran).run();
    await db.prepare("INSERT INTO tk_nguoi (ten, tran_id, phe, ha, chet, user_id, slot) VALUES (?,?,?,?,0,?,0)").bind("NV" + uidA, tran, hang1Phe, 3, uidA).run();
    const r = await goi("admin", "POST", "/api/tong-kim", { o: 0, viec: "ketTran" });
    assert.equal(r.status, 200, JSON.stringify(r.j));
    return tran;
  };
  let soBien = 0;
  // Biên nhận dựng tay (kiểu cũ: chỉ có u, hoặc món tuỳ ý) cho nhân vật A, chưa nhận.
  const bienTay = async (mon) => {
    const tran = (await db.prepare("INSERT INTO tk_tran (trang_thai, tra_thuong) VALUES (2, 1)").run(), (await db.prepare("SELECT MAX(id) AS id FROM tk_tran").first()).id);
    await db.prepare("INSERT INTO tk_thuong (khoa, user_id, slot, tran_id, ten, phe, ha, chet, hang, exp, gold, diem, mon, da_nhan, cho_nhan, luc) VALUES (?,?,0,?,?,0,0,0,1,0,0,0,?,0,'[]',datetime('now'))")
      .bind("tay:" + (++soBien), uidA, tran, "NV" + uidA, JSON.stringify(mon)).run();
    return tran;
  };
  const moNpc = async () => { const r = await goi("a", "POST", "/api/tong-kim", { o: 0, viec: "mo" }); assert.equal(r.status, 200); };
  const donSach = () => db.prepare("UPDATE tk_thuong SET da_nhan = 1, cho_nhan = '[]'").run();

  await kiem("S4-11: biên nhận mới giữ u = mã loại; món thưởng không cộng dồn vào món khác khoá trùng u cục bộ", async () => {
    // Hạng 1 phe thắng nhận hai món: srv:33 và srv:54 (tong-kim-shop.json). Túi đã có món khác loại mang u = 33 / 54.
    await ghiBag(uidA, [{ u: 33, n: 5, k: "ms:1234", x: 0, y: 0 }, { u: 54, n: 2, k: "ms:77", x: 1, y: 0 }]);
    const tran = await ketTran(1);
    const bien = await db.prepare("SELECT mon, da_nhan, cho_nhan FROM tk_thuong WHERE tran_id = ?").bind(tran).first();
    assert.deepEqual(JSON.parse(bien.mon).map((m) => [m.u, m.k]), [[33, "srv:33"], [54, "srv:54"]], "biên nhận giữ u = mã loại (tương thích rollback)");
    const bag = (await doc(uidA)).bag;
    assert.equal(bag.find((b) => b.k === "ms:1234").n, 5, "món cũ khác loại không được cộng dồn");
    assert.equal(bag.find((b) => b.k === "ms:77").n, 2);
    const m33 = bag.find((b) => b.k === "srv:33"), m54 = bag.find((b) => b.k === "srv:54");
    assert.ok(m33 && m54, "món thưởng phải nằm trong túi: " + JSON.stringify(bag));
    assert.equal(m33.n, 1); assert.equal(m54.n, 1);
    assert.notEqual(m33.u, 33, "u cục bộ phải được cấp mới, không phải mã loại");
    assert.equal(new Set(bag.map((b) => b.u)).size, bag.length, "u trong túi phải duy nhất");
    assert.equal(bien.da_nhan, 1);
    assert.equal(bien.cho_nhan, "[]");
  });

  await kiem("S4-11: biên nhận kiểu cũ chỉ có u vẫn nhận đúng (khoá srv:<u>)", async () => {
    await donSach(); await ghiBag(uidA, [{ u: 33, n: 4, k: "ms:1234", x: 0, y: 0 }]);
    const tran = await bienTay([{ u: 33, n: 2 }]);
    await moNpc();
    const bag = (await doc(uidA)).bag;
    assert.equal(bag.find((b) => b.k === "ms:1234").n, 4, "không cộng dồn vào món u trùng");
    const m = bag.find((b) => b.k === "srv:33");
    assert.ok(m && m.n === 2, JSON.stringify(bag));
    assert.notEqual(m.u, 33);
    assert.equal((await db.prepare("SELECT cho_nhan FROM tk_thuong WHERE tran_id = ?").bind(tran).first()).cho_nhan, "[]");
  });

  await kiem("S4-11: túi đầy → hàng chờ giữ nguyên u/k, có chỗ thì nhận đủ, không mất", async () => {
    await donSach();
    const day = [];
    for (let i = 0; i < 60; i++) day.push({ u: 2000000 + i, n: 1, k: "ms:" + (5000 + i), x: i % 6, y: Math.floor(i / 6) });
    await ghiBag(uidA, day);
    const tran = await ketTran(1);
    assert.equal((await doc(uidA)).bag.length, 60, "túi đầy không chèn thêm");
    const cho = JSON.parse((await db.prepare("SELECT cho_nhan FROM tk_thuong WHERE tran_id = ?").bind(tran).first()).cho_nhan);
    assert.deepEqual(cho.map((x) => [x.u, x.k, x.n]), [[33, "srv:33", 1], [54, "srv:54", 1]], "hàng chờ giữ u = mã loại");
    await ghiBag(uidA, []);
    await moNpc();
    const bag = (await doc(uidA)).bag;
    assert.deepEqual(bag.map((b) => b.k).sort(), ["srv:33", "srv:54"]);
    assert.equal((await db.prepare("SELECT cho_nhan FROM tk_thuong WHERE tran_id = ?").bind(tran).first()).cho_nhan, "[]");
  });

  await kiem("S4-11: chồng tối đa 99 theo khoá", async () => {
    await donSach();
    await ghiBag(uidA, [{ u: 2000001, n: 98, k: "srv:33", x: 0, y: 0 }]);
    await bienTay([{ u: 33, n: 3, k: "srv:33" }]);
    await moNpc();
    const ns = (await doc(uidA)).bag.filter((b) => b.k === "srv:33").map((b) => b.n).sort((a, b) => b - a);
    assert.deepEqual(ns, [99, 2]);
  });
}

console.log(`tongkim-ra-soat: ${ok} PASS`);
