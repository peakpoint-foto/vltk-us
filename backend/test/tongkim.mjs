// Tống Kim: bot theo phái, choáng/chậm, hồi sinh, điểm theo thời gian: node --import ./register.mjs tongkim.mjs
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { makeDB } from "./d1shim.mjs";
import {tkActorFixture,tkPacket} from './tk-fixture-actor.mjs';
let seed = 4242; Math.random = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
let gio = 1_800_000_000_000; Date.now = () => gio;
globalThis.setInterval = () => 1; globalThis.clearInterval = () => {};
const mod = await import("../src/index.js");
const { heSoDiemThoiGian } = await import("../src/phong/tongkim.js");
const TK_CHIEU = (await import("../src/tk-chieu.json", { with: { type: "json" } })).default;
const db = makeDB(fileURLToPath(new URL("../schema.sql", import.meta.url)));
const env = { DB: db };
let ok = 0; const kiem = (ten, f) => Promise.resolve().then(f).then(() => { ok++; console.log("  ok  " + ten); }, (e) => { console.log("  LOI " + ten + ": " + e.stack.split("\n").slice(0, 3).join(" | ")); process.exitCode = 1; });
const p = new mod.Phong({}, env);
const damage=p.satThuongBinhTK.bind(p),pvp=p.satThuongNguoiTK.bind(p);
p.satThuongBinhTK=(s,m)=>damage(s,tkPacket(s,m));
p.satThuongNguoiTK=(ph,s,m)=>pvp(ph,s,tkPacket(s,m));
const setPosition=(s,x,y)=>tkActorFixture(s,x,y);
const log = [];
const sock = { ten: "Nguoi1", uid: 1, zone: 380, o: 0, phongTK: null, ws: { send: (x) => log.push(JSON.parse(x)) } };
tkActorFixture(sock);
p.socks.add(sock);
await p.vaoPhongTK(sock);
const ph = p.phongTK.get(380);

