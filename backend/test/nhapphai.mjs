import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { makeDB } from "./d1shim.mjs";
import { sourceFactions } from "../../tools/chuan-hoa/nhap-phai.mjs";
import DATA from "../src/nhap-phai.json";
import { diemKyNang } from "../src/luyen.js";
import { GameWindows } from "../../src/game/windows.js";
import { datLuyen } from "../../src/game/rules.js";
import { docJson } from "../../tools/chuan-hoa/lib.mjs";
const { default: worker } = await import("../src/index.js");
const db = makeDB(fileURLToPath(new URL("../schema.sql", import.meta.url)));
const env = {REALM_COMPAT:'1', DB: db, SESSION_KEY: "k", SESSION_TTL: "604800", TEST_MODE: "1", ASSETS: { fetch: async () => new Response("", { status: 404 }) } };
let cookie = "";
async function call(method, url, body, authenticated = true) {
  const r = await worker.fetch(new Request("https://t" + url, { method, headers: { "Content-Type": "application/json", ...(authenticated && cookie ? { Cookie: cookie } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) }), env);
  if (r.headers.get("Set-Cookie")) cookie = r.headers.get("Set-Cookie").split(";")[0];
  return { status: r.status, j: await r.json() };
}
assert.equal((await call("POST", "/api/dang-ky", { ten: "nhapphaitest", mk: "secret123" })).status, 200);
assert.equal((await call("POST", "/api/nv/0", { hero: { name: "NhapPhai", series: 0, sex: "m" } })).status, 200);
const uid = (await db.prepare("SELECT id FROM users WHERE ten = ?").bind("nhapphaitest").first()).id;
const read = async () => JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(uid).first()).data);
const fresh = await read();
const save = (h) => db.prepare("UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0").bind(JSON.stringify(h), uid).run();
const join = (key, extra = {}) => call("POST", "/api/nhap-phai", { o: 0, phai: key, ...extra });
const hero = (f) => ({ ...structuredClone(fresh), lvl: 10, exp: 0, series: f.series, skills: { 534: 2 }, skMin: {},
  taskPc: { 1000: 240 }, viTri: { z: 53, x: 100, y: 100 } });
