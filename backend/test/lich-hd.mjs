// P6 activity calendar: VN day, array schedule, version, closed policy and
// real (or explicitly unknown) daily quotas.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import worker from "../src/index.js";
import {ky} from "../src/util.js";
import {dsLich} from "../src/lich.js";
import {makeDB} from "./d1shim.mjs";

const schema = fileURLToPath(new URL("../schema.sql", import.meta.url));
const db = makeDB(schema);
db.raw.exec(`CREATE TABLE IF NOT EXISTS lich_hd (id TEXT PRIMARY KEY, ten TEXT NOT NULL, gio TEXT NOT NULL, bat INTEGER NOT NULL DEFAULT 1, thu TEXT, dai INTEGER)`);
db.raw.exec("CREATE TABLE IF NOT EXISTS portal_account_versions(user_id INTEGER PRIMARY KEY,version INTEGER NOT NULL DEFAULT 0)");
db.raw.exec("CREATE TABLE IF NOT EXISTS khoa_tk(user_id INTEGER PRIMARY KEY,den TEXT,ly_do TEXT,boi TEXT)");
db.prepare("INSERT INTO users(id,ten,muoi,bam,admin) VALUES(1,'fixture','fixture','fixture',0)").run();
db.prepare("INSERT INTO characters(id,user_id,slot,data) VALUES(1,1,0,?)").bind(JSON.stringify({name: 'LichFixture', lvl: 60, viTri: {z: 53}})).run();
const env = {REALM_COMPAT:'1',DB: db, SESSION_KEY: 'fixture-only'};
const cookie = "phien=" + await ky(env, {u: 1, v: 0, t: Date.now() + 3_600_000});
const call = async (path, body, realm) => {
  const r = await worker.fetch(new Request("https://local.invalid/api/" + path, {method: 'POST',
    headers: {Cookie: cookie, 'Content-Type': 'application/json'}, body: JSON.stringify(body ?? {})}),
    realm ? {...env, REALM_ID: realm} : env);
  return {status: r.status, data: await r.json().catch(() => null)};
};
const clearSchedule = () => db.raw.exec("DELETE FROM lich_hd");
const insertSchedule = (rows) => { clearSchedule(); for (const r of rows) db.prepare("INSERT INTO lich_hd(id,ten,gio,bat,thu,dai) VALUES(?,?,?,?,?,?)").bind(r.id, r.ten, r.gio, r.bat ?? 1, r.thu ?? null, r.dai ?? null).run(); };

// 1. Schedule shape: array of HH:MM, VN day, closed policy, stable version.
insertSchedule([{id: 'bossTg', ten: 'Boss Hoàng Kim', gio: '08:00,20:00'},
  {id: 'pld', ten: 'Phong Lăng Độ', gio: '00:00', bat: 0}]);
const now = Date.UTC(2026, 10, 16, 3, 0); // 10:00 in VN
const first = await dsLich(env, now);
assert.equal(first.ngay, '2026-11-16', 'day key is the VN calendar day');
const boss = first.ds.find(x => x.id === 'bossTg');
assert.deepEqual(boss.gio, ['08:00', '20:00']);
assert.equal(boss.gioText, '08:00,20:00');
assert.equal(boss.mo, true);
assert.ok(boss.toi > now, 'next occurrence is in the future');
assert.equal(first.t, now);
assert.equal(first.luc, now);
const pld = first.ds.find(x => x.id === 'pld');
assert.equal(pld.mo, false);
assert.equal(pld.toi, null);
assert.equal(pld.lyDo, 'tam-dung');
assert.equal((await dsLich(env, now + 3600e3)).tcv, first.tcv, 'version ignores the clock');
const beforeVersion = first.tcv;
insertSchedule([{id: 'bossTg', ten: 'Boss Hoàng Kim', gio: '09:00'}]);
assert.notEqual((await dsLich(env, now)).tcv, beforeVersion, 'version changes with the schedule');

// 2. Realm quota comes from the account-wide admission table, once.
db.raw.exec(readFileSync(new URL("../staging-migrations/0022_pve_runs.sql", import.meta.url), 'utf8'));
insertSchedule([{id: 'bossTg', ten: 'Boss Hoàng Kim', gio: '08:00,20:00'}]);
const day = (await dsLich(env, Date.now())).ngay;
db.prepare("INSERT INTO pve_daily(realm_id,user_id,activity,day,used) VALUES('ctc',1,'va',?,2)").bind(day).run();
const realm = await call('lich-hd', {o: 0}, 'ctc');
assert.equal(realm.status, 200, JSON.stringify(realm.data));
assert.equal(realm.data.homNay.va.known, true);
assert.equal(realm.data.homNay.va.used, 2);
assert.equal(realm.data.homNay.va.toiDa, 4);
assert.equal(realm.data.homNay.va.nguon, 'realm-account');
assert.equal(realm.data.homNay.va.accountWide, true);
assert.equal(realm.data.homNay.sn.known, false, 'SN quota is not proven here');
assert.equal(realm.data.homNay.sn.used, null);
assert.ok(Array.isArray(realm.data.ds[0].gio));

// 3. Legacy quota is slot history and is labelled as such.
db.prepare("INSERT INTO vuot_ai(user_id,slot,cap,bai,ket,kn,ngay,luc) VALUES(1,0,1,464,0,10,?,datetime('now'))").bind(day).run();
db.prepare("INSERT INTO vuot_ai(user_id,slot,cap,bai,ket,kn,ngay,luc) VALUES(1,0,2,480,1,20,?,datetime('now'))").bind(day).run();
db.prepare("INSERT INTO vuot_ai(user_id,slot,cap,bai,ket,kn,ngay,luc) VALUES(1,1,1,464,0,10,?,datetime('now'))").bind(day).run();
const legacy = await call('lich-hd', {o: 0});
assert.equal(legacy.data.homNay.va.used, 2, 'only the requested slot counts');
assert.equal(legacy.data.homNay.va.nguon, 'slot-history');
assert.equal(legacy.data.homNay.va.accountWide, false);
console.log('PASS activity calendar: VN day, array schedule, stable version, closed policy and sourced quotas');
