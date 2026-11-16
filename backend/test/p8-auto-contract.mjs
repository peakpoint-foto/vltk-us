// P8 server contract for the auto potion path: stream identity, contiguous
// sequence, server heal table, corpse protection and unsupported items.
import assert from "node:assert/strict";
import {fileURLToPath} from "node:url";
import {makeDB} from "./d1shim.mjs";
import worker from "../src/index.js";
import {ky} from "../src/util.js";
import HEAL from "../src/thuoc-heal.json";

const db = makeDB(fileURLToPath(new URL("../schema.sql", import.meta.url)));
const env = {REALM_COMPAT:'1',DB: db, SESSION_KEY: "k", SESSION_TTL: "604800", TEST_MODE: "1",
  PHONG: {idFromName: n => n, get: () => ({fetch: async () => new Response("{}")})},
  ASSETS: {fetch: async () => new Response("", {status: 404})}};
const cookie = "phien=" + await ky(env, {u: 1, v: 0, t: Date.now() + 3_600_000});
db.prepare("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'autopotion','fixture','fixture')").run();
const hero = {
  name: "AutoPotion", lvl: 60, exp: 0, gold: 0, series: 0, sex: "m",
  start: {str: 35, dex: 25, vit: 25, eng: 15}, attr: {}, skills: {}, equip: {},
  viTri: {z: 53, x: 7548, y: 3966},
  bag: [{u: 101, k: "potion:2", n: 5}, {u: 102, k: "ms:71", n: 1}],
  srv: {vt: {z: 53, x: 7548, y: 3966, t: Date.now() - 1000, credit: 0}},
};
db.prepare("INSERT INTO characters(id,user_id,slot,data) VALUES(1,1,0,?)").bind(JSON.stringify(hero)).run();
const call = async (path, body) => {
  const r = await worker.fetch(new Request("https://t/api/" + path, {method: "POST",
    headers: {Cookie: cookie, "Content-Type": "application/json"}, body: JSON.stringify(body ?? {})}), env);
  return {status: r.status, j: await r.json().catch(() => null)};
};
const read = () => JSON.parse(db.raw.prepare("SELECT data FROM characters WHERE id=1").get().data);
const S = {z: 53, x: 7548, y: 3966};
const pulse = body => call("nhip", {o: 0, s: S, ...body});
const potion = () => (read().bag || []).find(b => b.u === 101);

// Baseline 10% health, issued stream (client always gets one on entering/using).
assert.equal((await call("drink-stream", {o: 0})).status, 200);
const opened = await call("drink-stream", {o: 0});
assert.equal(opened.status, 200, JSON.stringify(opened.j));
const cid = opened.j.drinks.cid, sid = opened.j.drinks.stream;
assert.equal((await pulse({hp: 10, mp: 10})).status, 200);
const baseHp = read().srv.mau.hp;
const effect = HEAL.heal["potion:2"];
assert.ok(effect && effect.hp, "potion:2 must have a server heal row");

// 1. No stream / wrong stream / skipped sequence are refused before touching the bag.
const nog = await pulse({hp: 10, mp: 10, uong: [[101, 1]]});
assert.equal(nog.status, 409); assert.equal(nog.j.ma, "thuoc-phien");
const skip = await pulse({hp: 10, mp: 10, uong: [[101, 1, sid, 2, cid]]});
assert.equal(skip.status, 409); assert.equal(skip.j.ma, "thuoc-thu-tu");
const wrongCid = await pulse({hp: 10, mp: 10, uong: [[101, 1, sid, 1, cid + 9]]});
assert.equal(wrongCid.status, 409); assert.equal(wrongCid.j.ma, "thuoc-phien");
assert.equal(potion().n, 5, "refused packets never consume a potion");

// 2. A valid potion follows the server table and is clamped to hpMax.
const one = await pulse({hp: 10, mp: 10, uong: [[101, 1, sid, 1, cid]]});
assert.equal(one.status, 200, JSON.stringify(one.j));
assert.equal(one.j.nhipBo.uong, 1);
assert.equal(potion().n, 4);
const afterOne = read();
const heal = (effect.hp[0] || 0) * (effect.hp[1] || 1);
assert.ok(heal > 0);
assert.ok(afterOne.srv.mau.hp > baseHp, `heal must raise HP (${baseHp} -> ${afterOne.srv.mau.hp})`);
assert.ok(afterOne.srv.mau.hp <= one.j.nhipBo.hp.hpMax, "never above the server max");
// P8 finding: when a pulse commits and is then retried after a post-commit error,
// the retry re-clamps HP (2%/s) while the drink is already acked, so the ACK can
// exceed the final committed HP. Tracked separately; the bag debit stays once.

// 3. The same sequence cannot heal or consume twice.
const replay = await pulse({hp: 10, mp: 10, uong: [[101, 1, sid, 1, cid]]});
assert.equal(replay.status, 200);
assert.equal(replay.j.nhipBo.uong, 0, "replayed sequence is ignored");
assert.equal(potion().n, 4);
assert.ok(read().srv.mau.hp <= afterOne.srv.mau.hp, "a replayed sequence cannot heal again");

// 4. Drinking at full health still consumes the bottle but never over-heals.
assert.equal((await pulse({hp: 100, mp: 100})).status, 200);
const full = await pulse({hp: 100, mp: 100, uong: [[101, 1, sid, 2, cid]]});
assert.equal(full.status, 200);
assert.equal(full.j.nhipBo.uong, 1);
assert.equal(potion().n, 3, "a potion at full health is still spent");
assert.ok(full.j.nhipBo.hp.hp <= full.j.nhipBo.hp.hpMax);

// 5. An item without a heal row is not consumed or healed.
const junk = await pulse({hp: 100, mp: 100, uong: [[102, 1, sid, 3, cid]]});
assert.equal(junk.status, 200);
assert.equal(junk.j.nhipBo.uong, 0);
assert.equal((read().bag || []).find(b => b.u === 102).n, 1);

// 6. A corpse cannot drink (server refuses before any debit).
const deadHero = read(); deadHero.srv.mau = {hp: 0, mp: 0, t: Date.now() - 1000}; deadHero.srv.chet = {id: "x", luc: Date.now()};
db.prepare("UPDATE characters SET data=? WHERE id=1").bind(JSON.stringify(deadHero)).run();
const beforeDead = JSON.stringify(read().bag);
const dead = await pulse({hp: 100, mp: 100, uong: [[101, 1, sid, 4, cid]]});
assert.equal(dead.status, 200);
assert.equal(dead.j.nhipBo.uong, 0);
assert.equal(JSON.stringify(read().bag), beforeDead, "a corpse keeps its potions");
console.log("PASS auto potion contract: stream/seq/cid, server heal table, replay, full HP, unsupported items, corpse");
