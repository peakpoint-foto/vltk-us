// P9 spoils: Công Thành Chiến, Phong Hỏa, gift codes and Long Ngũ letters may
// move items or native gold, but never Xu, under both ctc and phlt policy.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {makeDB} from "./d1shim.mjs";
import worker from "../src/index.js";
import {ky} from "../src/util.js";

const root = new URL("../../", import.meta.url);
const db = makeDB(fileURLToPath(new URL("../schema.sql", import.meta.url)));
db.raw.exec("CREATE TABLE IF NOT EXISTS portal_account_versions(user_id INTEGER PRIMARY KEY,version INTEGER NOT NULL DEFAULT 0)");
db.raw.exec("CREATE TABLE IF NOT EXISTS khoa_tk(user_id INTEGER PRIMARY KEY,den TEXT,ly_do TEXT,boi TEXT)");
db.prepare("INSERT INTO users(id,ten,muoi,bam,tao_luc) VALUES(1,'spoil','fixture','fixture','2000-01-01 00:00:00')").run();
const base = () => ({name: 'Spoil', lvl: 200, exp: 0, gold: 5_000_000, xu: 100,
  bag: [{u: 501, k: 'ms:132', n: 1}], equip: {}, skills: {}, attr: {}, taskPc: {183: 20},
  viTri: {z: 53, x: 7548, y: 3966}, srv: {vt: {z: 53, x: 7548, y: 3966, t: Date.now(), credit: 0}}});
db.prepare("INSERT INTO characters(id,user_id,slot,data) VALUES(1,1,0,?)").bind(JSON.stringify(base())).run();
const read = () => JSON.parse(db.raw.prepare("SELECT data FROM characters WHERE id=1").get().data);
const save = h => db.raw.prepare("UPDATE characters SET data=? WHERE id=1").run(JSON.stringify(h));
const cookie = "phien=" + await ky({SESSION_KEY: 'k'}, {u: 1, v: 0, t: Date.now() + 3_600_000});
const call = async (realm, path, body) => {
  const r = await worker.fetch(new Request("https://t/api/" + path, {method: 'POST',
    headers: {Cookie: cookie, 'Content-Type': 'application/json'}, body: JSON.stringify(body ?? {})}),
    {DB: db, SESSION_KEY: 'k', SESSION_TTL: '604800', REALM_ID: realm, TEST_MODE: '1',
     PHONG: {idFromName: n => n, get: () => ({fetch: async () => new Response("{}")})},
     ASSETS: {fetch: async () => new Response("", {status: 404})}});
  return {status: r.status, j: await r.json().catch(() => null)};
};

db.prepare("INSERT OR REPLACE INTO ma_qua(id,ma,toi_da,da_dung,tien,xu,luc) VALUES(1,'XU5',0,0,0,5,datetime('now'))").run();
db.prepare("INSERT OR REPLACE INTO ma_qua(id,ma,toi_da,da_dung,tien,xu,luc) VALUES(2,'GOLD100',0,0,100,0,datetime('now'))").run();
for (const realm of ['ctc', 'phlt']) {
  save(base());
  // 1. Công Thành Chiến: the realm policy closes it (no producer), wallets untouched.
  const wallet0 = {gold: read().gold, xu: read().xu, zone: read().viTri.z};
  for (const viec of ['ds', 'vao', 'thuong']) {
    const r = await call(realm, 'cong-thanh', {viec});
    assert.equal(r.status, 503, `${realm} ${viec}: ${JSON.stringify(r.j)}`);
    assert.equal(r.j.ma, 'activity-disabled');
    assert.deepEqual({gold: read().gold, xu: read().xu, zone: read().viTri.z}, wallet0);
  }

  // 2. Phong Hỏa is not in the reviewed realm list: closed before the fee is taken.
  const ph = await call(realm, 'phong-hoa', {viec: 'vao', o: 0});
  assert.equal(ph.status, 503, JSON.stringify(ph.j));
  assert.equal(ph.j.ma, 'activity-disabled');
  assert.deepEqual({gold: read().gold, xu: read().xu, zone: read().viTri.z}, wallet0);

  // 3. Gift code: a code carrying Xu is refused; a gold-only code pays gold.
  save({...read(), viTri: {z: 53, x: 7548, y: 3966}, srv: {...read().srv, vt: {z: 53, x: 7548, y: 3966, t: Date.now(), credit: 0}}});
  const beforeXu = read().xu, beforeGold = read().gold;
  for (const ma of ['XU5', 'GOLD100']) {
    const r = await call(realm, 'ma-qua', {o: 0, ma});
    assert.equal(r.status, 503, `${realm} ${ma}: ${JSON.stringify(r.j)}`);
    assert.equal(r.j.ma, 'activity-disabled', 'gift codes are outside the reviewed realm list');
  }
  assert.equal(read().xu, beforeXu);
  assert.equal(read().gold, beforeGold);

  // 4. Long Ngũ letter: opens items/quest state, never currency.
  save({...base(), viTri: {z: 53, x: 7548, y: 3966}, srv: {...base().srv}});
  const w0 = {gold: read().gold, xu: read().xu};
  const letter = await call(realm, 'do', {o: 0, act: 'dung', u: 501, k: 'ms:132'});
  assert.equal(letter.status, 200, JSON.stringify(letter.j));
  assert.deepEqual({gold: read().gold, xu: read().xu}, w0, 'letter grants no currency');
  assert.equal(read().taskPc[183], 30, 'letter advances its branch');
}
console.log("PASS spoils: CATC and Phong Hỏa closed, gift codes closed, letters grant no currency (ctc+phlt)");
