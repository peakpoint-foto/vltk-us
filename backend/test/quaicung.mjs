// Quái chung lớp 1: chủ bãi sinh, máy chủ giữ máu + chia EXP — node --import ./register.mjs quaicung.mjs
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { makeDB } from "./d1shim.mjs";
const mod = await import("../src/index.js");
const { QUAI_CHUNG } = await import("../src/phong/quai-chung.js");
const { mauQuai } = await import('../src/mobhp.js');
const { GH } = await import('../src/gioihan.js');
const db = makeDB(fileURLToPath(new URL("../schema.sql", import.meta.url)));
await db.prepare('INSERT INTO users(id,ten,muoi,bam) VALUES(1,?,?,?)').bind('ChuBai','fixture','fixture').run();
await db.prepare('INSERT INTO users(id,ten,muoi,bam) VALUES(2,?,?,?)').bind('Nguoi2','fixture','fixture').run();
for(const id of [1,2]) await db.prepare('INSERT INTO characters(user_id,slot,data) VALUES(?,0,?)').bind(id,JSON.stringify({name:id===1?'ChuBai':'Nguoi2',lvl:60,exp:0,bag:[],equip:{}})).run();
const env = {REALM_COMPAT:'1', DB: db, SESSION_KEY: "k", SESSION_TTL: "604800", PHONG: { idFromName: (n) => n, get: () => ({ fetch: async () => new Response("{}") }) }, ASSETS: { fetch: async () => new Response("", { status: 404 }) } };
const p = new mod.Phong({}, env);
let ok = 0; const kiem = (ten, f) => Promise.resolve().then(f).then(() => { ok++; console.log("  ok  " + ten); }, (e) => { console.log("  LOI " + ten + ": " + e.message); process.exitCode = 1; });
const log = [];
const sock = (ten, lvl, dmg) => ({ uid: ten === 'ChuBai' ? 1 : 2, o: 0, ten, lvl, zone: 319, chiso: { dmg }, skills: {}, ws: { send: (x) => log.push(JSON.parse(x)) } });
const a = sock("ChuBai", 60, [1000, 2000]), b = sock("Nguoi2", 60, [1000, 2000]);
p.socks.add(a); p.socks.add(b);

await kiem("chủ bãi sinh quái: máy chủ cấp mã u, giữ máu, gửi cả bãi qua kênh `qc`", async () => {
  QUAI_CHUNG.vao(p, a, 319);
  QUAI_CHUNG.sinh(p, 319, [[588, 60, 0, 180000, 100, 200, 0, 0], [588, 60, 0, 180000, 120, 220, 0, 0]], a);
  const q = p.qc.get(319);
  assert.equal(q.mobs.size, 2);
  const tin = log.filter((x) => x.t === "qc").pop();
  assert.ok(tin && tin.p.q.length === 2, "không gửi trạng thái qc");
  const first = [...q.mobs.values()][0];
  assert.equal(first.lvl, 75);
  assert.equal(tin.p.q[0][4], Math.min(5e6, mauQuai(588, first.se, 75) * GH.qc.heSoMau), 'server hpMax');
  assert.deepEqual(tin.p.hp[0], [1, first.hpMax]);
});

await kiem("sát thương quái chung: khai 9.999.999 bị cắt theo chỉ số máy chủ, trừ máu đúng", async () => {
  const q = p.qc.get(319), m = [...q.mobs.values()][0];
  const before = m.hp;
  QUAI_CHUNG.dam(p, a, 319, { d: [[m.u, 9_999_999]] });
  const toiDa = Math.round(1500 * 1);   // sát thương MÁY CHỦ tính (satThuongPvp) — không dùng số client khai
  assert.equal(m.hp, Math.max(0, before - toiDa), "máu phải trừ đúng mức máy chủ tính " + toiDa);
  assert.equal(q.mobs.size, 2, "máu còn thì quái vẫn sống");
});

