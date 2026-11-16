// PvE wiring smoke test: schema table, exported Durable Object class, and the two routes.
//   node --import ./register.mjs pve-wiring.mjs
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {DatabaseSync} from "node:sqlite";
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
// An existing staging database applies migrations without replaying schema.sql.
const migrated = new DatabaseSync(":memory:");
try {
  migrated.exec(`CREATE TABLE characters (id INTEGER PRIMARY KEY, data TEXT NOT NULL);
    INSERT INTO characters VALUES (1, '{"viTri":{"z":2}}');`);
  const migration = readFileSync(new URL("../staging-migrations/0024_pve_actor_state.sql", import.meta.url), "utf8");
  migrated.exec(migration);
  migrated.exec(`INSERT INTO pve_visits (character_id) VALUES (1);
    UPDATE characters SET data = '{"viTri":{"z":2,"x":10}}' WHERE id = 1;
    UPDATE characters SET data = '{' WHERE id = 1;`);
  assert.equal(migrated.prepare("SELECT revision FROM pve_visits").get().revision, 0);
  migrated.exec(`UPDATE characters SET data = '{"viTri":{"z":2}}' WHERE id = 1;
    UPDATE characters SET data = '{"srv":{"vt":{"z":3}}}' WHERE id = 1;`);
  assert.equal(migrated.prepare("SELECT revision FROM pve_visits").get().revision, 1);
  const receipt = migrated.prepare(`INSERT INTO pve_receipts
    (id, kind, account, user_id, slot, character_id, zone, kn, at, payload)
    VALUES ('death-1', 'mob', 'fixture', 1, 0, 1, 3, 10, 100, '{}')`);
  receipt.run();
  assert.throws(() => receipt.run(), /UNIQUE constraint failed/);
  assert.equal(migrated.prepare("SELECT claimed_at FROM pve_receipts").get().claimed_at, null);
  for (const name of ["pve_visits", "pve_character_visit", "pve_receipts"]) {
    const sql = "SELECT sql FROM sqlite_master WHERE name = ?";
    const definition = database => database.prepare(sql).get(name).sql.replace(/\r\n/g, "\n");
    assert.equal(definition(migrated), definition(db.raw),
      `staging migration and fresh schema must agree on ${name}`);
  }
} finally {
  migrated.close();
}
assert.equal(typeof PveWorld, "function", "index.js must export the PveWorld class");
assert.equal(typeof PveWorld.prototype.fetch, "function", "PveWorld must be a Durable Object");

const call = async (path) => worker.fetch(new Request("https://t/api/" + path, {
  method: "POST", headers: {"Content-Type": "application/json"}, body: "{}"}), env);
for (const route of ["pve-world", "pve-stream"]) {
  const res = await call(route);
  assert.notEqual(res.status, 404, `${route} route must be registered (got 404)`);
  assert.equal(res.status, 401, `${route} must require an authenticated character (got ${res.status})`);
}
console.log("PASS staging PvE tables and visit trigger match fresh schema, PveWorld export and both PvE routes wired (401 without session)");
