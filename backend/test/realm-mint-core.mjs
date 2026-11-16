// Realm HTTP core: svInfo realm fields, attribute canonicalisation, free basic
// vault, closed admin Xu gifts and the server drink identity.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import worker from "../src/index.js";
import {ky, svInfo} from "../src/util.js";
import {strictDB} from "./economy-test-db.mjs";

const root = new URL("../../", import.meta.url);
async function fixture(realm = "ctc") {
  const db = strictDB();
  db.sqlite.exec(readFileSync(new URL("backend/schema.sql", root), "utf8"));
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
  return {db, env, call, hero};
}

const ctc = svInfo({REALM_ID: "ctc"}), phlt = svInfo({REALM_ID: "phlt"}), legacy = svInfo({});
assert.equal(ctc.realmId, "ctc");
assert.equal(phlt.realmId, "phlt");
assert.equal(legacy.realmId, null);
assert.equal(ctc.luat.tienTrang.enabled, true);
assert.equal(ctc.luat.tienTrang.luongMotXu, 5_000_000);
assert.equal(phlt.luat.tienTrang.enabled, false);
assert.deepEqual(ctc.luat.dangNhap.xu, []);
assert.deepEqual(phlt.luat.dangNhap.xu, []);
assert.equal(legacy.luat.tienTrang.enabled, true, "legacy keeps its exchange advert");

for (const realm of ["ctc", "phlt"]) {
  const f = await fixture(realm);
  const initial = {...f.hero(), lvl: 60, exp: 0, sex: "m", series: 0, fac: 0, skills: {}, attr: {str: 0}, viTri: {z: 53}};
  f.db.sqlite.prepare("UPDATE characters SET data=? WHERE id=1").run(JSON.stringify(initial));

  // Attribute strings become numbers; malformed allocations keep the saved value.
  assert.equal((await f.call("nv/0", {hero: {...initial, attr: {str: "100"}}}, "PUT")).status, 200);
  assert.equal(f.hero().attr.str, 100);
  for (const attr of [{str: -1}, {str: 1.5}, {str: []}, {str: {}}, {str: true}, {str: ""}]) {
    assert.equal((await f.call("nv/0", {hero: {...f.hero(), attr}}, "PUT")).status, 200);
    assert.equal(f.hero().attr.str, 100, JSON.stringify(attr));
  }

  // Basic vault security is free; it never charges Xu or needs an expansion.
  assert.equal((await f.call("do", {o: 0, act: "datMk", moi: "2468"})).status, 200);
  assert.equal((await f.call("do", {o: 0, act: "khoa"})).status, 200);
  assert.equal(f.hero().xu, 100);
  assert.equal(Number(f.hero().ruongMo) || 0, 0);

  // Admin bulk gifts cannot mint Xu.
  const before = f.hero();
  const gift = await f.call("quan-tri/qua-tat", {xu: 5, tien: 0, mon: []});
  assert.equal(gift.status, 409, JSON.stringify(gift.data));
  assert.equal(gift.data.ma, "mint-forbidden");
  assert.deepEqual(f.hero(), before);

  // Drink identity is server-issued and grants no currency or items.
  const wallet = {gold: f.hero().gold, xu: f.hero().xu, bag: f.hero().bag, equip: f.hero().equip};
  const opened = await f.call("drink-stream", {o: 0, stream: "forged", xu: 99999});
  assert.equal(opened.status, 200, JSON.stringify(opened.data));
  assert.equal(opened.data.drinks.cid, 1);
  assert.match(opened.data.drinks.stream, /^[a-f0-9-]{36}$/);
  assert.equal(opened.data.drinks.acks[opened.data.drinks.stream], 0);
  assert.deepEqual({gold: f.hero().gold, xu: f.hero().xu, bag: f.hero().bag, equip: f.hero().equip}, wallet);
  assert.equal((await f.call("drink-stream", {o: 1})).status, 409);
  assert.equal((await f.call("drink-stream", {o: 3})).status, 400);
}
console.log("PASS realm core: svInfo advertises the realm, saves canonicalise attributes, vault is free, admin Xu gifts and drink grants stay closed");
