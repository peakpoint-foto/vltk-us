// P7 fresh-character onboarding chain: real creation, Long Ngũ -> võ sư ->
// dược sĩ -> tạp hóa -> nhập phái -> guide, potion use, weapon/skill pairing,
// reload persistence and no double reward.
import assert from "node:assert/strict";
import {fileURLToPath} from "node:url";
import {makeDB} from "./d1shim.mjs";
import worker from "../src/index.js";
import EXP_TABLE from "../src/exp-table.json";

const db = makeDB(fileURLToPath(new URL("../schema.sql", import.meta.url)));
const env = {REALM_COMPAT:'1',DB: db, SESSION_KEY: "k", SESSION_TTL: "604800", TEST_MODE: "1",
  PHONG: {idFromName: n => n, get: () => ({fetch: async () => new Response("{}")})},
  ASSETS: {fetch: async () => new Response("", {status: 404})}};
const jar = {};
const call = async (path, body, method = "POST") => {
  const r = await worker.fetch(new Request("https://t/api/" + path, {method,
    headers: {"Content-Type": "application/json", ...(jar.a ? {Cookie: jar.a} : {})},
    body: method === "GET" ? undefined : JSON.stringify(body ?? {})}), env);
  const sc = r.headers.get("Set-Cookie");
  if (sc) jar.a = sc.split(";")[0];
  return {status: r.status, j: await r.json().catch(() => null)};
};
const uid = async () => (await db.prepare("SELECT id FROM users WHERE ten = 'tanthu'").first()).id;
const read = async () => JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(await uid()).first()).data);
const save = async h => db.prepare("UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0").bind(JSON.stringify(h), await uid()).run();
const total = h => EXP_TABLE.slice(0, (Number(h.lvl) || 1) - 1).reduce((s, n) => s + n, 0) + (Number(h.exp) || 0);

await call("dang-ky", {ten: "tanthu", mk: "secret123"});
env.TEST_MODE = "0"; // real creation path: client cannot inject npc state or tasks
const created = await call("nv/0", {hero: {name: "TanThu", series: 0, sex: "m", viTri: {z: 53},
  npcStates: {441: {level: 1, value: 999}}, taskPc: {1000: 300}}});
assert.equal(created.status, 200, JSON.stringify(created.j));
env.TEST_MODE = "1";
let hero = await read();
assert.equal(hero.npcStates, undefined, "creation ignores client npc state");
assert.equal(hero.taskPc && hero.taskPc[1000], undefined, "creation ignores client task progress");

const talk = async (npc, buoc, viec = "tra") => call("so-nhap", {o: 0, npc, buoc, viec});
const step = async (npc, stage, expectStage, label) => {
  const before = await read();
  const r = await talk(npc, stage);
  assert.equal(r.status, 200, `${label}: ${JSON.stringify(r.j || {})}`);
  const after = await read();
  assert.equal(after.taskPc[1000], expectStage, `${label}: stage ${after.taskPc[1000]} != ${expectStage}`);
  if (r.j.hero && r.j.hero.exp !== undefined) assert.ok(r.j.hero.exp >= 0);
  return {before, after};
};

// 1. Long Ngũ accepts the task, then the weapon master teaches the series skill.
let r = await call("so-nhap", {o: 0, npc: "longngu", buoc: 0, viec: "nhan"});
assert.equal(r.status, 200, JSON.stringify(r.j));
hero = await read();
assert.equal(hero.taskPc[1000], 10);
hero.taskPc[1065] = 3; await save(hero); // three pieces of meat (the pickup path is covered elsewhere)
await step("vosu", 10, 40, "vosu first lesson");
hero = await read();
assert.ok(Number(hero.skills[445]) >= 1, "series skill 445 must be learned");

// 2. Long Ngũ milestones, with level gates set through the character row.
await step("longngu", 40, 60, "longngu 40");
hero = await read(); hero.lvl = 3; hero.exp = 0; await save(hero);
await step("longngu", 60, 80, "longngu 60");

