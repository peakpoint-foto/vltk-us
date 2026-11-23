// Rà soát Tống Kim T05: (a) đòn vào bot phải đúng phe địch + trong tầm, (b) trạng thái choáng/chậm chỉ áp cho bot
// vừa nhận đòn hợp lệ, (c) PvP kiểm tầm theo hai snapshot D1, (d) thưởng Tống Kim trao qua nhanMon (khoá + thuộc tính).
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { makeDB } from "./d1shim.mjs";
import * as TK from "../src/phong/tongkim.js";
const { TONGKIM, TAM_DANH_NPC } = TK;
import { commitTkPvp } from "../src/tongkim-pvp.js";

const schema = fileURLToPath(new URL("../schema.sql", import.meta.url));
let ok = 0;
const kiem = async (ten, f) => {
  try { await f(); ok++; console.log("PASS " + ten); }
  catch (e) { console.log("FAIL " + ten + " — " + e.message); process.exitCode = 1; }
};

// ---------- (a)(b) satThuongBinhTK
const BOT_MAU = 500000;
function dung(viTri) {
  const ph = {
    ket: 0, finishing: false, phe: new Map([["A", 0]]), bi: [], mau: new Map(), mauMax: new Map(),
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
const GAN_KIM = { x: 5000, y: 5000, z: 380 }, GAN_TONG = { x: 1600, y: 1600, z: 380 };

await kiem("kiemTraDonBot: phe địch + trong tầm mới qua", () => {
  const { ph } = dung(GAN_KIM);
  assert.equal(TK.kiemTraDonBot(ph, { viTri: GAN_KIM }, 9010, 0).ok, true);
  assert.equal(TK.kiemTraDonBot(ph, { viTri: GAN_KIM }, 9000, 0).lyDo, "danh-phe-minh");
  assert.equal(TK.kiemTraDonBot(ph, { viTri: GAN_TONG }, 9010, 0).ok, false);
  assert.equal(TK.kiemTraDonBot(ph, { viTri: { x: 5000 + TAM_DANH_NPC, y: 5000, z: 380 } }, 9010, 0).ok, true);
  assert.equal(TK.kiemTraDonBot(ph, { viTri: { x: 5001 + TAM_DANH_NPC, y: 5000, z: 380 } }, 9010, 0).ok, false);
  assert.equal(TK.kiemTraDonBot(ph, {}, 9010, 0).lyDo, "khong-vi-tri");
  assert.equal(TK.kiemTraDonBot(ph, { viTri: GAN_KIM }, 9999, 0).lyDo, "khong-co-bot");
});

await kiem("S2S3-6: không giết bot đồng minh để cộng điểm cho phe địch", async () => {
  const { ph, goi } = dung(GAN_TONG);
  ph.botHP.set(9000, 1);
  await goi({ d: [[9000, 10, "", 0]] });
  assert.equal(ph.botHP.get(9000), 1, "bot cùng phe không được mất máu");
  assert.equal(ph.bot.length, 2, "bot cùng phe không được bị hạ");
  assert.deepEqual(ph.diem, [0, 0], "không cộng điểm cho phe đối diện");
});

await kiem("S2S3-6: không đánh bot địch từ xa", async () => {
  const { ph, goi } = dung(GAN_TONG);
  await goi({ d: [[9010, 10, "", 0]] });
  assert.equal(ph.botHP.get(9010), BOT_MAU);
});

await kiem("đánh bot địch trong tầm vẫn trừ máu và hạ bot cộng điểm phe mình", async () => {
  const { ph, goi } = dung(GAN_KIM);
  await goi({ d: [[9010, 10, "", 0]] });
  assert.ok(ph.botHP.get(9010) < BOT_MAU, "đòn hợp lệ phải trừ máu");
  ph.botHP.set(9010, 1);
  await goi({ d: [[9010, 10, "", 0]] });
  assert.equal(ph.bot.some((r) => r[0] === 9010), false);
  assert.deepEqual(ph.diem, [5, 0]);
});

await kiem("S2S3-8: st với d rỗng không khóa bot nào", async () => {
  const { ph, goi } = dung(GAN_KIM);
  await goi({ d: [], st: [[9000, 5, 8], [9010, 5, 8]] });
  assert.equal(ph.botChoang.size, 0);
  assert.equal(ph.botCham.size, 0);
});

await kiem("S2S3-8: st chỉ áp cho bot vừa nhận đòn hợp lệ trong cùng gói", async () => {
  const { ph, goi } = dung(GAN_KIM);
  await goi({ d: [[9010, 10, "", 0]], st: [[9000, 5, 8], [9010, 5, 8]] });
  assert.equal(ph.botChoang.has(9000), false, "bot không bị đánh không bị khóa");
  assert.equal(ph.botCham.has(9000), false);
  const c = ph.botChoang.get(9010) - Date.now();
  assert.ok(c > 4000 && c <= 5100, `choáng tối đa 5s (${c})`);
  const m = ph.botCham.get(9010) - Date.now();
  assert.ok(m > 7000 && m <= 8100, `chậm tối đa 8s (${m})`);
});

await kiem("S2S3-8: đòn bị từ chối (đồng minh / ngoài tầm) không mang theo st", async () => {
  const xa = dung(GAN_TONG);
  await xa.goi({ d: [[9010, 10, "", 0]], st: [[9010, 5, 8]] });
  assert.equal(xa.ph.botChoang.size + xa.ph.botCham.size, 0);
  const dm = dung(GAN_TONG);
  await dm.goi({ d: [[9000, 10, "", 0]], st: [[9000, 5, 8]] });
  assert.equal(dm.ph.botChoang.size + dm.ph.botCham.size, 0);
});

// ---------- (c) commitTkPvp: tầm đánh theo snapshot D1
const uuid = () => crypto.randomUUID();
{
  const db = makeDB(schema);
  const hero = (name, x, y) => ({ name, lvl: 100, exp: 0, series: 0, sex: "m", start: { str: 35, dex: 25, vit: 25, eng: 15 }, gold: 0, xu: 0, bag: [], equip: {}, skills: {}, attr: {},
    viTri: { z: 380, x, y }, srv: {} });
  const stream = uuid();
  const nap = async (id, ten, x, y, phe) => {
    const h = hero(ten, x, y);
    if (id === 1) h.srv.drinks = { cid: 1, rev: 1, streams: { [stream]: 0 } };
    await db.batch([
      db.prepare("INSERT INTO users (ten, muoi, bam) VALUES (?,?,?)").bind("u" + id, "00", "00"),
      db.prepare("INSERT INTO characters (user_id, slot, data) VALUES (?, 0, ?)").bind(id, JSON.stringify(h)),
      db.prepare("INSERT INTO tong_kim (user_id, slot, phe, diem, luc) VALUES (?,0,?,0,datetime('now'))").bind(id, phe),
    ]);
  };
  await nap(1, "Tong", 1000, 1000, 0);
  await nap(2, "Kim", 1100, 1000, 1);
  const ph = { ket: 0, finishing: false, tranId: null };
  const sockA = { uid: 1, o: 0, ten: "Tong", characterId: 1, phongTK: ph, closed: false };
  const sockB = { uid: 2, o: 0, ten: "Kim", characterId: 2, phongTK: ph, closed: false };
  const room = { env: { DB: db } };
  let seq = 0;
  const danh = () => commitTkPvp(room, sockA, sockB, { ref: "", attack: { stream, seq: ++seq }, v: 1, crit: 0, frame: { cid: 1, epoch: 0 }, target: { cid: 2, epoch: 0 } });
  const datViTri = async (id, x, y) => {
    const r = await db.prepare("SELECT data, ver FROM characters WHERE id = ?").bind(id).first();
    const h = JSON.parse(r.data); h.viTri = { z: 380, x, y };
    await db.prepare("UPDATE characters SET data = ?, ver = ver + 1 WHERE id = ?").bind(JSON.stringify(h), id).run();
  };
  const hpKim = async () => JSON.parse((await db.prepare("SELECT data FROM characters WHERE id = 2").first()).data).srv.mau?.hp;

  await kiem("S4-4: PvP trong tầm → trúng", async () => {
    const r = await danh();
    assert.equal(r.ok, true, JSON.stringify(r));
    assert.ok(r.damage > 0);
  });
  await kiem("S4-4: PvP ngoài tầm theo snapshot D1 → từ chối, không trừ máu", async () => {
    await datViTri(2, 9000, 9000);
    const truoc = await hpKim(), ver = (await db.prepare("SELECT ver FROM characters WHERE id = 2").first()).ver;
    const r = await danh();
    assert.equal(r.ok, false);
    assert.equal(r.reason, "range");
    assert.equal(await hpKim(), truoc, "máu đích không đổi");
    assert.equal((await db.prepare("SELECT ver FROM characters WHERE id = 2").first()).ver, ver, "không ghi nhân vật");
  });
  await kiem("S4-4: biên tầm (khoảng cách y nhân đôi như NPC)", async () => {
    await datViTri(2, 1000 + TAM_DANH_NPC, 1000);
    assert.equal((await danh()).ok, true, "đúng tầm cho qua");
    await datViTri(2, 1000 + TAM_DANH_NPC + 1, 1000);
    assert.equal((await danh()).reason, "range", "quá tầm chặn");
    await datViTri(2, 1000, 1000 + TAM_DANH_NPC / 2 + 1);
    assert.equal((await danh()).reason, "range", "y tính gấp đôi");
  });
}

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

  await kiem("S4-11: món thưởng không bị cộng dồn vào món khác khoá trùng u cục bộ", async () => {
    // Hạng 1 phe thắng nhận hai món: srv:33 và srv:54 (tong-kim-shop.json). Túi đã có món khác loại mang u = 33 / 54.
    await ghiBag(uidA, [{ u: 33, n: 5, k: "ms:1234", x: 0, y: 0 }, { u: 54, n: 2, k: "ms:77", x: 1, y: 0 }]);
    const tran = await ketTran(1);
    const bag = (await doc(uidA)).bag;
    assert.equal(bag.find((b) => b.k === "ms:1234").n, 5, "món cũ khác loại không được cộng dồn");
    assert.equal(bag.find((b) => b.k === "ms:77").n, 2);
    const m33 = bag.find((b) => b.k === "srv:33"), m54 = bag.find((b) => b.k === "srv:54");
    assert.ok(m33 && m54, "món thưởng phải nằm trong túi: " + JSON.stringify(bag));
    assert.equal(m33.n, 1); assert.equal(m54.n, 1);
    assert.notEqual(m33.u, 33, "u cục bộ phải được cấp mới, không phải mã loại");
    assert.equal(new Set(bag.map((b) => b.u)).size, bag.length, "u trong túi phải duy nhất");
    const bien = await db.prepare("SELECT da_nhan, cho_nhan FROM tk_thuong WHERE tran_id = ?").bind(tran).first();
    assert.equal(bien.da_nhan, 1);
    assert.equal(bien.cho_nhan, "[]");
  });

  await kiem("S4-11: túi đầy → món vào hàng chờ, nhận lại đủ khi có chỗ", async () => {
    await db.prepare("UPDATE tk_tran SET trang_thai = 2, tra_thuong = 1 WHERE trang_thai = 1").run();
    await db.prepare("UPDATE tk_thuong SET da_nhan = 1, cho_nhan = '[]'").run();
    const day = [];
    for (let i = 0; i < 60; i++) day.push({ u: 2000000 + i, n: 1, k: "ms:" + (5000 + i), x: i % 6, y: Math.floor(i / 6) });
    await ghiBag(uidA, day);
    const tran = await ketTran(1);
    assert.equal((await doc(uidA)).bag.length, 60, "túi đầy không chèn thêm");
    const bien = await db.prepare("SELECT cho_nhan FROM tk_thuong WHERE tran_id = ?").bind(tran).first();
    const cho = JSON.parse(bien.cho_nhan);
    assert.deepEqual(cho.map((x) => x.k).sort(), ["srv:33", "srv:54"], "món chưa chèn được vẫn nằm trong hàng chờ");
    await ghiBag(uidA, []);
    const r = await goi("a", "POST", "/api/tong-kim", { o: 0, viec: "mo" });
    assert.equal(r.status, 200);
    const bag = (await doc(uidA)).bag;
    assert.deepEqual(bag.map((b) => b.k).sort(), ["srv:33", "srv:54"]);
    assert.equal((await db.prepare("SELECT cho_nhan FROM tk_thuong WHERE tran_id = ?").bind(tran).first()).cho_nhan, "[]");
  });
}

console.log(`tongkim-ra-soat: ${ok} PASS`);
