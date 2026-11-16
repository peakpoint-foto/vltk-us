// PvE claim end-to-end: receipts are credited once, a replay is a no-op, and a
// stale character version is retried by the dispatcher instead of double-paying.
//   node --import ./register.mjs pve-claim.mjs
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {makeDB} from "./d1shim.mjs";
import worker from "../src/index.js";
import {PveWorld} from "../src/phong/pve-world.js";
import EXP_TABLE from "../src/exp-table.json";

const ZONE = 2;
const WORLD_ID = "cd".repeat(32);
const db = makeDB(fileURLToPath(new URL("../schema.sql", import.meta.url)));
const rooms = new Map();
function disk() {
  const rows = new Map();
  return {
    async list({prefix = ""} = {}) { return [...rows].filter(([k]) => k.startsWith(prefix)).map(([k, v]) => [k, structuredClone(v)]); },
    async transaction(fn) {
      return fn({put: async (k, v) => rows.set(k, structuredClone(v)), delete: async k => rows.delete(k), setAlarm: async () => {}, deleteAlarm: async () => {}});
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

await goi("dang-ky", {ten: "pve_claim", mk: "secret123"});
await goi("nv/0", {hero: {name: "PveClaim", lvl: 30, series: 0, sex: "m",
  start: {str: 35, dex: 25, vit: 25, eng: 15}, gold: 0, bag: [], equip: {}, skills: {}, attr: {},
  viTri: {z: ZONE, x: 2050, y: 750}}});
const uid = (await db.prepare("SELECT id FROM users WHERE ten = 'pve_claim'").first()).id;
const row = async () => db.prepare("SELECT id, data, ver FROM characters WHERE user_id = ? AND slot = 0").bind(uid).first();
const total = h => EXP_TABLE.slice(0, (Number(h.lvl) || 1) - 1).reduce((s, n) => s + n, 0) + (Number(h.exp) || 0);
const cid = (await row()).id;

const admitted = await goi("pve-world", {o: 0, cid, zone: ZONE});
assert.equal(admitted.status, 200, JSON.stringify(admitted.j));
const membership = admitted.j.pve.epoch;
const actors = admitted.j.pve.world.actors.filter(a => a.kind === 0).sort((a, b) => a.hpMax - b.hpMax).slice(0, 3);
assert.equal(actors.length, 3, "world must expose three damageable actors");

const stream = await goi("pve-stream", {o: 0, cid, zone: ZONE, membership});
assert.equal(stream.status, 200, JSON.stringify(stream.j));
const sid = stream.j.action.id;

// Server-side stats large enough to one-shot; the client never sends damage.
{
  const r = await row(), hero = JSON.parse(r.data);
  hero.attr = {...(hero.attr || {}), str: 60000};
  await db.prepare("UPDATE characters SET data = ? WHERE id = ?").bind(JSON.stringify(hero), r.id).run();
}
const act = (seq, target) => goi("pve-action", {o: 0, cid, zone: ZONE, membership, stream: sid, seq, intent: {type: "attack", target: target.id, skill: 0}});
const kill = async (seq, actor) => {
  const r = await act(seq, actor);
  assert.equal(r.status, 200, JSON.stringify(r.j));
  assert.equal(r.j.result.dead, true, JSON.stringify(r.j.result));
  assert.ok(r.j.receipt && r.j.receipt.id, JSON.stringify(r.j));
  return r.j.receipt;
};

const receipt1 = await kill(1, actors[0]);
const receipt2 = await kill(2, actors[1]);
assert.notEqual(receipt1.id, receipt2.id);
const before = JSON.parse((await row()).data), beforeVer = (await row()).ver;
const beforeTotal = total(before);
assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM pve_receipts WHERE claimed_at IS NULL").first()).n, 2);

// 1. First claim credits both receipts exactly once.
const first = await goi("pve-claim", {o: 0, cid});
assert.equal(first.status, 200, JSON.stringify(first.j));
assert.equal(first.j.claim.count, 2);
assert.equal(first.j.claim.kn, receipt1.kn + receipt2.kn);
const after = JSON.parse((await row()).data);
assert.equal(total(after) - beforeTotal, receipt1.kn + receipt2.kn, "exp credited once");
assert.equal((await row()).ver, beforeVer + 1, "one CAS write");
assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM pve_receipts WHERE claimed_at IS NULL").first()).n, 0);
assert.deepEqual(first.j.claim.ids.sort(), [receipt1.id, receipt2.id].sort());

// 2. Replaying the claim is a no-op.
const replay = await goi("pve-claim", {o: 0, cid});
assert.equal(replay.status, 200, JSON.stringify(replay.j));
assert.equal(replay.j.claim.count, 0);
assert.equal(total(JSON.parse((await row()).data)), total(after), "no double credit");
assert.equal((await row()).ver, beforeVer + 1, "no extra write");

// 3. A third death claimed while another writer bumps ver must retry, not lose or duplicate.
const receipt3 = await kill(3, actors[2]);
const base = JSON.parse((await row()).data), baseVer = (await row()).ver, baseTotal = total(base);
const realBatch = db.batch;
let injected = false;
db.batch = async list => {
  if (!injected && /UPDATE characters SET data/.test(String(list?.[0]?._sql || ""))) { injected = true; db.raw.exec("UPDATE characters SET ver = ver + 1"); }
  return realBatch(list);
};
let stale;
try { stale = await goi("pve-claim", {o: 0, cid}); }
finally { db.batch = realBatch; }
assert.equal(injected, true, "the stale-ver injection must fire");
assert.equal(stale.status, 200, JSON.stringify(stale.j));
assert.equal(stale.j.claim.count, 1);
assert.equal(stale.j.claim.kn, receipt3.kn);
assert.equal(total(JSON.parse((await row()).data)) - baseTotal, receipt3.kn, "credited exactly once after retry");
assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM pve_receipts WHERE claimed_at IS NULL").first()).n, 0);

// 4. The flag closes the route.
env.PVE_ACTOR_PREVIEW = "0";
assert.equal((await goi("pve-claim", {o: 0, cid})).status, 404);
console.log("PASS PvE claim: one credit per receipt, replay no-op, stale ver retried without double pay");
