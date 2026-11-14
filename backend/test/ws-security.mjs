import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import * as limits from '../src/wslimit.js';
import { ky, lenhThuHoiPhien } from '../src/util.js';
import { phienWsHopLe } from '../src/ws-session.js';
import { Phong } from '../src/phong/index.js';

const db = new DatabaseSync(':memory:');
db.exec(readFileSync(new URL('../schema.sql', import.meta.url), 'utf8'));
db.exec(readFileSync(new URL('../../portal/migrations/0001_portal.sql', import.meta.url), 'utf8'));
const statement = (query, args = []) => ({
  bind: (...values) => statement(query, values),
  first: async () => db.prepare(query).get(...args) || null,
  run: async () => ({ meta: { changes: Number(db.prepare(query).run(...args).changes) } }),
});
const env = { DB: { prepare: statement }, SESSION_KEY: 'local-ws-regression' };
let failed = 0;
async function check(name, run) {
  try { await run(); console.log('PASS', name); }
  catch (error) { failed++; console.error('FAIL', name, error.message); }
}
await check('six concurrent reservations yield exactly three slots', async () => {
  const ids = await Promise.all(Array.from({ length: 6 }, () => limits.moWs(env, 1)));
  assert.equal(ids.filter(Boolean).length, 3);
});
await check('database failure is fail closed', async () => {
  assert.equal(await limits.moWs({ DB: { prepare() { throw new Error('offline'); } } }, 2), null);
});
await check('lease renewal cannot resurrect an expired or removed slot', async () => {
  const id = await limits.moWs(env, 3);
  assert.ok(await limits.giaHanWs(env, 3, id));
  db.prepare('UPDATE ws_so SET het=0 WHERE sock=?').run(id);
  assert.equal(await limits.giaHanWs(env, 3, id), false);
  await limits.dongWs(env, 3, id);
  assert.equal(await limits.giaHanWs(env, 3, id), false);
});
await check('renewal keeps a live slot counted while close frees capacity', async () => {
  const ids = await Promise.all(Array.from({ length: 3 }, () => limits.moWs(env, 4)));
  for (const id of ids) assert.ok(await limits.giaHanWs(env, 4, id));
  assert.equal(await limits.moWs(env, 4), null);
  await limits.dongWs(env, 4, ids[0]);
  assert.ok(await limits.moWs(env, 4));
});
await check('active socket rejects revoked, expired, locked and deleted identities', async () => {
  db.prepare('INSERT INTO users(id,ten,muoi,bam,admin) VALUES (?,?,?,?,0)').run(50, 'wsuser', 'fixture', 'fixture');
  const id = await limits.moWs(env, 50);
  const request = async (v = 0, t = Date.now() + 60000) => new Request('https://security.test/api/ws', {
    headers: { Cookie: 'phien=' + await ky(env, { u: 50, v, t }) },
  });
  const original = await request();
  assert.equal(await phienWsHopLe(original, env, 50, id), true);
  assert.equal(await phienWsHopLe(original, env, 51, id), false);
  await lenhThuHoiPhien(env, 50).run();
  assert.equal(await phienWsHopLe(original, env, 50, id), false);
  const fresh = await request(1);
  assert.equal(await phienWsHopLe(fresh, env, 50, id, true), true);
  assert.equal(await phienWsHopLe(await request(1, Date.now() - 1), env, 50, id), false);
  db.prepare('INSERT INTO khoa_tk(user_id,den) VALUES (?,NULL)').run(50);
  assert.equal(await phienWsHopLe(fresh, env, 50, id), false);
  db.prepare('DELETE FROM khoa_tk WHERE user_id=?').run(50);
  db.prepare('DELETE FROM portal_account_versions WHERE user_id=?').run(50);
  db.prepare('DELETE FROM users WHERE id=?').run(50);
  assert.equal(await phienWsHopLe(fresh, env, 50, id), false);
});
await check('closing during character load cannot restore presence or autojoin', async () => {
  let release, observed;
  const waiting = new Promise(resolve => { observed = resolve; });
  const held = new Promise(resolve => { release = resolve; });
  const room = new Phong({}, { DB: { prepare: () => ({ bind: () => ({ first: async () => {
    observed(); await held; return { data: JSON.stringify({ name: 'ClosedHero', viTri: { z: 380 } }) };
  } }) }) } });
  room.tenNhanVat = async () => 'ClosedHero';
  let joins = 0;
  room.vaoPhongTK = async () => { joins++; };
  const sock = { uid: 1, closed: false, roomZone: 380 };
  const task = room.vaoWS(sock, { o: 0, zone: 380 });
  await waiting;
  sock.closed = true;
  release();
  await task;
  assert.equal(room.nguoi.size, 0);
  assert.equal(joins, 0);
});
db.close();
process.exitCode = failed ? 1 : 0;
