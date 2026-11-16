// Realm HTTP layer (slice 1): gate, weekly/supporter/luc-chien routes and the
// atomic gold→Xu exchange through /api/do.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import worker from "../src/index.js";
import {ky} from "../src/util.js";
import {strictDB} from "./economy-test-db.mjs";

const root = new URL("../../", import.meta.url);
const sql = name => readFileSync(new URL(`backend/${name}`, root), "utf8");

async function fixture(realm = "ctc") {
  const db = strictDB();
  db.sqlite.exec(sql("schema.sql"));
  for (const name of ["0018_two_realms_economy", "0019_supporter_entitlements", "0020_wallet_journal", "0021_weekly_progress", "0022_pve_runs", "0023_weekly_pve"]) {
    db.sqlite.exec(readFileSync(new URL(`backend/staging-migrations/${name}.sql`, root), "utf8"));
  }
  db.sqlite.exec("CREATE TABLE IF NOT EXISTS portal_account_versions(user_id INTEGER PRIMARY KEY,version INTEGER NOT NULL DEFAULT 0)");
  db.sqlite.exec("CREATE TABLE IF NOT EXISTS khoa_tk(user_id INTEGER PRIMARY KEY,den TEXT,ly_do TEXT,boi TEXT)");
  db.sqlite.prepare("INSERT INTO users(id,ten,muoi,bam,admin,tao_luc) VALUES(1,'fixture','fixture','fixture',1,'2000-01-01 00:00:00')").run();
  db.sqlite.prepare("INSERT INTO characters(id,user_id,slot,data) VALUES(1,1,0,?)")
    .run(JSON.stringify({name: "FixtureActor", lvl: 60, exp: 0, gold: 1_000_000_000, xu: 100, bag: [], equip: {}, viTri: {z: 53}}));
  const env = {REALM_COMPAT:'1',REALM_ID: realm, DB: db, SESSION_KEY: "fixture-only", ASSETS: {fetch: async () => new Response("", {status: 404})}};
  const cookie = "phien=" + await ky(env, {u: 1, v: 0, t: Date.now() + 3_600_000});
  const call = async (path, body, method = "POST") => {
    const r = await worker.fetch(new Request("https://local.invalid/api/" + path, {method,
      headers: {Cookie: cookie, "Content-Type": "application/json"},
      body: method === "GET" ? undefined : JSON.stringify(body)}), env);
    return {status: r.status, data: await r.json().catch(() => null)};
  };
  const hero = () => JSON.parse(db.sqlite.prepare("SELECT data FROM characters WHERE id=1").get().data);
  return {db, env, call, hero, cookie};
}

const f = await fixture("ctc");

const weekly = await f.call("weekly", null, "GET");
assert.equal(weekly.status, 200, JSON.stringify(weekly.data));
assert.equal(weekly.data.total, 0);
assert.equal(weekly.data.characters.length, 1);
assert.equal(weekly.data.characters[0].id, 1);

const supporter = await f.call("supporter", null, "GET");
assert.equal(supporter.status, 200, JSON.stringify(supporter.data));
assert.equal(supporter.data.realmId, "ctc");
assert.equal(supporter.data.owned, false);

const power = await f.call("luc-chien?realm=forged&power=999999999&userId=2", null, "GET");
assert.equal(power.status, 200, JSON.stringify(power.data));
assert.equal(power.data.realm, "ctc");
assert.equal(power.data.version, 1);
assert.equal(power.data.characters[0].id, 1);
assert.equal((await f.call("luc-chien", {power: 999999})).status, 503, "no score writer route");

// Exchange: input guard, one settlement, replay returns the same receipt.
const missing = await f.call("do", {o: 0, act: "doiXu", n: 1});
assert.equal(missing.status, 409, JSON.stringify(missing.data));
const body = {o: 0, act: "doiXu", n: 1, requestId: "same-exchange", realm: "phlt", goldPerXu: 1};
const first = await f.call("do", body), replay = await f.call("do", body);
assert.equal(first.status, 200, JSON.stringify(first.data));
assert.equal(replay.status, 200, JSON.stringify(replay.data));
assert.equal(replay.data.receipt.replayed, true);
assert.equal(f.hero().xu, 101);
assert.equal(f.hero().gold, 995_000_000);
assert.equal(f.db.sqlite.prepare("SELECT COUNT(*) AS n FROM economy_receipts").get().n, 1);

// PHLT has no exchange mint.
const phlt = await fixture("phlt");
const before = phlt.hero();
const forbidden = await phlt.call("do", {o: 0, act: "doiXu", n: 1, requestId: "forbidden", realm: "ctc"});
assert.equal(forbidden.status, 409, JSON.stringify(forbidden.data));
assert.equal(forbidden.data.ma, "mint-forbidden");
assert.deepEqual(phlt.hero(), before);
assert.equal((await phlt.call("do", {o: 0, act: "muaKtc", k: "ms:71", n: 1})).status, 409);
assert.equal((await phlt.call("do", {o: 0, act: "moRuong"})).status, 409);

// The gate closes activities outside the reviewed realm list.
for (const route of ["thuong-dn", "tu-lam", "npc-vang", "npc-tay-luyen"]) {
  const r = await phlt.call(route, {o: 0, nhan: 1, viec: "nhan", xu: 5});
  assert.equal(r.status, 503, `${route} must be closed (got ${r.status})`);
  assert.equal(r.data.ma, "activity-disabled");
}
assert.deepEqual(phlt.hero(), before);

// A missing realm closes the economic API instead of guessing one.
delete f.env.REALM_ID;
const closed = await f.call("luc-chien", null, "GET");
assert.equal(closed.status, 503);
assert.equal(closed.data.ma, "realm-config");
console.log("PASS realm routes: weekly/supporter/luc-chien wired, exchange once under realm policy, unreviewed activities closed");
