// /api/chat phải lấy bãi từ nhân vật trong D1, không nhận body.zone:
// - client (net.js:105) không gửi zone, trước đây mọi tin rơi vào "zone-0";
// - body.zone tuỳ ý mở được DO bất kỳ (chi phí + chat chéo bãi).
// Sau sửa: zone lấy từ D1, hopLeZone, chặn theo tần suất.
import assert from "node:assert/strict";
import {fileURLToPath} from "node:url";
import {makeDB} from "./d1shim.mjs";
import worker from "../src/index.js";

const db = makeDB(fileURLToPath(new URL("../schema.sql", import.meta.url)));
const calls = [];
const env = {REALM_COMPAT: "1", DB: db, SESSION_KEY: "k", SESSION_TTL: "604800",
  PHONG: {idFromName: name => name, get: name => ({fetch: async (url, init) => {
    calls.push({name, url: String(url), body: JSON.parse(init.body)});
    return Response.json({ok: true, tinId: calls.length});
  }})},
  ASSETS: {fetch: async () => new Response("", {status: 404})}};

let cookie = "";
const call = async (method, path, body, withCookie = true) => {
  const r = await worker.fetch(new Request("https://t/api/" + path, {method,
    headers: {"Content-Type": "application/json", ...(withCookie && cookie ? {Cookie: cookie} : {})},
    body: body === undefined ? undefined : JSON.stringify(body)}), env);
  const sc = r.headers.get("Set-Cookie");
  if (sc) cookie = sc.split(";")[0];
  return {status: r.status, j: await r.json().catch(() => null)};
};
const zoneCalls = () => calls.map(c => c.name);
let pass = 0;
const ok = m => { pass++; console.log("PASS", m); };

assert.equal((await call("POST", "dang-ky", {ten: "chatzone", mk: "secret123"})).status, 200);
const uid = (await db.prepare("SELECT id FROM users WHERE ten='chatzone'").first()).id;
const put = (slot, name, z) => db.prepare("INSERT INTO characters(user_id,slot,data) VALUES(?,?,?)")
  .bind(uid, slot, JSON.stringify({name, lvl: 20, exp: 0, gold: 0, bag: [], equip: {}, skills: {}, attr: {}, viTri: {z, x: 100, y: 100}})).run();
await put(0, "ChatMot", 19);
await put(1, "ChatHai", 53);

// 1) Nhân vật ô 0 ở bãi 19 → tin vào zone-19, không phải zone-0.
const a = await call("POST", "chat", {o: 0, ch: "chung", t: "xin chao"});
assert.equal(a.status, 200, JSON.stringify(a.j));
assert.deepEqual(zoneCalls(), ["zone-19"]);
assert.equal(calls[0].body.ten, "chatzone");
assert.equal(calls[0].body.chu, "xin chao");
ok("chat: bãi lấy từ D1 (zone-19), không dùng zone-0");

// 2) body.zone tuỳ ý bị bỏ qua → vẫn zone của nhân vật, không tạo DO lạ.
calls.length = 0;
const b = await call("POST", "chat", {o: 1, zone: 999999, ch: "chung", t: "tu bai khac"});
assert.equal(b.status, 200, JSON.stringify(b.j));
assert.deepEqual(zoneCalls(), ["zone-53"]);
assert.ok(!zoneCalls().includes("zone-999999"));
ok("chat: body.zone=999999 bị bỏ qua, không tạo DO lạ");

// 3) Ô trống → 409, không gọi DO.
calls.length = 0;
const trong = await call("POST", "chat", {o: 2, ch: "chung", t: "khong co nv"});
assert.equal(trong.status, 409);
assert.equal(calls.length, 0);
ok("chat: ô không có nhân vật trả 409, không gọi DO");

// 4) Chưa đăng nhập → 401.
const anon = await call("POST", "chat", {o: 0, ch: "chung", t: "anon"}, false);
assert.equal(anon.status, 401);
ok("chat: chưa đăng nhập trả 401");

// 5) Chặn tần suất: 25 tin liên tiếp trong một cửa sổ 10 giây → phải có 429.
const statuses = [];
for (let i = 0; i < 25; i++) statuses.push((await call("POST", "chat", {o: 0, ch: "chung", t: "spam " + i})).status);
assert.ok(statuses.includes(429), "phải có ít nhất một 429: " + JSON.stringify([...new Set(statuses)]));
assert.ok(calls.filter(c => c.name === "zone-19").length <= 20, "không được gửi quá 20 tin vào DO");
ok("chat: quá 20 tin/10 giây trả 429, DO không nhận thêm");

console.log(`chat-zone: ${pass} PASS`);