const src = sourceFactions();
assert.deepEqual(DATA.factions, src.factions); assert.equal(DATA.mode, src.mode); assert.equal(DATA.openAfter, src.openAfter);
const W = docJson("assets/web/skill/skills.json"); datLuyen(W.skills, W.factions);
for (const f of Object.values(DATA.factions)) for (const sex of ["m", "f"]) {
  const h = hero(f); h.sex = sex; await save(h);
  const r = await join(f.key); assert.equal(r.status, 200, f.key);
  const after = await read();
  assert.deepEqual(after.revival,{map:f.revPos[0],id:f.revPos[1]});
  for (const field of ["camp", "curCamp", "rank"]) assert.equal(after[field], f[field]);
  assert.equal(after.fac, f.id); assert.equal(after.facKey, f.key); assert.equal(after.lastFaction, f.id);
  assert.deepEqual(after.factionRevPos, f.revPos); assert.deepEqual(after.factionArrival, f.arrival);
  assert.equal(after.taskPc[1000], 260);
  for (const [id, value] of Object.entries(f.tasks)) assert.equal(after.taskPc[id], value);
  for (const [id, level] of f.skills) { assert.equal(after.skills[id], level); assert.equal(after.skMin[id], level); }
  assert.equal(after.skills[534], 2); assert.equal(diemKyNang(after).con, 9, "chiêu được trao không tiêu điểm");
  const list = GameWindows.prototype._skillList.call({ api: { P: { skillDb: W.skills, factions: W.factions } } }, after);
  const own = W.factions.find((x) => x.id === f.id);
  assert.deepEqual(list.filter((id) => ![534].includes(id)), own.tiers[10], "giao diện vẫn hiện theo mốc cấp");
  assert.equal((await join(f.key)).status, 409); assert.deepEqual(await read(), after);
  await call("PUT", "/api/nv/0", { hero: { ...after, fac: 999, facKey: "fake", camp: 99, rank: 99, lastFaction: 99, curCamp: 99,
    factionRevPos: [999], taskPc: {}, skills: {}, skMin: {} } });
  const protectedHero = await read();
  for (const field of ["fac", "facKey", "camp", "curCamp", "rank", "lastFaction", "factionRevPos", "taskPc", "skills", "skMin"]) assert.deepEqual(protectedHero[field], after[field]);
}
const f = DATA.factions.shaolin;
for (const alter of [
  (h) => { h.lvl = 9; }, (h) => { h.series = 1; }, (h) => { h.viTri.z = 2; },
  (h) => { h.srv = { vt: { z: 2 } }; }, (h) => { h.fac = 1; }, (h) => { h.camp = 1; },
  (h) => { h.taskPc[75] = 255; }, ...f.blockTasks.map((id) => (h) => { h.taskPc[id] = 1280; }),
  (h) => { h.skills[29] = 1; },
]) {
  const h = hero(f); alter(h); await save(h);
  assert.equal((await join(f.key)).status, 409); assert.deepEqual(await read(), h);
}
for (const stage of [0, 160, 250]) {
  const h = hero(f); h.taskPc[1000] = stage; await save(h);
  assert.equal((await join(f.key)).status, 200);
  assert.equal((await read()).taskPc[1000], stage === 250 ? 260 : stage);
}
const member = hero(f); member.fac = 0; member.facKey = f.key; member.skills = { 14: 3 }; member.skMin = { 14: 1 }; await save(member);
assert.equal((await join(f.key)).status, 200);
assert.equal((await read()).taskPc[1000], 260); assert.deepEqual((await read()).skills, { 14: 3 });
const h = hero(f); await save(h);
const results = await Promise.all([join("shaolin"), join("tianwang")]);
assert.equal(results.filter((r) => r.status === 200).length, 1, "chỉ một yêu cầu đồng thời nhập phái được ghi");
for (const body of [{ o: 3 }, { o: -1 }, { phai: "__proto__" }, { phai: "unknown" }]) assert.equal((await join("shaolin", body)).status, 400);
assert.equal((await call("POST", "/api/nhap-phai", { o: 0, phai: "shaolin" }, false)).status, 401);
const exp = docJson("backend/src/exp-table.json"), total = (h) => exp.slice(0, h.lvl - 1).reduce((s, n) => s + n, 0) + h.exp;
for (const [key, target] of [["shaolin", "Ngạo Vân Tông ở Phụng Tượng"], ["tianwang", "Liễu Nam Vân ở Lâm An"], ["tianren", "Thác Bạt Hoài Xuyên ở Biện Kinh"]]) {
  const f = DATA.factions[key]; await save(hero(f)); await join(key);
  const before = await read();
  const talk = (buoc) => call("POST", "/api/so-nhap", { o: 0, npc: "longngu", viec: "tra", buoc });
  assert.equal((await talk(260)).status, 200);
  let after = await read(); assert.equal(after.taskPc[1000], 280); assert.equal(total(after) - total(before), 3000);
  assert.equal((await talk(260)).status, 409); assert.equal((await talk(280)).status, 409);
  after.lvl = 20; after.exp = 0; await save(after); const at20 = structuredClone(after);
  const r = await talk(280); assert.equal(r.status, 200); assert.ok(r.j.text.includes(target));
  after = await read(); assert.equal(after.taskPc[1000], 300); assert.equal(total(after) - total(at20), 5000);
  assert.equal((await talk(280)).status, 409); assert.equal((await talk(300)).status, 409);
  assert.deepEqual(await read(), after);
}
console.log("OK  nhập10phái/2giới theo server1, lưu bền, chống giả mạo/replay/cạnh tranh và mốc hiển thị");
