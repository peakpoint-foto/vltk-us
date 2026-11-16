// PvE combat executor end-to-end: admit -> stream -> hit -> death -> one receipt,
// then replay (same DO and after a cold restart) stays idempotent.
//   node --import ./register.mjs pve-action.mjs
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {makeDB} from "./d1shim.mjs";
import worker from "../src/index.js";
import {PveWorld} from "../src/phong/pve-world.js";
import CATALOG from "../src/pve-catalog.json";

const ZONE = 2;
const WORLD_ID = "ab".repeat(32);
const db = makeDB(fileURLToPath(new URL("../schema.sql", import.meta.url)));
const rooms = new Map();
function disk() {
  const rows = new Map();
  return {
    rows,
    async list({prefix = ""} = {}) { return [...rows].filter(([k]) => k.startsWith(prefix)).map(([k, v]) => [k, structuredClone(v)]); },
    async transaction(fn) {
      const txn = {put: async (k, v) => rows.set(k, structuredClone(v)), delete: async k => rows.delete(k), setAlarm: async () => {}, deleteAlarm: async () => {}};
      return fn(txn);
    },
  };
}
const env = {REALM_COMPAT:'1',
  DB: db, SESSION_KEY: "k", SESSION_TTL: "604800", TEST_MODE: "1", PVE_ACTOR_PREVIEW: "1",
  PVE_WORLDS: {idFromName: () => WORLD_ID, get: id => ({fetch: (input, init) => room(id).fetch(input instanceof Request ? input : new Request(input, init))})},
  PHONG: {idFromName: n => n, get: () => ({fetch: async () => new Response("{}")})},
  ASSETS: {fetch: async req => {
    const file = decodeURIComponent(new URL(req.url).pathname).replace(/^\/+/, "");
    try { return new Response(readFileSync(new URL("../../" + file, import.meta.url))); }
    catch { return new Response("", {status: 404}); }
  }},
};
function room(id) {
  if (!rooms.has(id)) rooms.set(id, {disk: disk(), world: null});
  const slot = rooms.get(id);
  if (!slot.world) slot.world = new PveWorld({id: {toString: () => id}, storage: slot.disk}, env);
  return slot.world;
}
const jar = {};
const goi = async (path, body) => {
  const res = await worker.fetch(new Request("https://t/api/" + path, {
    method: "POST", headers: {"Content-Type": "application/json", ...(jar.a ? {Cookie: jar.a} : {})},
    body: JSON.stringify(body ?? {})}), env);
  const sc = res.headers.get("Set-Cookie");
  if (sc) jar.a = sc.split(";")[0];
  return {status: res.status, j: await res.json().catch(() => null)};
};

await goi("dang-ky", {ten: "pve_action", mk: "secret123"});
await goi("nv/0", {hero: {name: "PveAction", lvl: 30, series: 0, sex: "m",
  start: {str: 35, dex: 25, vit: 25, eng: 15}, gold: 0, bag: [], equip: {}, skills: {}, attr: {},
  viTri: {z: ZONE, x: 2050, y: 750}}});
const uid = (await db.prepare("SELECT id FROM users WHERE ten = 'pve_action'").first()).id;
const row = async () => db.prepare("SELECT id, data, ver FROM characters WHERE user_id = ? AND slot = 0").bind(uid).first();
const cid = (await row()).id;

const admitted = await goi("pve-world", {o: 0, cid, zone: ZONE});
assert.equal(admitted.status, 200, JSON.stringify(admitted.j));
const world = admitted.j.pve.world, membership = admitted.j.pve.epoch;
const target = world.actors.filter(a => a.kind === 0).sort((a, b) => a.hpMax - b.hpMax)[0];
assert.ok(target && target.hpMax > 0, "world must expose a damageable actor");

const stream = await goi("pve-stream", {o: 0, cid, zone: ZONE, membership});
assert.equal(stream.status, 200, JSON.stringify(stream.j));
const sid = stream.j.action.id;
assert.equal(stream.j.action.seq, 0);

const act = (seq, intent) => goi("pve-action", {o: 0, cid, zone: ZONE, membership, stream: sid, seq, intent});
const honest = {type: "attack", target: target.id, skill: 0};

// 1. A client-supplied damage field is rejected outright.
const forged = await act(1, {...honest, damage: 999999});
assert.equal(forged.status, 409, JSON.stringify(forged.j));

// 2. First real hit: server owns the amount, actor survives.
const first = await act(1, honest);
assert.equal(first.status, 200, JSON.stringify(first.j));
assert.equal(first.j.seq, 1);
assert.equal(first.j.replayed, false);
assert.ok(first.j.result.damage > 0, JSON.stringify(first.j.result));
assert.ok(first.j.result.hp < target.hpMax, "hp must decrease");
assert.equal(first.j.receipt, undefined, "no receipt before death");

// 3. Boost the server-side stats so the next hit kills, then hit seq 2.
{
  const r = await row(), hero = JSON.parse(r.data);
  hero.attr = {...(hero.attr || {}), str: 60000};
  await db.prepare("UPDATE characters SET data = ? WHERE id = ?").bind(JSON.stringify(hero), r.id).run();
}
const second = await act(2, honest);
assert.equal(second.status, 200, JSON.stringify(second.j));
assert.equal(second.j.result.dead, true);
const receipt = second.j.receipt;
assert.ok(receipt && typeof receipt.id === "string", JSON.stringify(second.j));
assert.equal(receipt.kind, "pveDeath");
assert.equal(receipt.account, "pve_action");
assert.equal(receipt.zone, ZONE);
assert.deepEqual(receipt.owner, {uid, slot: 0, characterId: cid, zone: ZONE});
assert.ok(receipt.kn > 0, "receipt must carry server-computed exp");

const count = async () => (await db.prepare("SELECT COUNT(*) AS n FROM pve_receipts").first()).n;
assert.equal(await count(), 1, "exactly one receipt row");

// 4. Replaying the killing action is idempotent.
const replay = await act(2, honest);
assert.equal(replay.status, 200, JSON.stringify(replay.j));
assert.equal(replay.j.replayed, true);
assert.deepEqual(replay.j.receipt, receipt);
assert.equal(await count(), 1, "replay must not add a receipt");

// 5. A dead actor cannot be hit again.
const extra = await act(3, honest);
assert.equal(extra.status, 409, JSON.stringify(extra.j));

// 6. Cold restart: a fresh DO instance over the same storage still knows the
//    action stream and the receipt (PvE actors must survive reload).
const id = WORLD_ID;
const slot = rooms.get(id);
slot.world = null;
rooms.set(id, slot);
const restarted = room(id);
assert.notEqual(restarted, null);
const replayAfterRestart = await act(2, honest);
assert.equal(replayAfterRestart.status, 200, JSON.stringify(replayAfterRestart.j));
assert.equal(replayAfterRestart.j.replayed, true);
assert.deepEqual(replayAfterRestart.j.receipt, receipt);
assert.equal(await count(), 1, "restart must not duplicate the receipt");

// 7. The feature flag closes every route.
env.PVE_ACTOR_PREVIEW = "0";
assert.equal((await act(3, honest)).status, 404);
console.log("PASS PvE action: server-owned damage, one death receipt, replay and cold restart stay idempotent");
