import {vdJoin,vdPacket} from './vd-fixture-packets.mjs';
// Viêm Đế theo tổ đội + chiêu boss + thưởng theo kết quả phòng: node --import ./register.mjs viemde.mjs
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { makeDB } from "./d1shim.mjs";
import {controlledVdClock} from './vd-fixture-clock.mjs';
import {registerActivityFixture,activityFixtureIntent} from './activity-fixture-intents.mjs';
const clock=controlledVdClock();
const timers = []; const realSet = globalThis.setInterval; globalThis.setInterval = (f) => { timers.push(f); return timers.length; }; globalThis.clearInterval = () => {};
const mod = await import("../src/index.js");
const db = makeDB(fileURLToPath(new URL("../schema.sql", import.meta.url)));
const phongs = new Map();
const env = {REALM_COMPAT:'1', DB: db, SESSION_KEY: "k", SESSION_TTL: "604800", TEST_MODE: "1",
  PHONG: { idFromName: (n) => n, get: (id) => { if (!phongs.has(id)) phongs.set(id, new mod.Phong({}, env)); const i = phongs.get(id); return { fetch: (a, b) => i.fetch(a instanceof Request ? a : new Request(a, b)) }; } },
  ASSETS: { fetch: async () => new Response("", { status: 404 }) } };