await kiem("hạ quái chung: EXP chia theo % sát thương, vào `qcKq` của nhịp (không phải kênh)", async () => {
  const q = p.qc.get(319), m = [...q.mobs.values()][0];
  m.hp = 1;
  QUAI_CHUNG.dam(p, a, 319, { d: [[m.u, 5000]] });
  assert.equal(q.mobs.size, 1, "quái chết phải rời danh sách (còn 1 con)");
  assert.ok(p.qcCho.get("ChuBai") && p.qcCho.get("ChuBai").kn > 0);
  const res = await p.fetch(new Request("https://p/nhip", { method: "POST", body: JSON.stringify({ ten: "ChuBai", zone: 319, lvl: 60 }) }));
  const j = await res.json();
  assert.ok(j.qcKq && j.qcKq.kn > 0, JSON.stringify(j).slice(0, 200));
  assert.ok(j.qcKq.tin.length >= 1);
  const res2 = await p.fetch(new Request("https://p/nhip", { method: "POST", body: JSON.stringify({ ten: "ChuBai", zone: 319, lvl: 60 }) }));
  assert.equal((await res2.json()).qcKq, undefined, "chỉ trả thưởng 1 lần");
});

await kiem("qcVao: trả đủ trạng thái; qcBo: bỏ quái; giới hạn cap 8 con thường/bãi", async () => {
  log.length = 0;
  QUAI_CHUNG.vao(p, b, 319);
  assert.ok(log.length && log[0].p.q.length === 1, "qcVao phải trả danh sách hiện có");
  const q = p.qc.get(319), u = [...q.mobs.keys()][0];
  QUAI_CHUNG.bo(p, 319, [u], a);
  assert.equal(q.mobs.size, 0);
  const ds = Array.from({ length: 12 }, () => [588, 60, 0, 180000, 1, 1, 0, 0]);
  for (let i = 0; i < 6; i++) QUAI_CHUNG.sinh(p, 319, ds, a);   // reject over the server's maintenance cap
  assert.equal(q.mobs.size, 8, "phải chặn ở cap 8 con thường");
});

await kiem("luật gửi client phải bật bãi quái chung (trước đây quaiChung = {} nên client không bao giờ vào chế độ chung)", async () => {
  const { svInfo } = await import("../src/util.js");
  const lc = svInfo({}).luat.quaiChung || {};
  assert.ok(Array.isArray(lc.bai) && lc.bai.includes(319), "phải có bãi 319 trong quaiChung.bai: " + JSON.stringify(lc));
  const fs = await import("node:fs");
  const main = fs.readFileSync(new URL("../../src/game/main.js", import.meta.url), "utf8");
  assert.match(main, /const laQc = \(z\) => !!z && \(\(\(luat\(\)\.quaiChung \|\| \{\}\)\.bai\) \|\| \[\]\)\.includes\(z\.id\)/, "client phải đọc quaiChung.bai để bật chế độ chung");
});

await kiem("thưởng quái chung ghi theo KHOÁ TÀI KHOẢN (WS có X-Tk), khớp `ten` của nhịp (nd.ten)", async () => {
  const p2 = new mod.Phong({}, env);
  const s2 = { ten: "NhanVatQ", tk: "taikhoanq", uid: 9, o: 0, zone: 319, lvl: 60, chiso: { dmg: [1000, 2000] }, skills: {}, ws: { send: () => {} } };
  QUAI_CHUNG.vao(p2, s2, 319);
  QUAI_CHUNG.sinh(p2, 319, [[588, 60, 0, 1000, 100, 100, 0, 0]], s2);
  const q2 = p2.qc.get(319), m2 = [...q2.mobs.values()][0];
  m2.hp = 1;
  QUAI_CHUNG.dam(p2, s2, 319, { d: [[m2.u, 1]] });
  assert.ok(p2.qcCho.get("taikhoanq"), "thưởng phải nằm dưới khoá tài khoản");
  assert.equal(p2.qcCho.get("NhanVatQ"), undefined, "không được ghi theo tên nhân vật");
});

console.log(process.exitCode ? "CÓ LỖI" : `tất cả ${ok} kiểm tra đạt`);
process.exit(process.exitCode || 0);
