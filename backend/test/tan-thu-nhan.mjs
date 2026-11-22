// /api/tan-thu viec "nhan" qua Worker (dispatcher thật): nhân vật mới, nhận bù, túi đầy, thử lại, thứ tự nhan2 -> nhan.
// Hồi quy #63: nhánh "nhan" dùng TUI_HOI.k / THAN_HANH.k (không tồn tại, chỉ có .khoa) nên luôn trả 409 het-o.
import assert from "node:assert/strict";
import {fileURLToPath} from "node:url";
import {makeDB} from "./d1shim.mjs";
import worker from "../src/index.js";
import {TUI_HOI} from "../src/tui-hoi.js";
import {THAN_HANH} from "../src/than-hanh.js";
import {TAN_THU_ZONE} from "../src/tan-thu.js";

const db = makeDB(fileURLToPath(new URL("../schema.sql", import.meta.url)));
const env = {REALM_COMPAT: "1", DB: db, SESSION_KEY: "k", SESSION_TTL: "604800",
  PHONG: {idFromName: n => n, get: () => ({fetch: async () => new Response("{}")})},
  ASSETS: {fetch: async () => new Response("", {status: 404})}};
let cookie = "", pass = 0;
const ok = m => { pass++; console.log("PASS", m); };
const call = async (path, body) => {
  const r = await worker.fetch(new Request("https://t/api/" + path, {method: "POST",
    headers: {"Content-Type": "application/json", ...(cookie ? {Cookie: cookie} : {})}, body: JSON.stringify(body)}), env);
  const sc = r.headers.get("Set-Cookie");
  if (sc) cookie = sc.split(";")[0];
  return {status: r.status, j: await r.json().catch(() => null)};
};

assert.equal((await call("dang-ky", {ten: "tanthunhan", mk: "secret123"})).status, 200);
const uid = (await db.prepare("SELECT id FROM users WHERE ten = 'tanthunhan'").first()).id;
// công tắc tan-thu mặc định TẮT (MAC_DINH_TAT): bật như quản trị làm
await db.prepare("INSERT INTO cau_hinh(khoa,gia) VALUES('cong_tac',?) ON CONFLICT(khoa) DO UPDATE SET gia=excluded.gia")
  .bind(JSON.stringify({"tan-thu": true})).run();

const baseHero = (srv = {}, bag = []) => ({name: "TanThu", lvl: 10, gold: 0, series: 0, bag, equip: {},
  viTri: {z: TAN_THU_ZONE, x: 7548, y: 3966},
  srv: {vt: {z: TAN_THU_ZONE, x: 7548, y: 3966, t: Date.now(), credit: 0}, mau: {hp: 100, mp: 50, t: Date.now()}, ...srv}});
const write = h => db.prepare("INSERT INTO characters(user_id,slot,data) VALUES(?,0,?) ON CONFLICT(user_id,slot) DO UPDATE SET data=excluded.data")
  .bind(uid, JSON.stringify(h)).run();
const read = async () => JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id=? AND slot=0").bind(uid).first()).data);
const count = (h, k) => h.bag.filter(b => b.k === k).reduce((s, b) => s + Number(b.n), 0);
const full = () => Array.from({length: 60}, (_, i) => ({u: 100 + i, k: "ms:72", n: 1}));

assert.equal(typeof TUI_HOI.khoa, "string");
assert.equal(typeof THAN_HANH.khoa, "string");

// 1) nhân vật mới: vũ khí + Tiên Thảo Lộ + Túi hồi + Thần Hành Phù, một lần
await write(baseHero());
let r = await call("tan-thu", {o: 0, viec: "nhan", vk: "kiem"});
assert.equal(r.status, 200, JSON.stringify(r.j));
let h = await read();
assert.equal(count(h, TUI_HOI.khoa), 1, "Túi hồi");
assert.equal(count(h, THAN_HANH.khoa), 1, "Thần Hành Phù");
assert.equal(count(h, "ms:71"), 4, "Tiên Thảo Lộ");
assert.equal(h.srv.tanThu, 1);
assert.equal(h.srv.tanThu2, 1);
ok("nhân vật mới nhận đủ túi hỗ trợ");