await kiem("hệ số điểm theo thời gian: 1× đầu, 1,5× giữa, 3× cuối, kẹp ngoài khoảng", async () => {
  assert.equal(heSoDiemThoiGian(0, 1800), 1); assert.equal(heSoDiemThoiGian(900, 1800), 1.5);
  assert.equal(heSoDiemThoiGian(1800, 1800), 3); assert.equal(heSoDiemThoiGian(99999, 1800), 3); assert.equal(heSoDiemThoiGian(-5, 1800), 1);
});
await kiem("bot: 3 mỗi phe, khoá phái hợp lệ có chiêu, đủ ngoại / xa / nội mỗi phe", async () => {
  assert.equal(ph.bot.length, 6);
  for (const r of ph.bot) { assert.ok(TK_CHIEU[r[3]] && TK_CHIEU[r[3]].chieu.length, "phái " + r[3]); }
  for (const phe of [0, 1]) assert.deepEqual(new Set(ph.bot.filter((r) => r[2] === phe).map((r) => TK_CHIEU[r[3]].kieu)), new Set(["ngoai", "xa", "noi"]));
});
await kiem("điểm tăng phi tuyến theo thời gian (đầu trận ít hơn cuối trận)", async () => {
  ph.bot = []; ph.bi = []; ph.tranId = null;       // không bot / quân: chỉ còn điểm thời gian
  ph.bd = gio; ph.diem = [0, 0]; ph.le = [0, 0]; ph.dem = 1;
  for (let i = 0; i < 10; i++) { gio += 1000; await p.tickTK(ph); }
  const dau = ph.diem[0];
  gio = ph.bd + ph.han * 1000 - 10000; ph.diem = [0, 0]; ph.le = [0, 0];
  for (let i = 0; i < 10; i++) { gio += 1000; await p.tickTK(ph); }
  const cuoi = ph.diem[0];
  assert.ok(cuoi > dau * 2.5 && Number.isInteger(cuoi) && Number.isInteger(dau), `đầu ${dau} cuối ${cuoi}`);
});
// dựng lại trận có bot để thử chiến đấu
p.taoBotTK(ph); p.taoBinhTK(ph); ph.tin = []; ph.ket = 0; ph.diem = [0, 0]; ph.bd = gio;
ph.phe.set("Nguoi1", 0); ph.nguoi.set("Nguoi1", { phe: 0, hp: 2000000, hpMax: 2000000, ha: 0, chet: 0, chetLuc: 0 });
await kiem("bot Kim áp sát người Tống, ra chiêu thật của phái, nhắm đúng người", async () => {
  const kim = ph.bot.find((r) => r[2] === 1 && TK_CHIEU[r[3]].kieu === "ngoai");
  setPosition(sock,3000,3000);
  const bv = ph.botVT.get(kim[0]); bv.x = 3050; bv.y = 3000;
  for (const r of ph.bot) if (r[0] !== kim[0]) ph.botHP.set(r[0], 0);   // chỉ để bot này hoạt động
  log.length = 0;
  for (let i = 0; i < 40; i++) { gio += 1000; p.tickBotTK(ph); }
  const tkc = log.filter((x) => x.t === "tkc").flatMap((x) => x.c).filter((c) => c[0] === "#" + kim[0]);
  assert.ok(tkc.length >= 3, "số chiêu " + tkc.length);
  const hop = new Set(TK_CHIEU[kim[3]].chieu.map((c) => c.id));
  for (const [, sk, lv, , , tx, ty, nham] of tkc) { assert.ok(hop.has(sk), "chiêu " + sk + " không thuộc phái " + kim[3]); assert.ok(lv >= 1 && lv <= 20); assert.equal(nham, "Nguoi1"); assert.ok(Math.abs(tx - 3000) < 400 && Math.abs(ty - 3000) < 400); }
  assert.ok(new Set(tkc.map((c) => c[1])).size >= 2, "xoay nhiều chiêu");
  assert.ok(ph.nguoi.get("Nguoi1").hp < 2000000, "người bị trừ máu");
  for (const r of ph.bot) ph.botHP.set(r[0], 500000);
});
await kiem("phái tầm xa dừng ở xa hơn phái cận chiến", async () => {
  const xa = ph.bot.find((r) => r[2] === 1 && TK_CHIEU[r[3]].kieu === "xa"), can = ph.bot.find((r) => r[2] === 1 && TK_CHIEU[r[3]].kieu === "ngoai");
  Object.assign(ph.nguoi.get("Nguoi1"), { hp: 2000000, chet: 0 });
  setPosition(sock,5000,5000);
  for (const r of [xa, can]) { ph.botVT.set(r[0], { x: 5600, y: 5000 }); }
  for (const r of ph.bot) if (r[0] !== xa[0] && r[0] !== can[0]) ph.botHP.set(r[0], 0);
  ph.botMuc = new Map();
  for (let i = 0; i < 12; i++) { gio += 1000; p.tickBotTK(ph); }
  const dX = Math.hypot(ph.botVT.get(xa[0]).x - 5000, ph.botVT.get(xa[0]).y - 5000), dC = Math.hypot(ph.botVT.get(can[0]).x - 5000, ph.botVT.get(can[0]).y - 5000);
  assert.ok(dX > dC + 50, `xa ${dX} cận ${dC}`);
  for (const r of ph.bot) ph.botHP.set(r[0], 500000);
});
await kiem("choáng: đòn ≥ 5% máu làm bot đứng im; chậm: 2–5% làm đi nửa tốc", async () => {
  const b = ph.bot.find((r) => r[2] === 1); const id = b[0];
  for (const r of ph.bot) if (r[0] !== id) ph.botHP.set(r[0], 0);
  ph.botHP.set(id, 500000); ph.botMuc = new Map();
  setPosition(sock,2000,2000); ph.botVT.set(id, { x: 2800, y: 2000 });
  const ss = { ten: "Nguoi1", uid: 1, phongTK: ph, ws: { send() {} } };
  tkActorFixture(ss);
  p.satThuongBinhTK(ss, { d: [[id, 60000]] });
  assert.ok((ph.botChoang.get(id) || 0) > gio, "đã choáng");
  const truoc = { ...ph.botVT.get(id) }; gio += 500; p.tickBotTK(ph);
  assert.deepEqual(ph.botVT.get(id), truoc, "đứng im khi choáng");
  gio += 2500; p.tickBotTK(ph); assert.notDeepEqual(ph.botVT.get(id), truoc, "hết choáng thì đi");
  // chậm
  ph.botVT.set(id, { x: 2800, y: 2000 }); ph.botChoang.clear(); ph.botMuc = new Map(); ph.botHP.set(id, 500000);
  p.tickBotTK(ph); const nhanh = 2800 - ph.botVT.get(id).x;
  ph.botVT.set(id, { x: 2800, y: 2000 }); ph.botMuc = new Map();
  p.satThuongBinhTK(ss, { d: [[id, 12000]] }); assert.ok((ph.botCham.get(id) || 0) > gio && !((ph.botChoang.get(id) || 0) > gio), "chỉ chậm");
  p.tickBotTK(ph); const cham = 2800 - ph.botVT.get(id).x;
  assert.ok(cham > 0 && cham <= nhanh * 0.6, `chậm ${cham} nhanh ${nhanh}`);
});
await kiem("bot bị hạ thì hồi sinh sau 25 giây với đủ máu và báo tin", async () => {
  const b = ph.bot.find((r) => r[2] === 0); const id = b[0], dau = ph.diem[1];
  ph.botHP.set(id, 1000);
  const ss = { ten: "Nguoi1", uid: 1, phongTK: ph, ws: { send() {} } };
  tkActorFixture(ss);
  p.satThuongBinhTK(ss, { d: [[id, 5000]] });
  assert.ok(!ph.bot.some((r) => r[0] === id), "đã bị hạ"); assert.equal(ph.diem[1], dau + 5);
  gio += 20000; p.tickBotTK(ph); assert.ok(!ph.bot.some((r) => r[0] === id), "chưa tới giờ");
  gio += 6000; p.tickBotTK(ph); assert.ok(ph.bot.some((r) => r[0] === id), "đã hồi sinh"); assert.equal(ph.botHP.get(id), 500000);
  assert.ok(ph.tin.some((t) => /hồi sinh/.test(t[1])));
  assert.equal(ph.botHoi.length, 0);
});
await kiem("tkd.st: choáng/chậm người chơi gây cho bot áp đúng giây, có trần chống lạm dụng", async () => {
  const id = ph.bot[0][0];
  ph.botHP.set(id, 500000); ph.botChoang.delete(id); ph.botCham.delete(id);
  p.satThuongBinhTK(sock, { d: [], st: [[id, 1.5, 2]] });
  assert.ok((ph.botChoang.get(id) || 0) >= gio + 1400, "choáng " + ((ph.botChoang.get(id) || 0) - gio));
  assert.ok((ph.botCham.get(id) || 0) >= gio + 1900, "chậm " + ((ph.botCham.get(id) || 0) - gio));
  p.satThuongBinhTK(sock, { d: [], st: [[id, 99, 99]] });      // client khai quá dài
  assert.ok(ph.botChoang.get(id) - gio <= 5000, "trần choáng");
  assert.ok(ph.botCham.get(id) - gio <= 8000, "trần chậm");
  p.satThuongBinhTK(sock, { d: [], st: [[123, 5, 5]] });       // id không phải bot: bỏ qua
  assert.equal(ph.botChoang.get(123), undefined);
});

