// Kiểm M3 "handler trọn gói" 4 NPC Tương Dương: node --import ./register.mjs npchang.mjs
// mua (trừ lượng, +món) · thiếu tiền · bán (+lượng, -món) · ghép (đủ/thiếu nguyên liệu) ·
// đổi điểm Tống Kim (bảng tong_kim) · đổi điểm Phúc Duyên (hero.pd.diem) · sai bản đồ · chưa đăng nhập
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { makeDB } from "./d1shim.mjs";
const mod = await import("../src/index.js");
const db = makeDB(fileURLToPath(new URL("../schema.sql", import.meta.url)));
const phongs = new Map();
const env = { DB: db, SESSION_KEY: "k", SESSION_TTL: "604800", TEST_MODE: "1",
  PHONG: { idFromName: (n) => n, get: (id) => { if (!phongs.has(id)) phongs.set(id, new mod.Phong({}, env)); const i = phongs.get(id); return { fetch: (a, b) => i.fetch(a instanceof Request ? a : new Request(a, b)) }; } },
  ASSETS: { fetch: async () => new Response("", { status: 404 }) } };
const jar = {};
async function goi(ai, ph, duong, body) {
  if(duong==="/api/npc-hang"&&jar[ai]&&body?.viec!=="ds"&&!body?.npcToken){const menu=await goi(ai,"POST",duong,{o:body.o??0,npc:body.npc,viec:"ds"});if(menu.status===200)body={...body,cid:menu.j.npcOp.cid,npcToken:menu.j.npcOp.token};}
  const res = await mod.default.fetch(new Request("https://t" + duong, { method: ph, headers: { "Content-Type": "application/json", ...(jar[ai] ? { Cookie: jar[ai] } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) }), env);
  const sc = res.headers.get("Set-Cookie"); if (sc) jar[ai] = sc.split(";")[0];
  return { status: res.status, j: await res.json().catch(() => null) };
}
let ok = 0; const kiem = (ten, f) => f().then(() => { ok++; console.log("  ok  " + ten); }, (e) => { console.log("  LOI " + ten + ": " + e.message); process.exitCode = 1; });

const hero = (z = 78, gold = 500000) => ({ name: "Hnh", lvl: 60, exp: 0, gold, xu: 0, bag: [], equip: {}, skills: {}, attr: {}, pd: { diem: 0 }, viTri: { z, x: 48000, y: 102000 }, srv: { vt: { z, x: 48000, y: 102000, t: Date.now() } } });
const uid = async () => (await db.prepare("SELECT id FROM users WHERE ten = 'nh1'").first()).id;
const docHero = async () => JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(await uid()).first()).data);
const suaHero = async (f) => { const h = await docHero(); f(h); await db.prepare("UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0").bind(JSON.stringify(h), await uid()).run(); };

await goi("u", "POST", "/api/dang-ky", { ten: "nh1", mk: "secret123" });
await goi("u", "POST", "/api/nv/0", { hero: hero() });

