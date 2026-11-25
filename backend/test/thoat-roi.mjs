// /api/thoat — beacon pagehide phải dọn hiện diện qua DO /roi, thay vì rơi vào 501 rồi chờ donRac 120 s.
import assert from "node:assert/strict";
import {fileURLToPath} from "node:url";
import {makeDB} from "./d1shim.mjs";
import worker from "../src/index.js";

const db = makeDB(fileURLToPath(new URL("../schema.sql", import.meta.url)));
const calls = [];
const env = {REALM_COMPAT: "1", DB: db, SESSION_KEY: "k", SESSION_TTL: "604800",
  PHONG: {idFromName: name => name, get: name => ({fetch: async (url, init) => {
    calls.push({name, url: String(url), body: JSON.parse(init.body)});
    return Response.json({ok: true});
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
let pass = 0;
const ok = m => { pass++; console.log("PASS", m); };

assert.equal((await call("POST", "dang-ky", {ten: "thoatroi", mk: "secret123"})).status, 200);
const uid = (await db.prepare("SELECT id FROM users WHERE ten='thoatroi'").first()).id;
const put = (slot, name, zone) => db.prepare("INSERT INTO characters(user_id,slot,data) VALUES(?,?,?)")
  .bind(uid, slot, JSON.stringify({name, lvl: 20, exp: 0, gold: 0, bag: [], equip: {}, skills: {}, attr: {}, viTri: {z: zone, x: 100, y: 100}})).run();
await put(0, "ThoatMot", 19);
await put(1, "ThoatHai", 53);

// 1) Người dùng đang có 2 nhân vật ở 2 bãi: dọn cả hai, đúng DO và đúng tên.
const r = await call("POST", "thoat");
assert.equal(r.status, 200, JSON.stringify(r.j));
assert.equal(r.j.n, 2, "phải dọn 2 nhân vật");
assert.deepEqual(calls.map(c => c.name).sort(), ["zone-19", "zone-53"]);
for (const c of calls) assert.ok(c.url.endsWith("/roi"), c.url);
assert.deepEqual(calls.map(c => c.body.ten).sort(), ["ThoatHai", "ThoatMot"]);
ok("thoat: gọi DO /roi cho từng nhân vật, đúng bãi và tên");

// 2) Không có cookie: 401, không chạm DO.
calls.length = 0;
const anon = await call("POST", "thoat", undefined, false);
assert.equal(anon.status, 401);
assert.equal(calls.length, 0, "chưa đăng nhập thì không được gọi DO");
ok("thoat: chưa đăng nhập trả 401, không gọi DO");

// 3) Tài khoản không có nhân vật: 200, n = 0.
await call("POST", "dang-xuat");
assert.equal((await call("POST", "dang-ky", {ten: "thoatrong", mk: "secret123"})).status, 200);
const empty = await call("POST", "thoat");
assert.equal(empty.status, 200, JSON.stringify(empty.j));
assert.equal(empty.j.n, 0);
ok("thoat: không có nhân vật trả {ok:1,n:0}");

console.log(`thoat-roi: ${pass} PASS`);
