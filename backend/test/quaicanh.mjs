// Quái Cảnh (mcv) mô hình tối thiểu: node --import ./register.mjs quaicanh.mjs
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { makeDB } from "./d1shim.mjs";
const mod = await import("../src/index.js");
const { QUAI_CANH } = await import("../src/phong/quai-canh.js");
const db = makeDB(fileURLToPath(new URL("../schema.sql", import.meta.url)));
const env = {REALM_COMPAT:'1', DB: db, SESSION_KEY: "k", SESSION_TTL: "604800", PHONG: { idFromName: (n) => n, get: () => ({ fetch: async () => new Response("{}") }) }, ASSETS: { fetch: async () => new Response("", { status: 404 }) } };
const p = new mod.Phong({}, env);
let ok = 0; const kiem = (ten, f) => Promise.resolve().then(f).then(() => { ok++; console.log("  ok  " + ten); }, (e) => { console.log("  LOI " + ten + ": " + e.message); process.exitCode = 1; });
const sock = (ten, lvl, dmg) => ({ uid:1,o:0,characterId:1,ten, lvl, zone: 53, chiso: { dmg }, skills: {}, ws: { send() {} } });

await kiem("mở đợt quái cảnh ở bãi 53: số con theo GH.mcv, máu = mob-hp × GH.qc.heSoMau", async () => {
  const t = await QUAI_CANH.tick(p, "Nguoi1", 53);
  assert.ok(t && t.mcv, "không trả mcv");
  assert.equal(t.mcv.ds.length, 4);
  assert.equal(t.mcv.bai, 53, "phải có `bai` để client coi là 'đang ở bãi' (laTo) — thiếu thì đòn không gửi");
  assert.equal(t.mcv.ket, 0, "phải có `ket` (client bỏ qua khi ket)");
  const hp = t.mcv.ds[0][5];
  assert.ok(hp > 1000, "máu " + hp);
  assert.equal(t.mcv.ds[0][1], 53);
});

await kiem("sát thương quái cảnh: khai 9.999.999 bị cắt theo chiso, trừ máu đúng", async () => {
  const s = p.mcv, m = [...s.ds.values()][0], a = sock("Nguoi1", 60, [1000, 2000]);
  m.mau = 1_000_000; m.mauMax = 1_000_000;
  const truoc = m.mau;
  await QUAI_CANH.dam(p, a, { u: m.u, d: 9_999_999 });
  assert.equal(truoc - m.mau, Math.max(1, Math.round(1500 * 2) * 50));
});

await kiem("hạ quái cảnh: máy chủ xếp EXP vào nhịp (`mcvKq`), chỉ 1 lần", async () => {
  const s = p.mcv, m = [...s.ds.values()][0], a = sock("Nguoi1", 60, [1000, 2000]);
  m.mau = 1;
  await QUAI_CANH.dam(p, a, { u: m.u, d: 5000 });
  assert.equal(m.hoi, 1, "phải đánh dấu đã hạ");
  const t = await QUAI_CANH.tick(p, "Nguoi1", 53);
  assert.ok(t.mcvKq && t.mcvKq.kn > 0, JSON.stringify(t).slice(0, 200));
  const t2 = await QUAI_CANH.tick(p, "Nguoi1", 53);
  assert.equal(t2.mcvKq, undefined, "chỉ trả thưởng 1 lần");
});

await kiem("bãi khác không có quái cảnh", async () => {
  assert.equal(await QUAI_CANH.tick(p, "Nguoi1", 11), null);
});

await kiem("snapshot legacy D1 vẫn nạp được con đã hạ và thưởng còn chờ", async () => {
  const p1 = new mod.Phong({}, env);
  const a = { uid:1,o:0,characterId:1,ten: "Nguoi1", lvl: 60, zone: 53, chiso: { dmg: [1000, 2000] }, skills: {}, ws: { send() {} } };
  await QUAI_CANH.tick(p1, "Nguoi1", 53);
  const m = [...p1.mcv.ds.values()][0];
  m.mau = 1; await QUAI_CANH.dam(p1, a, { u: m.u, d: 5000 });
  await QUAI_CANH.luu(p1);
  const p2 = new mod.Phong({}, env);          // nạp snapshot D1 tương thích cũ
  await QUAI_CANH.nap(p2);
  assert.equal(QUAI_CANH.lay(p2).ds.get(m.u).hoi, 1, "phải nhớ con đã hạ");
  const t2 = await QUAI_CANH.tick(p2, "Nguoi1", 53);
  assert.ok(t2.mcvKq && t2.mcvKq.kn > 0, "thưởng phải còn sau khi tạo lại DO");
});

await kiem("hạ 1 con -> thưởng ghi theo KHOÁ TÀI KHOẢN, nhịp đọc đúng (không lệch tên nhân vật)", async () => {
  const p3 = new mod.Phong({}, env);
  const a = { uid:1,o:0,characterId:1,ten: "NhanVatX", tk: "taikhoan1", lvl: 60, zone: 53, chiso: { dmg: [1000, 2000] }, skills: {}, ws: { send() {} } };
  await QUAI_CANH.tick(p3, "taikhoan1", 53);
  const m = [...QUAI_CANH.lay(p3).ds.values()][0];
  m.mau = 1;
  await QUAI_CANH.dam(p3, a, { u: m.u, d: 5000 });
  assert.ok(p3.mcvCho.get("taikhoan1"), "thưởng phải nằm dưới khoá tài khoản");
  assert.equal(p3.mcvCho.get("NhanVatX"), undefined, "không được ghi theo tên nhân vật");
  const t = await QUAI_CANH.tick(p3, "taikhoan1", 53);
  assert.ok(t.mcvKq && t.mcvKq.kn > 0, "nhịp phải lấy được thưởng");
});

console.log(process.exitCode ? "CÓ LỖI" : `tất cả ${ok} kiểm tra đạt`);
process.exit(process.exitCode || 0);