// 2) thử lại: từ chối, không cấp thêm
const bagAfter = JSON.stringify(h.bag);
r = await call("tan-thu", {o: 0, viec: "nhan", vk: "kiem"});
assert.equal(r.status, 409);
assert.equal(r.j.ma, "da-nhan");
assert.equal(JSON.stringify((await read()).bag), bagAfter, "túi không đổi khi thử lại");
ok("thử lại sau khi nhận → 409 da-nhan, túi nguyên vẹn");

// 3) nhân vật cũ (đã nhận vũ khí + Tiên Thảo Lộ ở bản trước): nhận bù đúng một lần qua "nhan"
await write(baseHero({tanThu: 1}));
r = await call("tan-thu", {o: 0, viec: "nhan", vk: "kiem"});
assert.equal(r.status, 200, JSON.stringify(r.j));
h = await read();
assert.deepEqual(h.bag.map(b => b.k).sort(), [THAN_HANH.khoa, TUI_HOI.khoa].sort());
assert.equal(h.srv.tanThu2, 1);
r = await call("tan-thu", {o: 0, viec: "nhan", vk: "kiem"});
assert.equal(r.status, 409);
assert.equal((await read()).bag.length, 2);
ok("nhận bù: đúng hai món, một lần");

// 4) túi đầy: từ chối, túi và cờ không đổi
await write(baseHero({}, full()));
const fullBag = JSON.stringify(full());
r = await call("tan-thu", {o: 0, viec: "nhan", vk: "kiem"});
assert.equal(r.status, 409);
assert.equal(r.j.ma, "het-o");
h = await read();
assert.equal(JSON.stringify(h.bag), fullBag);
assert.ok(!h.srv.tanThu && !h.srv.tanThu2);
await write(baseHero({tanThu: 1}, full()));
r = await call("tan-thu", {o: 0, viec: "nhan", vk: "kiem"});
assert.equal(r.status, 409);
assert.equal(r.j.ma, "het-o");
assert.ok(!(await read()).srv.tanThu2);
ok("túi đầy → het-o, không đánh dấu đã nhận (nhân vật mới và nhân vật cũ)");

// 5) bị từ chối vì túi đầy, dọn chỗ rồi nhận lại: không bị khóa
await write(baseHero({}, full()));
assert.equal((await call("tan-thu", {o: 0, viec: "nhan", vk: "kiem"})).status, 409);
await write(baseHero());
r = await call("tan-thu", {o: 0, viec: "nhan", vk: "kiem"});
assert.equal(r.status, 200, JSON.stringify(r.j));
ok("từ chối vì túi đầy rồi nhận lại sau khi có chỗ");

// 6) thứ tự nhan2 -> nhan: không cấp trùng Túi hồi / Thần Hành Phù
await write(baseHero());
r = await call("tan-thu", {o: 0, viec: "nhan2"});
assert.equal(r.status, 200, JSON.stringify(r.j));
r = await call("tan-thu", {o: 0, viec: "nhan", vk: "kiem"});
assert.equal(r.status, 200, JSON.stringify(r.j));
h = await read();
assert.equal(count(h, TUI_HOI.khoa), 1, "Túi hồi không bị cấp trùng");
assert.equal(count(h, THAN_HANH.khoa), 1, "Thần Hành Phù không bị cấp trùng");
assert.equal(count(h, "ms:71"), 4);
assert.equal(h.srv.tanThu, 1);
ok("nhan2 rồi nhan: không cấp trùng");

// 7) sai bãi / sai loại vũ khí vẫn bị chặn như cũ
await write({...baseHero(), viTri: {z: 2, x: 1, y: 1}, srv: {vt: {z: 2, x: 1, y: 1, t: Date.now(), credit: 0}, mau: {hp: 100, mp: 50, t: Date.now()}}});
r = await call("tan-thu", {o: 0, viec: "nhan", vk: "kiem"});
assert.equal(r.status, 409);
assert.equal(r.j.ma, "sai-ban-do");
await write(baseHero());
r = await call("tan-thu", {o: 0, viec: "nhan", vk: "khong-co"});
assert.equal(r.status, 400);
assert.equal(r.j.ma, "sai-vu-khi");
ok("sai bãi / sai vũ khí vẫn bị chặn");

console.log(`\n${pass} PASS`);
