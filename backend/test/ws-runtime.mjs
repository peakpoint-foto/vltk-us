// Local workerd + real WebSocket/DO + emulated D1. No remote Cloudflare bindings.
// Set AUDIT_TOOL_MODULES to a directory containing miniflare and esbuild.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve, join } from 'node:path';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
const modules = process.env.AUDIT_TOOL_MODULES;
if (!modules) throw new Error('Set AUDIT_TOOL_MODULES to the local tooling node_modules directory');
const require = createRequire(join(resolve(modules), '_audit.cjs'));
const { Miniflare } = require('miniflare');
const {convertV4MiniflareOptions}=await import('./miniflare-runtime.mjs');
const { build } = require('esbuild');
const root = fileURLToPath(new URL('../../', import.meta.url));
const bundle = await build({ entryPoints: [join(root, 'backend/src/index.js')], bundle: true, write: false, format: 'esm', platform: 'browser', target: 'es2022' });
const options = { cf: false, workers: [{ name: 'audit', modules: true, script: bundle.outputFiles[0].text, compatibilityDate: '2026-01-01',
  d1Databases: { DB: 'audit-only' }, durableObjects: { PHONG: { className: 'Phong', useSQLite: true } },
  bindings: { SESSION_KEY: 'local-runtime-secret', REALM_COMPAT: '1' }, serviceBindings: { ASSETS: () => new Response('', { status: 404 }) },
}] };
const mf = new Miniflare(convertV4MiniflareOptions ? convertV4MiniflareOptions(options) : options);
const sockets = [];
try {
  const db = await mf.getD1Database('DB');
  const schema = new DatabaseSync(':memory:');
  for (const path of ['backend/schema.sql', 'portal/migrations/0001_portal.sql']) schema.exec(readFileSync(join(root, path), 'utf8'));
  for (const row of schema.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 0 WHEN 'index' THEN 1 ELSE 2 END").all()) await db.prepare(row.sql).run();
  schema.close();
  const call = (path, cookie = '', body) => mf.dispatchFetch('https://runtime.test' + path, {
    method: body === undefined ? 'GET' : 'POST', headers: { 'Content-Type': 'application/json', Cookie: cookie, Origin: 'https://runtime.test' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const registered = await call('/api/dang-ky', '', { ten: 'runtimeuser', mk: 'localpassword123' });
  assert.equal(registered.status, 200, await registered.clone().text());
  let cookie = registered.headers.get('set-cookie').split(';')[0];
  const passwordChanges = await Promise.all(Array.from({ length: 2 }, () => call('/api/portal/password', cookie,
    { current: 'localpassword123', password: 'runtimeupdated123' })));
  assert.equal(passwordChanges.filter(r => r.status === 200).length, 1);
  assert.equal(passwordChanges.filter(r => [401,409].includes(r.status)).length, 1);
  cookie = passwordChanges.find(r => r.status === 200).headers.get('set-cookie').split(';')[0];
  assert.equal((await call('/api/toi', cookie)).status, 200);
  console.log('PASS workerd concurrent portal password CAS and issued session');
  assert.equal((await call('/api/ws', cookie)).status, 426);
  assert.equal((await mf.dispatchFetch('https://runtime.test/api/ws', { headers: { Upgrade: 'websocket', Cookie: cookie, Origin: 'https://attacker.test' } })).status, 403);
  console.log('PASS workerd rejects missing Upgrade and foreign Origin');
  const open = (zone = 319) => mf.dispatchFetch('https://runtime.test/api/ws?zone=' + zone, { headers: { Upgrade: 'websocket', Cookie: cookie, Origin: 'https://runtime.test' } });
  const results = await Promise.all(Array.from({ length: 6 }, open));
  assert.equal(results.filter(r => r.status === 101).length, 3);
  assert.equal(results.filter(r => r.status === 429).length, 3);
  for (const r of results) if (r.webSocket) { r.webSocket.accept(); sockets.push(r.webSocket); }
  console.log('PASS workerd concurrent handshake limit 3/6');
  for (const [slot, name] of [[0, 'RuntimeOwner'], [1, 'RuntimeVisitor']]) {
    await db.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,?,?)').bind(slot,
      JSON.stringify({ name, lvl: 1, bag: [], equip: {}, skills: {}, attr: {}, viTri: { z: 319, x: 1, y: 1 } })).run();
  }
  const qcReply = ws => new Promise((resolve, reject) => {
    const handler = e => {
      const message = JSON.parse(e.data);
      if (message.t !== 'qc') return;
      clearTimeout(timer); ws.removeEventListener('message', handler); resolve(message.p);
    };
    const timer = setTimeout(() => { ws.removeEventListener('message', handler); reject(new Error('QC state timeout')); }, 5000);
    ws.addEventListener('message', handler);
  });
  const qcSend = async (ws, message) => { const reply = qcReply(ws); ws.send(JSON.stringify(message)); return reply; };
  sockets[0].send(JSON.stringify({ t: 'vao', o: 0, zone: 319 }));
  assert.equal((await qcSend(sockets[0], { t: 'qcVao' })).chu, 'RuntimeOwner');
  sockets[1].send(JSON.stringify({ t: 'vao', o: 1, zone: 319 }));
  assert.equal((await qcSend(sockets[1], { t: 'qcVao' })).chu, 'RuntimeOwner');
  const rejected = await qcSend(sockets[0], { t: 'qcSinh', ds:
    [[588,60,0,1,-1,100,0,0],[588,60,0,1,2688,100,0,0],[588,60,0,1,'100',100,0,0],
      [588,60,0,1,132,6,0,0],[588,60,0,1,180,6,0,0]] });
  assert.equal(rejected.q.length,0,'owner cannot create outside image, on blocked/discarded cells or with coerced coordinates');
  console.log('PASS workerd rejects owner spawn outside trusted image and walkable cells');
  const spawn = { t: 'qcSinh', ds: [[588, 60, 0, 180000, 1, 1, 0, 0]] };
  sockets[1].send(JSON.stringify(spawn));
  assert.equal((await qcSend(sockets[1], { t: 'qcVao' })).q.length, 0, 'visitor spawn must not change shared state');
  const broadcast = qcReply(sockets[1]);
  const created = await qcSend(sockets[0], spawn);
  await broadcast;
  assert.equal(created.q.length, 1);
  assert.equal(created.q[0][2], 75, 'server map level overrides client level 60');
  sockets[1].send(JSON.stringify({ t: 'qcBo', u: [created.q[0][0]] }));
  assert.equal((await qcSend(sockets[1], { t: 'qcVao' })).q.length, 1, 'visitor delete must not change shared state');
  console.log('PASS workerd shared-monster visitor cannot spawn/delete; owner can spawn');
  const combatBefore = await qcSend(sockets[0], { t: 'qcVao' });
  const target = combatBefore.q[0][0];
  let combatAfter;
  for (let i=0;i<6;i++) combatAfter = await qcSend(sockets[0], { t: 'qcd', d: [[target, 1]], ts: 1e15 });
  // Server snapshot clocks bound refill without relying on local test timing.
  const damage = combatBefore.hp[0][1] - combatAfter.hp[0][1];
  const budget = 2 + Math.floor((combatAfter.gio - combatBefore.gio) / 1000 * 8);
  assert.ok(damage <= 2 * budget, `damage=${damage}, budget=${budget}`); // fixture basic damage=2
  assert.ok(damage > 0);
  console.log('PASS workerd QCD damage stays inside server-time combat budget', JSON.stringify({damage,budget,packets:6}));
  const afterCleanup=await qcSend(sockets[0],{t:'qcBo',u:[target]});
  assert.equal(afterCleanup.q.length,1,'owner cleanup must preserve damaged mob');
  assert.deepEqual(afterCleanup.hp,combatAfter.hp,'owner cleanup must preserve combat progress');
  console.log('PASS workerd owner cleanup preserves a damaged shared mob');
  const changedHero=JSON.parse((await db.prepare('SELECT data FROM characters WHERE user_id=1 AND slot=0').first()).data);
  changedHero.attr={str:50};
  await db.prepare('UPDATE characters SET data=? WHERE user_id=1 AND slot=0').bind(JSON.stringify(changedHero)).run();
  await new Promise(resolve=>setTimeout(resolve,150));
  const increased=await qcSend(sockets[0],{t:'qcd',d:[[target,1]]});
  assert.equal(afterCleanup.hp[0][1]-increased.hp[0][1],12,'open socket must use the new server attributes');
  changedHero.attr={};
  await db.prepare('UPDATE characters SET data=? WHERE user_id=1 AND slot=0').bind(JSON.stringify(changedHero)).run();
  await new Promise(resolve=>setTimeout(resolve,150));
  const decreased=await qcSend(sockets[0],{t:'qcd',d:[[target,1]]});
  assert.equal(increased.hp[0][1]-decreased.hp[0][1],2,'open socket cannot retain removed server attributes');
  console.log('PASS workerd open socket refreshes combat attributes before each attack');
  const waitClose = (ws, timeout = 5000) => new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('socket did not close')), timeout);
    ws.addEventListener('close', e => { clearTimeout(timer); resolve(e.code); }, { once: true });
  });
  assert.equal((await call('/api/nhip', cookie, { o: 0, s: { z: 853, x: 1, y: 1 }, hp: 100 })).status, 403);
  const unchanged = await db.prepare('SELECT data FROM characters WHERE user_id=1 AND slot=0').first();
  assert.equal(JSON.parse(unchanged.data).viTri.z, 319);
  console.log('PASS workerd pulse cannot grant private entry');
  const forgedClosed = waitClose(sockets[2]);
  sockets[2].send(JSON.stringify({ t: 'vao', o: 0, zone: 380 }));
  assert.equal(await forgedClosed, 1008);
  console.log('PASS workerd forged private WS join closes');
  const activeClosed = waitClose(sockets[0]);
  const idleClosed = waitClose(sockets[1], 40000);
  assert.equal((await call('/api/dang-xuat', cookie, {})).status, 200);
  sockets[0].send(JSON.stringify({ t: 'vao', o: 0 }));
  assert.equal(await activeClosed, 4001);
  console.log('PASS workerd revoked session closes on next message');
  assert.equal(await idleClosed, 4001);
  console.log('PASS workerd idle revoked socket closes within 40s');
  assert.equal((await open()).status, 401);
  console.log('PASS workerd revoked cookie cannot reconnect');
  const login = await call('/api/dang-nhap', '', { ten: 'runtimeuser', mk: 'runtimeupdated123' });
  assert.equal(login.status, 200);
  cookie = login.headers.get('set-cookie').split(';')[0];
  // Reject a forged room even with a fresh valid session and a real character.
  const mismatch = (await open(0)).webSocket;
  assert.ok(mismatch); mismatch.accept(); sockets.push(mismatch);
  const mismatchClosed = waitClose(mismatch);
  mismatch.send(JSON.stringify({ t: 'vao', o: 0, zone: 319 }));
  assert.equal(await mismatchClosed, 1008);
  console.log('PASS workerd join cannot cross the transport room');
  const stale = (await open()).webSocket;
  assert.ok(stale); stale.accept(); sockets.push(stale);
  stale.send(JSON.stringify({ t: 'vao', o: 0, zone: 319 }));
  const previous = await qcSend(stale, { t: 'qcVao' });
  const moved = await db.prepare('SELECT data FROM characters WHERE user_id=1 AND slot=0').first();
  const h = JSON.parse(moved.data); h.viTri.z = 37;
  await db.prepare('UPDATE characters SET data=? WHERE user_id=1 AND slot=0').bind(JSON.stringify(h)).run();
  const staleClosed = waitClose(stale);
  stale.send(JSON.stringify(spawn));
  assert.equal(await staleClosed, 1008);
  h.viTri.z = 319;
  await db.prepare('UPDATE characters SET data=? WHERE user_id=1 AND slot=0').bind(JSON.stringify(h)).run();
  const fresh = (await open()).webSocket;
  assert.ok(fresh); fresh.accept(); sockets.push(fresh);
  fresh.send(JSON.stringify({ t: 'vao', o: 0, zone: 319 }));
  assert.equal((await qcSend(fresh, { t: 'qcVao' })).q.length, previous.q.length);
  console.log('PASS workerd server move revokes old combat membership without spawning');
  await db.prepare('DROP TABLE ws_so').run();
  assert.equal((await open()).status, 429);
  console.log('PASS workerd database limiter failure rejects handshake');
} finally {
  for (const ws of sockets) try { ws.close(); } catch {}
  await mf.dispose();
}
