// qua-tat phải ghi từng nhân vật có CAS theo ver (không đè bản chụp cũ); quan-tri/nv chỉ chạy khi bật devtool và có nhat_ky.
//   node --import ./backend/test/register.mjs backend/test/quantri-ghi-nguyen.mjs
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { makeDB } from "./d1shim.mjs";
import { quanTri } from "../src/api/quantri.js";

const schema = fileURLToPath(new URL("../schema.sql", import.meta.url));

function taoMoiTruong(opts = {}) {
  const db = makeDB(schema);
  const sau = { dem: 0, moi: null };       // moi(uid, slot): chạy đồng bộ ngay sau lần đọc `data` nhân vật (mô phỏng bán/chuyển đồ chen vào)
  const boc = (st) => {
    const chay = (k) => async (...a) => {
      const r = await st[k](...a);
      if (sau.moi && /FROM characters/i.test(st._sql) && /\bdata\b/.test(st._sql.split(/FROM/i)[0]) && !/^\s*UPDATE/i.test(st._sql)) {
        const dong = r && r.results ? r.results : (r ? [r] : []);
        for (const d of dong) { if (d && d.data !== undefined) sau.moi(d, st._args); }
      }
      return r;
    };
    return { bind: (...a) => boc(st.bind(...a)), first: chay("first"), all: chay("all"), run: st.run, _sql: st._sql, _args: st._args };
  };
  const env = { DB: { ...db, prepare: (sql) => boc(db.prepare(sql)) }, ...opts };
  return { db, env, sau };
}

async function goi(env, viec, body) {
  const request = new Request("https://x/api/quan-tri/" + viec, { method: "POST", body: JSON.stringify(body) });
  const res = await quanTri({ request, env, nd: { id: 1, ten: "qt", admin: 1 }, goc: "quan-tri/" + viec, url: new URL("https://x/api/quan-tri/" + viec) });
  return { status: res.status, j: await res.json() };
}

async function themNv(db, uid, slot, hero) {
  await db.prepare("INSERT INTO characters (user_id, slot, data) VALUES (?,?,?)").bind(uid, slot, JSON.stringify(hero)).run();
}
const docNv = async (db, uid, slot) => JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = ?").bind(uid, slot).first()).data);

async function khoiTao(opts) {
  const m = taoMoiTruong(opts);
  await m.db.prepare("INSERT INTO users (id, ten, muoi, bam, admin) VALUES (1,'qt','m','b',1)").run().catch(() => {});
  await m.db.prepare("INSERT INTO users (id, ten, muoi, bam) VALUES (2,'a','m','b')").run().catch(() => {});
  await m.db.prepare("INSERT INTO users (id, ten, muoi, bam) VALUES (3,'b','m','b')").run().catch(() => {});
  await themNv(m.db, 2, 0, { name: "A", gold: 100, xu: 0, bag: [{ u: 777, n: 1, k: "srv:777" }] });
  await themNv(m.db, 3, 0, { name: "B", gold: 5, xu: 0, bag: [] });
  return m;
}

let ok = 0;
const kiem = async (ten, f) => { try { await f(); ok++; console.log("PASS " + ten); } catch (e) { console.log("FAIL " + ten + " — " + e.message + "\n" + (e.stack || "").split("\n").slice(1, 3).join("\n")); process.exitCode = 1; } };

await kiem("qua-tat: bán đồ chen giữa đọc và ghi không bị khôi phục (không nhân bản), quà vẫn được cộng", async () => {
  const { db, env, sau } = await khoiTao();
  let da = false;
  sau.moi = (d, args) => {
    if (da || !/"name":"A"/.test(d.data)) return;
    da = true;
    const h = JSON.parse(d.data);
    h.bag = h.bag.filter((m) => m.u !== 777); h.gold += 50;          // A bán món 777 được 50 vàng
    db.raw.prepare("UPDATE characters SET data = ?, ver = ver + 1 WHERE user_id = 2 AND slot = 0").run(JSON.stringify(h));
  };
  const r = await goi(env, "qua-tat", { ai: "tat", tien: 10, mon: [{ u: 5, n: 1 }] });
  assert.equal(r.status, 200, JSON.stringify(r.j));
  assert.ok(da, "giả lập bán phải chạy");
  const a = await docNv(db, 2, 0);
  assert.equal(a.bag.find((m) => m.u === 777), undefined, "món đã bán không được trở lại túi");
  assert.equal(a.gold, 160, "vàng = 100 + 50 bán + 10 quà");
  assert.equal(a.bag.find((m) => m.u === 5).n, 1, "quà món vẫn được cộng đúng một lần");
  assert.equal((await docNv(db, 3, 0)).gold, 15);
});