await kiem("bot dùng Chiến Cờ: 20 giây/lần, độc lập nhịp chiêu 6 giây, +20% sát thương 8 giây", async () => {
  for (const r of ph.bot) ph.botHP.set(r[0], 500000);
  ph.botMuc = new Map(); ph.botAtk = new Map(); ph.botSkill = new Map();
  ph.botChoang.clear(); ph.botCham.clear();          // bỏ choáng/chậm của ca trước, nếu không bot bị bỏ qua ở tick đầu
  ph.buff = [null, null]; ph.botBuff = new Map();
  const id = ph.bot[0][0], phe = ph.bot[0][2] | 0;
  p.tickBotTK(ph);
  assert.ok(ph.buff[phe] && ph.buff[phe].den === gio + 8000 && ph.buff[phe].hs === 1.2, JSON.stringify(ph.buff[phe]));
  const den1 = ph.buff[phe].den;
  gio += 5000; p.tickBotTK(ph);
  assert.equal(ph.buff[phe].den, den1, "5 giây sau chưa được gia hạn");
  gio += 16000; p.tickBotTK(ph);                              // 21 giây: tới nhịp buff
  assert.ok(ph.buff[phe].den >= gio + 7900, "21 giây phải gia hạn: " + (ph.buff[phe].den - gio));
  assert.ok(ph.tin.some((t) => /Chiến Cờ/.test(t[1])), "không có tin Chiến Cờ");
});