// 3. Apothecary grants potions; the server consumes one on the next pulse.
const apoth = await step("duocsi", 80, 100, "duocsi");
const potion = (await read()).bag.find(b => b.k === "potion:2" && b.n > 0);
assert.ok(potion, "duocsi must grant potion:2");
const stream = await call("drink-stream", {o: 0});
assert.equal(stream.status, 200, JSON.stringify(stream.j));
const cid = stream.j.drinks.cid, sid = stream.j.drinks.stream;
await call("nhip", {o: 0, s: {z: 53, x: 7548, y: 3966}, hp: 5, mp: 5});
const beforePotion = await read();
const hpBefore = beforePotion.srv.mau.hp;
const drink = await call("nhip", {o: 0, s: {z: 53, x: 7548, y: 3966}, hp: 5, mp: 5, uong: [[potion.u, 1, sid, 1, cid]]});
assert.equal(drink.status, 200, JSON.stringify(drink.j));
assert.equal(drink.j.nhipBo.uong, 1);
const afterPotion = await read();
const left = afterPotion.bag.find(b => b.u === potion.u);
assert.ok(!left || left.n === potion.n - 1, "one potion left the bag");
assert.ok(afterPotion.srv.mau.hp > hpBefore, `hp must rise (${hpBefore} -> ${afterPotion.srv.mau.hp})`);

// 4. Blacksmith, grocer and Long Ngũ continue the chain.
await step("theren", 100, 120, "theren");
await step("taphoa", 120, 140, "taphoa");
const shopBag = (await read()).bag.map(b => b.k);
assert.ok(shopBag.includes("boot:11") && shopBag.includes("townportal:1"), "grocer grants boots and portals");
await step("longngu", 140, 160, "longngu 140");
hero = await read(); hero.lvl = 5; hero.exp = 0; await save(hero);
await step("longngu", 160, 180, "longngu 160");

// 5. Weapon + necklace follow the character's element; the old skill converts once.
hero = await read(); hero.taskPc[1065] = 5; await save(hero);
await step("vosu", 180, 200, "vosu weapon");
hero = await read();
const weapon = hero.bag.find(b => b.k === "meleeweapon:1");
assert.ok(weapon, "weapon granted");
assert.equal(weapon.s, 3, "series 0 must receive the native weapon series 3");
assert.ok(Object.keys(hero.skills).some(id => Number(id) >= 534 && Number(id) <= 538), "skill 445 converts to 534");
await step("longngu", 200, 220, "longngu 200");
hero = await read(); hero.lvl = 10; hero.exp = 0; await save(hero);
await step("longngu", 220, 240, "longngu 220");

// 6. Faction admission (series 0 -> tianwang), then the guide chain on map 176.
const join = await call("nhap-phai", {o: 0, phai: "tianwang"});
assert.equal(join.status, 200, JSON.stringify(join.j));
hero = await read();
assert.equal(hero.fac, 1);
assert.equal(hero.taskPc[1000], 260);
await step("longngu", 260, 280, "longngu 260");
hero = await read(); hero.lvl = 20; hero.exp = 0; await save(hero);
await step("longngu", 280, 300, "longngu 280");
hero = await read(); hero.viTri = {z: 176, x: 100, y: 100}; hero.srv = {...(hero.srv || {}), vt: {z: 176, x: 100, y: 100, t: Date.now(), credit: 0}}; await save(hero);
await step("liunanyun", 300, 320, "guide 300");
const beforeLast = await read();
const last = await step("liunanyun", 320, 340, "guide 320");
assert.ok(total((await read())) >= total(beforeLast), "rewards never reduce EXP");

// 7. Reload and replay: the step and assets persist, the same step cannot pay twice.
const persisted = await read();
const expAfter = total(persisted);
assert.equal(persisted.taskPc[1000], 340);
assert.equal(persisted.fac, 1);
assert.equal(persisted.sex, "m");
assert.ok(persisted.bag.length >= 3, "boots, portals and the weapon stay in the bag");
assert.ok(Object.keys(persisted.skills).length >= 2, "learned skills persist");
const replay = await talk("liunanyun", 320);
assert.equal(replay.status, 409, "replayed step must be refused");
assert.equal(total(await read()), expAfter, "replay cannot grant EXP twice");
console.log("PASS onboarding chain: create -> Long Ngũ -> võ sư -> dược sĩ -> tạp hóa -> nhập phái -> guide, persist and replay-safe");
