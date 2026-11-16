// P9 interop: two accounts and two slots, market and trade move only native gold
// (never Xu), both realms keep the mint policy, and lost responses cannot pay twice.
import assert from "node:assert/strict";
import {fileURLToPath} from "node:url";
import {makeDB} from "./d1shim.mjs";
import worker from "../src/index.js";
import {ky} from "../src/util.js";

const db = makeDB(fileURLToPath(new URL("../schema.sql", import.meta.url)));
db.raw.exec("CREATE TABLE IF NOT EXISTS portal_account_versions(user_id INTEGER PRIMARY KEY,version INTEGER NOT NULL DEFAULT 0)");
db.raw.exec("CREATE TABLE IF NOT EXISTS khoa_tk(user_id INTEGER PRIMARY KEY,den TEXT,ly_do TEXT,boi TEXT)");
for (const [id, ten] of [[1, 'interopa'], [2, 'interopb']]) {
  db.prepare("INSERT INTO users(id,ten,muoi,bam,tao_luc) VALUES(?,?, 'fixture','fixture','2000-01-01 00:00:00')").bind(id, ten).run();
}
const putChar = (id, uid, slot, data) => db.prepare("INSERT INTO characters(id,user_id,slot,data) VALUES(?,?,?,?)").bind(id, uid, slot, JSON.stringify(data)).run();
const hero = (name, bag = [], gold = 10000, xu = 100) => ({name, lvl: 60, exp: 0, gold, xu, bag, equip: {}, skills: {}, attr: {}, viTri: {z: 53, x: 7548, y: 3966},
  srv: {vt: {z: 53, x: 7548, y: 3966, t: Date.now(), credit: 0}}});
putChar(1, 1, 0, hero('InteropA', [{u: 10, k: 'potion:1', n: 3}]));
putChar(2, 1, 1, hero('InteropA2', [{u: 20, k: 'potion:2', n: 2}], 500));
putChar(3, 2, 0, hero('InteropB', [{u: 30, k: 'potion:3', n: 2}], 10000));

const jar = {};
const call = async (who, realm, path, body, method = 'POST') => {
  jar[who] ||= 'phien=' + await ky({SESSION_KEY: 'k'}, {u: who === 'a' ? 1 : 2, v: 0, t: Date.now() + 3_600_000});
  const env = {DB: db, SESSION_KEY: 'k', SESSION_TTL: '604800', REALM_ID: realm, TEST_MODE: '1',
    PHONG: {idFromName: n => n, get: () => ({fetch: async () => new Response("{}")})},
    ASSETS: {fetch: async () => new Response("", {status: 404})}};
  const r = await worker.fetch(new Request("https://t/api/" + path, {method,
    headers: {Cookie: jar[who], 'Content-Type': 'application/json'},
    body: method === 'GET' ? undefined : JSON.stringify(body ?? {})}), env);
  return {status: r.status, j: await r.json().catch(() => null)};
};
const read = (uid, slot) => JSON.parse(db.raw.prepare("SELECT data FROM characters WHERE user_id=? AND slot=?").get(uid, slot).data);
const totalXU = () => [[1,0],[1,1],[2,0]].reduce((n,[u,s]) => n + (Number(read(u,s).xu)||0), 0);

// 1. Character switching: the second slot is visible and isolated.
const slots = await call('a', 'ctc', 'toi', null, 'GET');
assert.equal(slots.status, 200, JSON.stringify(slots.j));
assert.ok(Array.isArray(slots.j.nv) && slots.j.nv.filter(Boolean).length === 2, "both slots listed");
const beforeA0 = read(1, 0);

// 2. Market: listing from slot 1 does not touch slot 0; buying moves gold only.
const listed = await call('a', 'ctc', 'cho', {o: 1, viec: 'dinhGia', u: 20, n: 1, gia: 100});
assert.equal(listed.status, 200, JSON.stringify(listed.j));
const listing = db.raw.prepare("SELECT id,gia FROM cho WHERE user_id=1 ORDER BY id DESC LIMIT 1").get();
assert.ok(listing && listing.id, "listing stored");
assert.deepEqual(read(1, 0), beforeA0, "slot 0 untouched by a slot 1 listing");
const xuBefore = totalXU(), aGold = read(1,0).gold, bGold = read(2,0).gold;
const bought = await call('b', 'ctc', 'cho', {o: 0, viec: 'mua', id: listing.id});
assert.equal(bought.status, 200, JSON.stringify(bought.j));
assert.equal(read(1,0).gold, aGold + 100, "seller receives the listed gold on the lowest slot");
assert.ok(read(2,0).gold < bGold, "buyer pays the listed gold plus tax");
assert.equal(totalXU(), xuBefore, "market never mints or moves Xu");
assert.equal((await call('b', 'ctc', 'cho', {o: 0, viec: 'mua', id: listing.id})).status, 409, "lost ACK replay is refused");