await kiem("chưa đăng nhập -> 401", async () => {
  const r = await goi("khach", "POST", "/api/npc-hang", { o: 0, npc: "thao-duoc", viec: "ds" });
  assert.equal(r.status, 401);
});
await kiem("sai bản đồ -> 409 (phải tới đúng thành của NPC)", async () => {
  await suaHero((h) => { h.srv.vt = { z: 53, x: 1, y: 1, t: Date.now() }; });
  const r = await goi("u", "POST", "/api/npc-hang", { o: 0, npc: "thao-duoc", viec: "ds" });
  assert.equal(r.status, 409, JSON.stringify(r.j));
  assert.equal(r.j.ma, "sai-ban-do");
  await suaHero((h) => { h.srv.vt = { z: 78, x: 48000, y: 102000, t: Date.now() }; });
});
await kiem("xem bảng hàng: có món bán/mua đúng giá PC (Thảo Dược 100.000)", async () => {
  const r = await goi("u", "POST", "/api/npc-hang", { o: 0, npc: "thao-duoc", viec: "ds" });
  assert.equal(r.status, 200, JSON.stringify(r.j));
  assert.equal(r.j.ban[0].k, "ms:9001");
  assert.equal(r.j.ban[0].gia, 100000);
  assert.equal(r.j.ban[0].ten, "Thảo Dược");
  assert.equal(r.j.mua[0].k, "ms:9002");
});
await kiem("mua 2 Thảo Dược: trừ 200.000 lượng, +2 món", async () => {
  const truoc = (await docHero()).gold;
  const r = await goi("u", "POST", "/api/npc-hang", { o: 0, npc: "thao-duoc", viec: "mua", k: "ms:9001", n: 2 });
  assert.equal(r.status, 200, JSON.stringify(r.j));
  const h = await docHero();
  assert.equal(h.gold, truoc - 200000);
  assert.equal(h.bag.find((b) => b.k === "ms:9001").n, 2);
});
await kiem("thiếu tiền -> 409", async () => {
  await suaHero((h) => { h.gold = 1000; });
  const r = await goi("u", "POST", "/api/npc-hang", { o: 0, npc: "thao-duoc", viec: "mua", k: "ms:9001", n: 1 });
  assert.equal(r.status, 409);
  assert.equal(r.j.ma, "thieu-tien");
  await suaHero((h) => { h.gold = 500000; });
});
await kiem("bán 1 Sát Thủ Giản: +100.000 lượng, -1 món", async () => {
  await suaHero((h) => { h.bag.push({ u: 999999, k: "ms:9002", n: 3 }); });
  const truoc = (await docHero()).gold;
  const r = await goi("u", "POST", "/api/npc-hang", { o: 0, npc: "thao-duoc", viec: "ban", k: "ms:9002", n: 1 });
  assert.equal(r.status, 200, JSON.stringify(r.j));
  const h = await docHero();
  assert.equal(h.gold, truoc + 100000);
  assert.equal(h.bag.find((b) => b.k === "ms:9002").n, 2);
});
await kiem("bán nhiều hơn số đang có -> chỉ bán số đang có (2), không báo lỗi", async () => {
  const truoc = (await docHero()).gold;
  const r = await goi("u", "POST", "/api/npc-hang", { o: 0, npc: "thao-duoc", viec: "ban", k: "ms:9002", n: 99 });
  assert.equal(r.status, 200, JSON.stringify(r.j));
  const h = await docHero();
  assert.equal(h.gold, truoc + 200000);
  assert.equal(h.bag.some((b) => b.k === "ms:9002"), false);
});
await kiem("bán món không có trong túi -> 409", async () => {
  const r = await goi("u", "POST", "/api/npc-hang", { o: 0, npc: "thao-duoc", viec: "ban", k: "ms:9002", n: 1 });
  assert.equal(r.status, 409, JSON.stringify(r.j));
  assert.equal(r.j.ma, "khong-co-mon");
});
await kiem("ghép 100 Bầu Rượu: thiếu nguyên liệu -> 409", async () => {
  const r = await goi("u", "POST", "/api/npc-hang", { o: 0, npc: "tuy-tien", viec: "ghep", id: "bau-ruou" });
  assert.equal(r.status, 409);
  assert.equal(r.j.ma, "thieu-nguyen-lieu");
});
await kiem("ghép 100 Bầu Rượu: đủ 200 Gạo + 300 Nước + 100 Men -> -nguyên liệu, +100 rượu", async () => {
  await suaHero((h) => { h.bag.push({ u: 999001, k: "ms:9003", n: 200 }, { u: 999002, k: "ms:9004", n: 300 }, { u: 999003, k: "ms:9005", n: 100 }); });
  const r = await goi("u", "POST", "/api/npc-hang", { o: 0, npc: "tuy-tien", viec: "ghep", id: "bau-ruou" });
  assert.equal(r.status, 200, JSON.stringify(r.j));
  const h = await docHero();
  const ruou=h.bag.filter(b=>b.k==='ms:9006');
  assert.equal(ruou.reduce((n,b)=>n+b.n,0),100);
  assert.ok(ruou.every(b=>b.n<=99));
  assert.equal(h.bag.some((b) => b.k === "ms:9003" || b.k === "ms:9004" || b.k === "ms:9005"), false);
});
await kiem("đổi điểm Tống Kim 500 -> 1 Vân Niên (trừ điểm trong bảng tong_kim)", async () => {
  await db.prepare("INSERT INTO tong_kim (user_id, slot, phe, diem, luc) VALUES (?,0,0,500,datetime('now'))").bind(await uid()).run();
  const r = await goi("u", "POST", "/api/npc-hang", { o: 0, npc: "duoc-su", viec: "doi", ra: "ms:9007" });
  assert.equal(r.status, 200, JSON.stringify(r.j));
  const tk = await db.prepare("SELECT diem FROM tong_kim WHERE user_id = ? AND slot = 0").bind(await uid()).first();
  assert.equal(tk.diem, 0);
  assert.equal((await docHero()).bag.find((b) => b.k === "ms:9007").n, 1);
});
await kiem("thiếu điểm Tống Kim -> 409", async () => {
  const r = await goi("u", "POST", "/api/npc-hang", { o: 0, npc: "duoc-su", viec: "doi", ra: "ms:9007" });
  assert.equal(r.status, 409);
  assert.equal(r.j.ma, "thieu-diem");
});
await kiem("đổi 3.000 điểm Phúc Duyên -> 1 Cà rốt tiên", async () => {
  await suaHero((h) => { h.pd = { diem: 3000 }; });
  const r = await goi("u", "POST", "/api/npc-hang", { o: 0, npc: "nong-dan", viec: "doi", ra: "ms:9008" });
  assert.equal(r.status, 200, JSON.stringify(r.j));
  const h = await docHero();
  assert.equal(h.pd.diem, 0);
  assert.equal(h.bag.find((b) => b.k === "ms:9008").n, 1);
});
// Strict-schema capacity, failure and concurrency regressions: inventory-conservation.mjs.
console.log(`npchang: ${ok} ca đạt`);
