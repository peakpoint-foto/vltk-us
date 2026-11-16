// PvE wiring smoke test: schema table, exported Durable Object class, and the two routes.
//   node --import ./register.mjs pve-wiring.mjs
import assert from "node:assert/strict";
import {fileURLToPath} from "node:url";
import {makeDB} from "./d1shim.mjs";
import worker, {PveWorld} from "../src/index.js";

const db = makeDB(fileURLToPath(new URL("../schema.sql", import.meta.url)));
const env = {REALM_COMPAT:'1',DB: db, SESSION_KEY: "k", SESSION_TTL: "604800", TEST_MODE: "1",
  PHONG: {idFromName: (n) => n, get: () => ({fetch: async () => new Response("{}")})},
  PVE_WORLDS: {idFromName: (n) => n, get: () => ({fetch: async () => new Response("{}")})},
  ASSETS: {fetch: async () => new Response("", {status: 404})}};

const t = db.raw.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='pve_visits'").get();
assert.ok(t, "schema.sql must create pve_visits");
assert.equal(typeof PveWorld, "function", "index.js must export the PveWorld class");
assert.equal(typeof PveWorld.prototype.fetch, "function", "PveWorld must be a Durable Object");

const call = async (path) => worker.fetch(new Request("https://t/api/" + path, {
  method: "POST", headers: {"Content-Type": "application/json"}, body: "{}"}), env);
for (const route of ["pve-world", "pve-stream"]) {
  const res = await call(route);
  assert.notEqual(res.status, 404, `${route} route must be registered (got 404)`);
  assert.equal(res.status, 401, `${route} must require an authenticated character (got ${res.status})`);
}
console.log("PASS pve_visits table, PveWorld export and both PvE routes wired (401 without session)");
