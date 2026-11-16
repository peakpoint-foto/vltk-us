import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { makeDB } from "./d1shim.mjs";
import { sourceLongKhi } from "../../tools/chuan-hoa/long-khi.mjs";
import { docJson } from "../../tools/chuan-hoa/lib.mjs";
const data = docJson("backend/src/long-khi.json"); assert.deepEqual(data, sourceLongKhi());
const { default: worker } = await import("../src/index.js");
const db = makeDB(fileURLToPath(new URL("../schema.sql", import.meta.url)));
const env = {REALM_COMPAT:'1', DB: db, SESSION_KEY: "k", SESSION_TTL: "604800", TEST_MODE: "1", ASSETS: { fetch: async () => new Response("", { status: 404 }) } };
let cookie = "";
async function call(url, body) {
  const r = await worker.fetch(new Request("https://t" + url, { method: "POST", headers: { "Content-Type": "application/json", Cookie: cookie }, body: JSON.stringify(body) }), env);
  if (r.headers.get("Set-Cookie")) cookie = r.headers.get("Set-Cookie").split(";")[0];
  return { status: r.status, j: await r.json() };
}
await call("/api/dang-ky", { ten: "longkhitest", mk: "secret123" });
await call("/api/nv/0", { hero: { name: "LetterTest", lvl: 20, exp: 0, taskPc: { 1000: 1000, 1002: 10 }, viTri: { z: 37 }, bag: [{ u: 1, k: "qk:456", n: 1 }] } });
const uid = (await db.prepare("SELECT id FROM users WHERE ten = ?").bind("longkhitest").first()).id;
const read = async () => JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(uid).first()).data);
const save = (h) => db.prepare("UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0").bind(JSON.stringify(h), uid).run();
const fresh = await read(), talk = (viec = "ds", buoc) => call("/api/long-khi", { o: 0, npc: "funanbing", viec, buoc });
const xp = docJson("backend/src/exp-table.json"), total = (h) => xp.slice(0, h.lvl - 1).reduce((s, n) => s + n, 0) + h.exp;
for (const stage of [10, 20]) {
  const h = { ...structuredClone(fresh), taskPc: { ...fresh.taskPc, 1002: stage } }; await save(h);
  const opened = await talk(); assert.equal(opened.status, 200); assert.equal(opened.j.nv.taskPc[1002], 20); assert.ok(opened.j.text.includes("LetterTest"));
  const races = await Promise.all([talk("tra", 20), talk("tra", 20)]); assert.equal(races.filter(r => r.status === 200).length, 1);
  const after = await read(); assert.equal(after.taskPc[1002], 30); assert.equal(after.taskPc[1000], 1000); assert.equal(total(after) - total(h), 5000); assert.equal(after.bag.length, 0);
  assert.equal((await talk("tra", 20)).status, 409); assert.deepEqual(await read(), after);
}
for (const h of [{ ...fresh, viTri: { z: 176 } }, { ...fresh, srv: { vt: { z: 176 } } }, { ...fresh, taskPc: { 1002: 0 } }]) {
  await save(h); assert.equal((await talk("tra", 20)).status, 409); assert.deepEqual(await read(), h);
}
// Native không kiểm camp hay yêu cầu còn thư trước callback: chỉ xóa nếu có.
await save({ ...fresh, fac: 0, lastFaction: 0, bag: [], taskPc: { 1002: 20 } });
assert.equal((await talk("tra", 20)).status, 200);
console.log("Long Khí: Phó Nam Băng đúng thoại Lua,20->30/+5000/xóa thư, replay/race/map và resume đạt");