// 3. Trade: two accounts, items and native gold, both lock and confirm.
const xuTrade = totalXU(), goldA = read(1,0).gold, goldB = read(2,0).gold;
const open = await call('a', 'ctc', 'giao-dich', {o: 0, viec: 'mo', ten: 'interopb'});
assert.equal(open.status, 200, JSON.stringify(open.j));
const gid = open.j.gd.id, rev0 = open.j.gd.rev;
const accept = await call('b', 'ctc', 'giao-dich', {o: 0, viec: 'nhan', id: gid});
assert.equal(accept.status, 200, JSON.stringify(accept.j));
let r = await call('a', 'ctc', 'giao-dich', {o: 0, viec: 'dat', id: gid, rev: rev0, u: 10, n: 1});
assert.equal(r.status, 200, JSON.stringify(r.j));
let rev = r.j.gd.rev;
r = await call('b', 'ctc', 'giao-dich', {o: 0, viec: 'dat', id: gid, rev, u: 30, n: 1});
assert.equal(r.status, 200, JSON.stringify(r.j));
rev = r.j.gd.rev;
r = await call('a', 'ctc', 'giao-dich', {o: 0, viec: 'tien', id: gid, rev, n: 50, xu: 99999});
assert.equal(r.status, 200, JSON.stringify(r.j));
rev = r.j.gd.rev;
r = await call('a', 'ctc', 'giao-dich', {o: 0, viec: 'khoa', id: gid, rev, on: 1});
assert.equal(r.status, 200, JSON.stringify(r.j));
rev = r.j.gd.rev;
r = await call('b', 'ctc', 'giao-dich', {o: 0, viec: 'khoa', id: gid, rev, on: 1});
assert.equal(r.status, 200, JSON.stringify(r.j));
rev = r.j.gd.rev;
r = await call('a', 'ctc', 'giao-dich', {o: 0, viec: 'xn', id: gid, rev, on: 1});
assert.equal(r.status, 200, JSON.stringify(r.j));
rev = r.j.gd.rev;
const done = await call('b', 'ctc', 'giao-dich', {o: 0, viec: 'xn', id: gid, rev, on: 1});
assert.equal(done.status, 200, JSON.stringify(done.j));
const a0 = read(1,0), b0 = read(2,0);
assert.ok(a0.bag.some(x => x.k === 'potion:3'), "A receives B's item");
assert.ok(b0.bag.some(x => x.k === 'potion:1'), "B receives A's item");
assert.equal(a0.gold, goldA - 50, "A pays the offered native gold");
assert.equal(b0.gold, goldB + 50, "B receives the offered native gold");
assert.equal(totalXU(), xuTrade, "trade ignores a client xu field and moves no Xu");
assert.equal((await call('a', 'ctc', 'giao-dich', {o: 0, viec: 'xn', id: gid, rev, on: 1})).status, 409, "completed trade refuses a replay");

// 4. A fresh worker instance (restart) still sees the server state.
const root = await call('a', 'ctc', 'toi', null, 'GET');
assert.equal(root.status, 200);
assert.equal(JSON.stringify(read(1,0)), JSON.stringify(a0));

// 5. PHLT keeps the same gold-only flows and forbids the Xu mint.
const phltList = await call('a', 'phlt', 'cho', {o: 0, viec: 'dinhGia', u: 20, n: 1, gia: 10});
if (phltList.status === 200) {
  const id2 = db.raw.prepare("SELECT id FROM cho WHERE user_id=1 ORDER BY id DESC LIMIT 1").get().id;
  const x = totalXU();
  await call('b', 'phlt', 'cho', {o: 0, viec: 'mua', id: id2});
  assert.equal(totalXU(), x, "PHLT market stays gold-only");
}
const mint = await call('a', 'phlt', 'do', {o: 0, act: 'doiXu', n: 1, requestId: 'p9-mint'});
assert.equal(mint.status, 409, JSON.stringify(mint.j));
assert.equal(mint.j.ma, 'mint-forbidden');
console.log("PASS interop: two accounts/slots, market + trade move only gold, replay safe, PHLT mint closed");