await kiem("sát thương PvP do MÁY CHỦ tính: client khai 999999 bị BỎ đòn; khai hợp lý thì server vẫn dùng số của mình", async () => {
  const id = ph.bot[0][0];
  const s2 = { ten: "Nguoi1", uid: 1, phongTK: ph, chiso: { dmg: [100, 200] }, ws: { send() {} } };
  tkActorFixture(s2);
  ph.botHP.set(id, 500000);
  const truoc = ph.botHP.get(id);
  p.satThuongBinhTK(s2, { d: [[id, 999999, "", 0]] });        // khai > 3× server -> bỏ
  assert.equal(truoc - ph.botHP.get(id), 0, "khai khống phải bị bỏ đòn");
  p.satThuongBinhTK(s2, { d: [[id, 200, "", 0]] });           // khai hợp lý -> dùng số server
  assert.equal(truoc - ph.botHP.get(id), 150, "phải trừ đúng sát thương server tính");
  // crit: đòn thường crit = ×2
  const giua = ph.botHP.get(id);
  p.satThuongBinhTK(s2, { d: [[id, 1, "", 1]] });
  assert.equal(giua - ph.botHP.get(id), 300);
  // đánh người (tkn) cũng theo số server
  const ph2 = ph; ph2.nguoi.set("Phe2", { phe: 1, hp: 900, hpMax: 900, ha: 0, chet: 0 });
  ph2.nguoi.set(s2.ten, { phe: 0, hp: 900, hpMax: 900, ha: 0, chet: 0 });
  p.satThuongNguoiTK(ph2, s2, { ai: "Phe2", v: 200, ref: "", crit: 0 });
  assert.equal(ph2.nguoi.get("Phe2").hp, 900 - 150);
  // CHIÊU CHƯA HỌC: gửi mã chiêu mà nhân vật không có trong hero.skills -> 0 sát thương
  s2.skills = { 1055: 1 };
  ph2.nguoi.get("Phe2").hp = 900;
  p.satThuongNguoiTK(ph2, s2, { ai: "Phe2", v: 800, ref: "1055", crit: 0 });   // đã học: dùng số server
  assert.equal(ph2.nguoi.get("Phe2").hp, 900 - Math.round(150 * 2.5));
  ph2.nguoi.get("Phe2").hp = 900;
  p.satThuongNguoiTK(ph2, s2, { ai: "Phe2", v: 3000, ref: "2222", crit: 0 });   // chưa học: bỏ đòn
  assert.equal(ph2.nguoi.get("Phe2").hp, 900, "chiêu chưa học phải không gây sát thương");
});

await kiem("trạng thái gửi client có MÁU BOT (id >= 9000) để thấy máu bot giảm sau tkd", async () => {
  const p3 = new mod.Phong({}, env);
  const s3 = { ten: "Nguoi1", uid: 1, zone: 380, o: 0, phongTK: null, ws: { send: () => {} } };
  tkActorFixture(s3);
  p3.socks.add(s3);
  await p3.vaoPhongTK(s3);
  const ph3 = p3.phongTK.get(380);
  const id = ph3.bot[0][0];
  ph3.botHP.set(id, 500000);
  p3.satThuongBinhTK(s3, tkPacket(s3,{ d: [[id, 1, "", 0]] }));
  assert.ok(ph3.botHP.get(id) < 500000, "máy chủ phải trừ máu bot");
  const st = p3.goiPTK(ph3, "Nguoi1");
  const row = st.hp.find((r) => Number(r[0]) === id);
  assert.ok(row, "thiếu dòng máu bot trong trạng thái (client sẽ không thấy máu giảm)");
  assert.equal(row[1], Math.max(0, Math.round(ph3.botHP.get(id))), "máu gửi phải bằng máu máy chủ");
  assert.ok(row[2] > 0, "phải có máu tối đa");
  assert.ok(st.bot.length >= 6, "trường `bot` phải có danh sách bot (trước đây bị ghi đè rỗng)");
});

console.log(process.exitCode ? "CÓ LỖI" : `tất cả ${ok} kiểm tra đạt`);
process.exit(process.exitCode || 0);