const DO = () => env.PHONG.get("zone-853") && phongs.get("zone-853");
const jar = {};
async function goi(ai, ph, duong, body) {
  if(duong==='/api/viem-de'&&['vao','ra','roi','chet'].includes(body?.viec)){const u=await db.prepare('SELECT id FROM users WHERE ten=?').bind(ai+'xx').first();body=await activityFixtureIntent(db,u.id,body,'vd');}
  const res = await mod.default.fetch(new Request("https://t" + duong, { method: ph, headers: { "Content-Type": "application/json", ...(jar[ai] ? { Cookie: jar[ai] } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) }), env);
  const sc = res.headers.get("Set-Cookie"); if (sc) jar[ai] = sc.split(";")[0];
  return { status: res.status, j: await res.json().catch(() => null) };
}
const hero = (ten) => ({ name: ten, lvl: 100, exp: 0, gold: 0, xu: 0, bag: [], equip: {}, skills: {}, attr: {}, viTri: { z: 37, x: 1, y: 1 } });
const luu = async (ten) => JSON.parse((await db.prepare("SELECT c.data FROM characters c JOIN users u ON u.id=c.user_id WHERE u.ten=?").bind(ten).first()).data);
const uid = async (ten) => (await db.prepare("SELECT id FROM users WHERE ten=?").bind(ten).first()).id;
let ok = 0; const kiem = (ten, f) => f().then(() => { ok++; console.log("  ok  " + ten); }, (e) => { console.log("  LOI " + ten + ": " + e.stack.split("\n").slice(0, 3).join(" | ")); process.exitCode = 1; });
for (const t of ["va", "vb", "vc"]) { await goi(t, "POST", "/api/dang-ky", { ten: t + "xx", mk: "secret123" }); await goi(t, "POST", "/api/nv/0", { hero: hero("H" + t) }); }
for(const t of ['va','vb','vc'])await registerActivityFixture(db,await uid(t+'xx'));
// va + vb cùng đội
const r1 = await db.prepare("INSERT INTO doi (chu, ten) VALUES (?,?)").bind(await uid("vaxx"), "vaxx").run(); const doiId = r1.meta.last_row_id;
for (const t of ["vaxx", "vbxx"]) await db.prepare("INSERT INTO doi_thanh_vien (doi_id, user_id, ten) VALUES (?,?,?)").bind(doiId, await uid(t), t).run();

const nhanSock = (ten, u) => { const log = []; const s = { ten: "", o: 0, zone: 0, roomZone: 853, phong: null, uid: u, tk: "", log, ws: { send: (x) => log.push(JSON.parse(x)) } }; return s; };
let sa, sb, sc, du;
await kiem("HTTP vao: cùng đội cùng id phòng, người ngoài đội id riêng", async () => {
  for (const t of ["va", "vb", "vc"]) { const r = await goi(t, "POST", "/api/viem-de", { o: 0, viec: "vao" }); assert.equal(r.status, 200, JSON.stringify(r.j)); }
  const pa = (await luu("vaxx")).vd.dang.phong, pb = (await luu("vbxx")).vd.dang.phong, pc = (await luu("vcxx")).vd.dang.phong;
  assert.equal(pa, "vd-853-d" + doiId); assert.equal(pa, pb); assert.match(pc, /^vd-853-u\d+$/); assert.notEqual(pa, pc);
});
await kiem("WS: tên lấy từ D1, không tin tên client tự khai; kết nối chưa xác thực không vào phòng", async () => {
  du = DO();
  sa = nhanSock("", await uid("vaxx")); sb = nhanSock("", await uid("vbxx")); sc = nhanSock("", await uid("vcxx"));
  const sx = nhanSock("", 0); for (const s of [sa, sb, sc, sx]) du.socks.add(s);
  await du.vaoWS(sa, { t: "vao", ten: "KE_GIAN", o: 0, zone: 853 }); await du.vaoWS(sb, { o: 0, zone: 853 }); await du.vaoWS(sc, { o: 0, zone: 853 });
  await du.vaoWS(sx, { t: "vao", ten: "Hva", o: 0, zone: 853 });
  assert.equal(sa.ten, "Hva"); assert.equal(sx.ten, ""); await du.vaoPhongVD(sx,vdJoin(sx)); assert.equal(sx.log.length, 0);
});
await kiem("VD: hai phòng, cùng đội chung máu quái", async () => {
  for (const s of [sa, sb, sc]) {await du.vaoPhongVD(s,vdJoin(s));clock.ready(s.phong);}
  assert.equal(du.phongVD.size, 2); assert.equal(sa.phong, sb.phong); assert.notEqual(sa.phong, sc.phong);
  const ph = sa.phong, q0 = ph.q[0]; sa.chiso = { dmg: [40000, 60000] };   // server tính 50000/đòn
  du.satThuongVD(sa,vdPacket(sa,{ s: 1, d: [[q0[0], 50000]] }));
  assert.ok(sb.phong.hp.get(q0[0]) < q0[5]); assert.equal(sc.phong.hp.get(q0[0]), sc.phong.q[0][5]);
  assert.deepEqual([...ph.tv.keys()].sort(), ["Hva", "Hvb"]);
  sa.chiso = null;
});
await kiem("VD: sát thương trùm do MÁY CHỦ tính (client khai 999999 bị bỏ đòn, khai hợp lý dùng số server)", async () => {
  const ph = sa.phong, q0 = ph.q[0];
  ph.hp.set(q0[0], 1000000);
  sa.chiso = { dmg: [1000, 2000] };            // trung bình 1500
  du.satThuongVD(sa,vdPacket(sa,{ s: 2, d: [[q0[0], 999999, "", 0]] }));
  assert.equal(ph.hp.get(q0[0]), 1000000, "khai khống phải bị bỏ đòn");
  du.satThuongVD(sa,vdPacket(sa,{ s: 3, d: [[q0[0], 1600, "", 0]] }));
  assert.equal(ph.hp.get(q0[0]), 1000000 - 1500);
  sa.chiso = null;
});

await kiem("VD: người chưa được cấp bãi không vào WS hay tạo phòng", async () => {
  await db.prepare("INSERT INTO users (ten, muoi, bam, admin) VALUES ('vdxx','a','b',0)").run();
  const u = await uid("vdxx"); await db.prepare("INSERT INTO characters (user_id, slot, data) VALUES (?,0,?)").bind(u, JSON.stringify(hero("Hvd"))).run();
  const sd = nhanSock("", u); du.socks.add(sd); const truoc = du.phongVD.size;
  assert.equal(await du.vaoWS(sd, { o: 0, zone: 853 }), false, "chưa được API cấp bãi 853");
  await du.vaoPhongVD(sd,vdJoin(sd));
  assert.equal(du.phongVD.size, truoc); assert.equal(sd.ten, ""); assert.equal(sd.log.length, 0);
});
await kiem("Chiêu boss Nộ (đám 11): báo vdc cho cả phòng, có toạ độ người chơi, đúng dạng", async () => {
  const ph = sa.phong;
  du.nguoi.set("Hva", { zone: 853, o: 0, s: { tr: [[1, 7000, 900, 0]] }, luc: Date.now() }); du.nguoi.set("Hvb", { zone: 853, o: 0, s: { tr: [[1, 7100, 950, 0]] }, luc: Date.now() });
  ph.dot = 11; du.taoDotVD(ph); ph.sinh = Date.now() - 10000; ph.cd.clear();
  sa.log.length = 0; sb.log.length = 0; du.chieuBoss(ph);
  const m = sa.log.find((x) => x.t === "vdc"); assert.ok(m, "có vdc"); assert.ok(m.c.length >= 1);
  const [ten, x, y, r, v, tre, cg, cm, boss] = m.c[0];
  assert.ok(ten && r > 0 && v > 0 && tre >= 1000 && boss); assert.ok(Number.isFinite(x) && Number.isFinite(y));
  assert.ok(sb.log.some((x) => x.t === "vdc"), "đồng đội cũng nhận"); assert.ok(!sc.log.some((x) => x.t === "vdc"), "phòng khác không nhận");
  sa.log.length = 0; du.chieuBoss(ph); assert.ok(!sa.log.some((x) => x.t === "vdc"), "còn hồi chiêu thì không ra tiếp");
});
await kiem("Lương Mi Nhi (đám 12): xoay chiêu, cuồng nộ sau 10 phút tăng sát thương", async () => {
  const ph = sa.phong; ph.dot = 12; du.taoDotVD(ph); ph.xoay = 0;
  const v1 = (() => { ph.sinh = Date.now() - 10000; ph.cd.clear(); sa.log.length = 0; du.chieuBoss(ph); return sa.log.find((x) => x.t === "vdc").c; })();
  assert.equal(v1.length, 3, "Liên Hoàn Kích rơi 3 điểm");
  ph.sinh = Date.now() - 700000; ph.cd.clear(); sa.log.length = 0; du.chieuBoss(ph);
  const v2 = sa.log.find((x) => x.t === "vdc").c[0]; assert.notEqual(v2[0], v1[0][0], "chiêu kế tiếp");
  const dmax = ph.q[0][10]; assert.ok(v2[4] >= Math.round(dmax * 1.8 * 1.5) - 1, "cuồng nộ ×1,5");
});
await kiem("Thưởng: chưa hạ đợt nào = 0; hạ nửa = nửa; xong = đủ; phòng đóng = 0", async () => {
  const ph = sa.phong; const kiemRa = async (t, ten) => { const nv = await luu(ten); return { before: nv, r: await goi(t, "POST", "/api/viem-de", { o: 0, viec: "ra" }) }; };
  ph.giet = 0; ph.ket = 0;
  let { before, r } = await kiemRa("va", "vaxx"); assert.equal(r.j.vdKq, undefined); assert.equal((await luu("vaxx")).gold, before.gold);
  ph.giet = 6; ({ before, r } = await kiemRa("vb", "vbxx")); assert.equal(r.status, 200);
  assert.ok(r.j.vdKq.kn > 0 && (await luu("vbxx")).gold === 15000, "gold " + (await luu("vbxx")).gold);
  ph.ket = { xong: 1 }; ph.ketLuc = Date.now();
  ({ r } = await kiemRa("vc", "vcxx")); assert.equal(r.j.vdKq, undefined, "phòng khác (vc) chưa xong, không có đợt nào: không thưởng");
  // vào lại va (lượt 2), phòng cùng đội đã xong -> đủ thưởng
  await goi("va", "POST", "/api/viem-de", { o: 0, viec: "vao" }); sa.vdThu=0; await du.vaoPhongVD(sa,vdJoin(sa)); clock.ready(sa.phong); // admit the new run; fixture bypasses real retry delay
  assert.ok(sa.phong.ket === 0 || sa.phong.ket, "có phòng"); sa.phong.giet = 12; sa.phong.ket = { xong: 1 }; sa.phong.ketLuc = Date.now();
  const g0 = (await luu("vaxx")).gold; ({ r } = await kiemRa("va", "vaxx")); assert.equal((await luu("vaxx")).gold - g0, 30000);
  // người chưa từng ở trong phòng không hưởng
  await db.prepare("UPDATE characters SET data = json_set(data, '$.vd.dang', json('{\"phong\":\"vd-853-d999\",\"bd\":1}')) WHERE user_id=?").bind(await uid("vcxx")).run();
  const g1 = (await luu("vcxx")).gold; ({ r } = await kiemRa("vc", "vcxx")); assert.equal((await luu("vcxx")).gold, g1);
});
await kiem("Phòng mới sau khi phòng cũ kết thúc: vào lượt mới nhận phòng mới; hết lượt thì 409", async () => {
  const cu = sb.phong; assert.ok(cu && cu.ket, "phòng cũ đã xong");
  const r = await goi("vb", "POST", "/api/viem-de", { o: 0, viec: "vao" }); assert.equal(r.status, 200, JSON.stringify(r.j)); // mới dùng 1/2 lượt
  sb.log.length = 0; sb.vdThu = 0; await du.vaoPhongVD(sb,vdJoin(sb));
  assert.ok(sb.phong && sb.phong !== cu && !sb.phong.ket, "phòng mới, chưa kết thúc");
  assert.equal([...du.phongVD.values()].filter((x) => x.khoa === cu.khoa).length, 1, "chỉ còn một phòng cho khoá này");
  await goi("vb", "POST", "/api/viem-de", { o: 0, viec: "roi" }); // lượt 2/2
  const r2 = await goi("vb", "POST", "/api/viem-de", { o: 0, viec: "vao" }); assert.equal(r2.status, 409);
});
await kiem("219/220: thời lượng phòng dựng đúng công thức thọ thương + choáng", async () => {
  const { applyRoomControl } = await import("../src/option-duration.js");
  const target = {};
  const profile = { hurtFrame: 14, hurtChance: 25, stunResist: 200 };
  const rolls = [0.1, 0.6, 0];
  applyRoomControl(target, profile, { stunTime: 126 }, { stunFrames: 100, stunChance: 100 }, 1000, () => rolls.shift());
  assert.equal(target.hurtFrames, 14);
  assert.equal(target.stunFrames, 26);
  assert.equal(target.hurtUntil, 1000 + 14 * 1000 / 18);
  applyRoomControl(target, profile, {}, { stunFrames: 9, stunChance: 100 }, 1001, () => { throw Error("unexpected re-entry"); });
  assert.equal(target.stunFrames, 26, "đang choáng thì không vào lại");
  const disabled = {};
  applyRoomControl(disabled, null, {}, {}, 1000, () => { throw Error("unexpected RNG"); });
  assert.deepEqual(disabled, {});
});
await kiem("chiêu boss bị trì hoãn khi 219/220 còn hiệu lực, ra lại sau khi hết", async () => {
  const u = await uid("vcxx");
  await db.prepare("UPDATE characters SET data = json_set(data, '$.vd.dang', json(?)) WHERE user_id = ?")
    .bind(JSON.stringify({ phong: "vd-853-u" + u, bd: Date.now(), han: 1800 }), u).run();
  env.STAGING_COMBAT_QA_ACCOUNT = "vcxx";
  sc.tk = "vcxx"; sc.vdThu = 0; await du.vaoPhongVD(sc,vdJoin(sc));
  const ph = sc.phong;
  assert.ok(ph, "có phòng solo");
  ph.optionProfile = { hurtFrame: 14, hurtChance: 25, stunResist: 0 };
  ph.dot = 11; du.taoDotVD(ph); ph.sinh = Date.now() - 10000; ph.cd.clear();
  const boss = ph.q.filter((r) => r[8]).map((r) => r[0]);
  for (const x of boss) ph.optionControl.set(x, { hurtUntil: 0, stunUntil: Date.now() + 5000, hurtFrames: 14, stunFrames: 9 });
  sc.log.length = 0; du.chieuBoss(ph);
  assert.ok(!sc.log.some((x) => x.t === "vdc"), "còn hiệu lực: không ra chiêu");
  const chan = sc.log.filter((x) => x.t === "vdQaBlocked");
  assert.equal(chan.length, boss.length, "mỗi boss một tin chặn");
  assert.deepEqual(chan.map((x) => x.uid).sort(), [...boss].sort());
  assert.equal(chan[0].hurtFrames, 14); assert.equal(chan[0].stunFrames, 9);
  assert.ok(boss.every((x) => !ph.cd.has(x)), "bị chặn thì không đặt hồi chiêu");
  for (const x of boss) ph.optionControl.set(x, { hurtUntil: 0, stunUntil: Date.now() - 1 });
  sc.log.length = 0; du.chieuBoss(ph);
  const m = sc.log.find((x) => x.t === "vdc");
  assert.ok(m, "hết hiệu lực: chiêu ra lại");
  assert.equal(m.c.length, boss.length);
  assert.ok(boss.every((x) => ph.cd.has(x)), "ra chiêu thì đặt hồi chiêu");
});
await kiem("cổng QA: chỉ tài khoản QA trong phòng solo của chính uid mới nhận profile", async () => {
  const u = await uid("vcxx");
  env.STAGING_COMBAT_QA_ACCOUNT = "vcxx";
  const ph = sc.phong;
  assert.equal(ph.khoa, "vd-853-u" + u, "socket này ở phòng solo của chính uid");
  delete ph.optionProfile;
  sc.tk = "nguoi-khac"; sc.vdThu = 0; await du.vaoPhongVD(sc,vdJoin(sc));
  assert.equal(sc.phong.optionProfile, undefined, "sai tài khoản: không gán");
  sc.tk = "vcxx"; sc.vdThu = 0; await du.vaoPhongVD(sc,vdJoin(sc));
  assert.ok(sc.phong.optionProfile, "đúng tài khoản + phòng solo: gán");
  sc.phong.dot = 1;
  du.qaWaveVD(sc, { wave: 3 });
  assert.equal(sc.phong.dot, 1, "ngoài đợt 11/12: bỏ qua");
  du.qaWaveVD(sc, { wave: 11 });
  assert.equal(sc.phong.dot, 11, "đợt 11: nhảy được");
  du.qaWaveVD(sc, { wave: 12 });
  assert.equal(sc.phong.dot, 12, "đợt 12: nhảy được");
  sc.tk = "nguoi-khac";
  du.qaWaveVD(sc, { wave: 11 });
  assert.equal(sc.phong.dot, 12, "sai tài khoản: không nhảy");
  sc.tk = "vcxx";
});
await kiem("gói vdd thật [uid, dmg, mã chiêu]: 220 áp choáng, chiêu chưa học bị bỏ, gói 2 phần tử chỉ có 219", async () => {
  const u = await uid("vcxx");
  await db.prepare("UPDATE characters SET data = json_set(data, '$.vd.dang', json(?)) WHERE user_id = ?")
    .bind(JSON.stringify({ phong: "vd-853-u" + u, bd: Date.now(), han: 1800 }), u).run();
  env.STAGING_COMBAT_QA_ACCOUNT = "vcxx";
  sc.tk = "vcxx"; sc.vdThu = 0; await du.vaoPhongVD(sc,vdJoin(sc));
  const ph = sc.phong;
  assert.ok(ph && ph.optionProfile, "phòng QA có profile");
  ph.dot = 11; du.taoDotVD(ph); ph.sinh = Date.now() - 10000; ph.cd.clear();
  const boss = ph.q.filter((r) => r[8]).map((r) => r[0]);
  const hp0 = boss.map((x) => ph.hp.get(x));
  sc.chiso = { dmg: [40000, 60000] };
  sc.skills = { "4": 1 };                      // chiêu 4 là id thật của client; "999" chưa học
  // 1) gói 3 phần tử, chiêu đã học -> 220 (choáng 9 frame) + sát thương
  du.satThuongVD(sc,vdPacket(sc,{ s: 1, d: [[boss[0], 0, 4]] }));
  assert.ok(ph.hp.get(boss[0]) < hp0[0], "đòn có mã chiêu vẫn gây sát thương");
  assert.equal((ph.optionControl.get(boss[0]) || {}).stunFrames, 9, "220: 9 frame choáng");
  // 2) chiêu chưa học -> bỏ đòn, không áp choáng
  du.satThuongVD(sc,vdPacket(sc,{ s: 2, d: [[boss[1], 0, 999]] }));
  assert.equal(ph.hp.get(boss[1]), hp0[1], "chiêu chưa học bị bỏ đòn");
  assert.equal((ph.optionControl.get(boss[1]) || {}).stunFrames, undefined, "không áp choáng");
  // 3) gói cũ 2 phần tử -> vẫn gây sát thương, chỉ 219 (không choáng)
  du.satThuongVD(sc,vdPacket(sc,{ s: 3, d: [[boss[2], 0]] }));
  assert.ok(ph.hp.get(boss[2]) < hp0[2], "gói 2 phần tử vẫn gây sát thương");
  assert.equal((ph.optionControl.get(boss[2]) || {}).stunFrames, undefined, "không có mã chiêu thì không choáng");
  sc.chiso = null; sc.skills = {};
});

console.log(process.exitCode ? "CÓ LỖI" : `tất cả ${ok} kiểm tra đạt`);
process.exit(process.exitCode || 0);
