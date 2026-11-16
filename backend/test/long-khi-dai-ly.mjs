import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { makeDB } from "./d1shim.mjs";
import { docJson } from "../../tools/chuan-hoa/lib.mjs";
import { sourceMocSau } from "../../tools/chuan-hoa/long-khi.mjs";
assert.deepEqual(docJson("backend/src/long-khi-dai-ly.json"), sourceMocSau());
const { default: worker } = await import("../src/index.js");
const db = makeDB(fileURLToPath(new URL("../schema.sql", import.meta.url)));
const env = {REALM_COMPAT:'1', DB: db, SESSION_KEY: "k", SESSION_TTL: "604800", TEST_MODE: "1", ASSETS: { fetch: async () => new Response("", { status: 404 }) } };
let cookie = "";
async function call(url, body) { const r = await worker.fetch(new Request("https://t" + url, { method: "POST", headers: { "Content-Type": "application/json", Cookie: cookie }, body: JSON.stringify(body) }), env); if (r.headers.get("Set-Cookie")) cookie = r.headers.get("Set-Cookie").split(";")[0]; return { status: r.status, j: await r.json() }; }
await call("/api/dang-ky", { ten: "mochoutest", mk: "secret123" });
await call("/api/nv/0", { hero: { name: "MoChouTest", lvl: 20, exp: 0, taskPc: { 1000: 1000, 1001: 10 }, viTri: { z: 162 }, bag: [{ u: 1, k: "qk:455", n: 1 }] } });
const uid = (await db.prepare("SELECT id FROM users WHERE ten = ?").bind("mochoutest").first()).id;
const read = async () => JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(uid).first()).data);
const save = h => db.prepare("UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0").bind(JSON.stringify(h), uid).run();
const fresh = await read(), talk = (viec = "ds", buoc) => call("/api/long-khi", { o: 0, npc: "mochou", viec, buoc });
const xp = docJson("backend/src/exp-table.json"), total = h => xp.slice(0, h.lvl - 1).reduce((s, n) => s + n, 0) + h.exp;
for (const stage of [10, 20]) {
  const h = { ...structuredClone(fresh), taskPc: { ...fresh.taskPc, 1001: stage } }; await save(h);
  const opened = await talk(); assert.equal(opened.status, 200); assert.equal(opened.j.nv.taskPc[1001], 20); assert.ok(opened.j.text.includes("Mạc Sầu nhận thư"));
  const raced = await Promise.all([talk("tra", 20), talk("tra", 20)]); assert.equal(raced.filter(r => r.status === 200).length, 1);
  const after = await read(); assert.equal(after.taskPc[1001], 30); assert.equal(after.taskPc[1000], 1000); assert.equal(total(after) - total(h), 5000); assert.equal(after.bag.length, 0);
  assert.ok(raced.find(r => r.status === 200).j.msg.includes("bến tàu")); assert.equal((await talk("tra", 20)).status, 409);
}
for (const h of [{ ...fresh, viTri: { z: 37 } }, { ...fresh, srv: { vt: { z: 37 } } }, { ...fresh, taskPc: { 1001: 0 } }]) { await save(h); assert.equal((await talk("tra", 20)).status, 409); assert.deepEqual(await read(), h); }
await save({ ...fresh, fac: 1, bag: [], taskPc: { 1001: 20 } }); assert.equal((await talk("tra", 20)).status, 200, "nguồn không thêm điều kiện camp hay đòi còn thư ở callback");
await save({ ...fresh, taskPc: { 1001: 0 } }); assert.ok((await talk()).j.text.includes("Giang hồ là gì"));
// Xuyên các module: hướng dẫn viên -> túi -> thư -> NPC ở thành đích.
const start = { ...structuredClone(fresh), fac: 0, lastFaction: 0, bag: [], taskPc: { 1000: 420 }, viTri: { z: 1 } };
await save(start);
assert.equal((await call("/api/so-nhap", { o: 0, npc: "aoyunzong", viec: "tra", buoc: 420 })).status, 200);
let h = await read(), item = h.bag.find(b => b.k === "ms:131");
assert.equal((await call("/api/do", { o: 0, act: "dung", u: item.u, k: item.k })).status, 200);
h = await read(); item = h.bag.find(b => b.k === "ms:132");
assert.equal((await call("/api/do", { o: 0, act: "dung", u: item.u, k: item.k })).status, 200);
h = await read(); assert.equal(h.taskPc[1001], 10); h.viTri = { z: 162 }; await save(h);
assert.equal((await talk()).status, 200); assert.equal((await talk("tra", 20)).status, 200);
h = await read(); assert.equal(h.taskPc[1000], 1000); assert.equal(h.taskPc[1001], 30); assert.equal(total(h) - total(start), 25000); assert.ok(!h.bag.some(b => b.k === "qk:455"));
console.log("Mạc Sầu: Đại Lý162, thoại/giao thư455,5000EXP/1001=30, resume/race/map/replay đạt");