await kiem("qua-tat: xung đột kéo dài thì dừng sau số lần giới hạn, ghi nhật ký, không treo", async () => {
  const { db, env, sau } = await khoiTao();
  let lan = 0;
  sau.moi = (d) => {
    if (!/"name":"A"/.test(d.data)) return;
    lan++;
    const h = JSON.parse(d.data); h.gold += 1;
    db.raw.prepare("UPDATE characters SET data = ?, ver = ver + 1 WHERE user_id = 2 AND slot = 0").run(JSON.stringify(h));
  };
  const r = await goi(env, "qua-tat", { ai: "tat", tien: 10 });
  assert.equal(r.status, 200, JSON.stringify(r.j));
  assert.ok(lan >= 2 && lan <= 10, "số lần thử phải có giới hạn, thực tế " + lan);
  assert.equal((await docNv(db, 3, 0)).gold, 15, "nhân vật khác vẫn nhận quà");
  const nk = await db.prepare("SELECT chi_tiet FROM nhat_ky WHERE viec = 'qua-tat'").first();
  assert.match(nk.chi_tiet, /1 nhân vật/);
  assert.match(nk.chi_tiet, /bỏ qua 1/);
});

await kiem("qua-tat: nhân vật bị xóa rồi tạo lại cùng ô giữa hai lần thử -> nhân vật mới KHÔNG nhận quà", async () => {
  const { db, env, sau } = await khoiTao();
  let da = false;
  sau.moi = (d) => {
    if (da || !/"name":"A"/.test(d.data)) return;
    da = true;
    db.raw.prepare("DELETE FROM characters WHERE user_id = 2 AND slot = 0").run();
    db.raw.prepare("INSERT INTO characters (user_id, slot, data) VALUES (2, 0, ?)").run(JSON.stringify({ name: "A2", gold: 0, xu: 0, bag: [] }));
  };
  const r = await goi(env, "qua-tat", { ai: "tat", tien: 10 });
  assert.equal(r.status, 200, JSON.stringify(r.j));
  assert.ok(da);
  const moi = await docNv(db, 2, 0);
  assert.equal(moi.name, "A2");
  assert.equal(moi.gold, 0, "nhân vật thay thế không được nhận quà");
  assert.equal((await docNv(db, 3, 0)).gold, 15);
  assert.match(r.j.msg, /bỏ qua 1/);
  const nk = await db.prepare("SELECT chi_tiet FROM nhat_ky WHERE viec = 'qua-tat'").first();
  assert.match(nk.chi_tiet, /bỏ qua 1/);
});

await kiem("qua-tat: số truy vấn như base (1 SELECT + 1 UPDATE mỗi nhân vật khi không xung đột)", async () => {
  const { env } = await khoiTao();
  const sqls = [];
  const goc = env.DB.prepare;
  env.DB.prepare = (sql) => { sqls.push(sql); return goc(sql); };
  await goi(env, "qua-tat", { ai: "tat", tien: 10 });
  const chars = sqls.filter((q) => /characters/.test(q));
  assert.equal(chars.length, 1 + 2, chars.join("\n"));
});

await kiem("qua-tat: không xung đột thì cộng quà cho mọi nhân vật, ver tăng 1", async () => {
  const { db, env } = await khoiTao();
  const v0 = (await db.prepare("SELECT ver FROM characters WHERE user_id = 2").first()).ver;
  const r = await goi(env, "qua-tat", { ai: "tat", tien: 10, xu: 0, mon: [{ u: 5, n: 2 }] });
  assert.equal(r.j.msg, "Đã gửi cho 2 nhân vật");
  assert.equal((await docNv(db, 2, 0)).gold, 110);
  assert.equal((await docNv(db, 3, 0)).bag[0].n, 2);
  const v1 = (await db.prepare("SELECT ver FROM characters WHERE user_id = 2").first()).ver;
  assert.equal(v1, v0 + 1);
});

await kiem("quan-tri/nv: tắt devtool (production) -> 403, không ghi DB", async () => {
  const { db, env } = await khoiTao();
  await themNv(db, 1, 0, { name: "Admin", gold: 1, bag: [] });
  const r = await goi(env, "nv", { o: 0, hero: { name: "Admin", gold: 999999999, bag: [] } });
  assert.equal(r.status, 403);
  assert.equal(r.j.ma, "devtool-off");
  assert.equal((await docNv(db, 1, 0)).gold, 1);
});

await kiem("quan-tri/nv: bật devtool (staging) -> ghi được và có nhat_ky", async () => {
  const { db, env } = await khoiTao({ QUAN_TRI_DEVTOOL: "1" });
  await themNv(db, 1, 0, { name: "Admin", gold: 1, bag: [] });
  const r = await goi(env, "nv", { o: 0, hero: { name: "Admin", gold: 42, bag: [] } });
  assert.equal(r.status, 200, JSON.stringify(r.j));
  assert.equal((await docNv(db, 1, 0)).gold, 42);
  const nk = await db.prepare("SELECT boi, chi_tiet FROM nhat_ky WHERE viec = 'nv'").first();
  assert.ok(nk, "phải có dòng nhật ký viec = nv");
  assert.equal(nk.boi, "qt");
});

await kiem("quan-tri/nv: ô không có nhân vật -> 404, không ghi nhat_ky", async () => {
  const { db, env } = await khoiTao({ QUAN_TRI_DEVTOOL: "1" });
  const r = await goi(env, "nv", { o: 2, hero: { name: "X" } });
  assert.equal(r.status, 404);
  assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM nhat_ky WHERE viec = 'nv'").first()).n, 0);
});

console.log(`quantri-ghi-nguyen: ${ok} ok`);
