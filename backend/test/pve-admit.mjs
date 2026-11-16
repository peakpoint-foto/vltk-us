// PvE admission end-to-end: HTTP caller -> admitPveWorld -> membership persisted with CAS.
//   node --import ./register.mjs pve-admit.mjs
import assert from "node:assert/strict";
import {fileURLToPath} from "node:url";
import {makeDB} from "./d1shim.mjs";
import worker from "../src/index.js";
import CATALOG from "../src/pve-catalog.json";

const ZONE = 2;
const REF = CATALOG.zones[ZONE].nativeSpawns.sha256;
const db = makeDB(fileURLToPath(new URL("../schema.sql", import.meta.url)));
const world = {
  v: 2, zone: ZONE, epoch: "11111111-1111-4111-8111-111111111111", rev: 1, actors: [],
  nativeSource: REF, hpSource: CATALOG.hpSource,
};
let admitCalls = 0;
const env = {REALM_COMPAT:'1',
  DB: db, SESSION_KEY: "k", SESSION_TTL: "604800", TEST_MODE: "1", PVE_ACTOR_PREVIEW: "1",
  PVE_WORLDS: {idFromName: (n) => n, get: () => ({fetch: async () => { admitCalls++; return Response.json({world}); }})},
  PHONG: {idFromName: (n) => n, get: () => ({fetch: async () => new Response("{}")})},
  ASSETS: {fetch: async () => new Response("", {status: 404})},
};
const jar = {};
const goi = async (path, body) => {
  const res = await worker.fetch(new Request("https://t/api/" + path, {
    method: "POST", headers: {"Content-Type": "application/json", ...(jar.a ? {Cookie: jar.a} : {})},
    body: JSON.stringify(body ?? {})}), env);
  const sc = res.headers.get("Set-Cookie");
  if (sc) jar.a = sc.split(";")[0];
  return {status: res.status, j: await res.json().catch(() => null)};
};

await goi("dang-ky", {ten: "pve_admit", mk: "secret123"});
await goi("nv/0", {hero: {name: "PveAdmit", lvl: 30, series: 0, sex: "m",
  start: {str: 35, dex: 25, vit: 25, eng: 15}, gold: 0, bag: [], equip: {}, skills: {}, attr: {},
  viTri: {z: ZONE, x: 2050, y: 750}}});
const uid = (await db.prepare("SELECT id FROM users WHERE ten = 'pve_admit'").first()).id;
const row = async () => db.prepare("SELECT id, data, ver FROM characters WHERE user_id = ? AND slot = 0").bind(uid).first();
const hero0 = JSON.parse((await row()).data);
const cid = (await row()).id;

const first = await goi("pve-world", {o: 0, cid, zone: ZONE});
assert.equal(first.status, 200, JSON.stringify(first.j));
assert.equal(first.j.pve.v, 2);
assert.equal(first.j.pve.zone, ZONE);
assert.equal(first.j.pve.cid, cid);
assert.equal(admitCalls, 1, "world must be admitted once");
const saved = JSON.parse((await row()).data);
assert.equal(saved.srv.pve.cid, cid, "membership must be persisted on the character");

const second = await goi("pve-world", {o: 0, cid, zone: ZONE});
assert.equal(second.status, 200, JSON.stringify(second.j));
assert.equal(second.j.pve.epoch, first.j.pve.epoch, "same zone reuses the same membership");
assert.equal(JSON.parse((await row()).data).srv.pve.epoch, first.j.pve.epoch);

const wrongZone = await goi("pve-world", {o: 0, cid, zone: 3});
assert.equal(wrongZone.status, 409, JSON.stringify(wrongZone.j));

const foreign = await goi("pve-world", {o: 0, cid: cid + 999, zone: ZONE});
assert.equal(foreign.status, 409, JSON.stringify(foreign.j));

env.PVE_ACTOR_PREVIEW = "0";
const closed = await goi("pve-world", {o: 0, cid, zone: ZONE});
assert.equal(closed.status, 404, "feature flag off must hide the route");
console.log("PASS PvE admit persists a v2 membership once, reuses it in-zone and refuses other cid/zone/flag");
