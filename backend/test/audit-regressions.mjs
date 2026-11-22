// Hồi quy cho các lỗi audit 22/11/2026 (Worker thật qua portal/test/harness.mjs).
// F01: thiếu realm → 503; F03: autosave admin không ghi được tài sản; F12: giới hạn đăng nhập hai tầng; F17: CSP connect-src.
import assert from 'node:assert/strict';
import { makeEnv, request, addUser, cookieFor } from '../../portal/test/harness.mjs';

// F03 — ở cả chế độ REALM_COMPAT lẫn REALM_ID, autosave của admin giữ vàng/xu/cấp trong DB.
for (const realm of [undefined, 'ctc']) {
  const env = await makeEnv(); if (realm) { env.REALM_ID = realm; delete env.REALM_COMPAT; }
  const uid = await addUser(env, 'admin_' + (realm || 'compat'), { admin: true });
  const hero = { v: 1, name: 'QT' + (realm || 'C'), slot: 0, lvl: 10, gold: 100, xu: 0, bag: [], attr: {} };
  await env.DB.prepare('INSERT INTO characters (user_id, slot, data) VALUES (?,0,?)').bind(uid, JSON.stringify(hero)).run();
  const res = await request(env, '/api/nv/0', { method: 'PUT', cookie: await cookieFor(env, uid), body: { hero: { ...hero, gold: 99999999, xu: 99999999, lvl: 150 } } });
  assert.equal(res.status, 200);
  const saved = JSON.parse((await env.DB.prepare('SELECT data FROM characters WHERE user_id=?').bind(uid).first()).data);
  assert.deepEqual([saved.gold, saved.xu, saved.lvl], [100, 0, 10], `admin autosave (${realm || 'compat'}) không được ghi tài sản`);
}

// F01 — cấu hình thiếu cả REALM_ID lẫn REALM_COMPAT: API ghi đóng 503 (đã có wrangler-config.mjs chặn trước khi deploy).
{
  const env = await makeEnv(); delete env.REALM_COMPAT;
  const r = await request(env, '/api/nhip', { method: 'POST', body: {} });
  assert.equal(r.status, 503); assert.equal((await r.json()).ma, 'realm-config');
}

// F12 — sai mật khẩu: khoá theo (tên, IP) sau 10 lần, IP khác vẫn đăng nhập được; trần theo tên chặn ở 50.
{
  const env = await makeEnv(); env.LOGIN_FAIL_USER_MAX = '15';
  const login = (mk, ip) => request(env, '/api/dang-nhap', { method: 'POST', body: { ten: 'nannhan', mk }, headers: { 'CF-Connecting-IP': ip } });
  assert.equal((await request(env, '/api/dang-ky', { method: 'POST', body: { ten: 'nannhan', mk: 'matkhau-dung-1' }, headers: { 'CF-Connecting-IP': '10.0.0.9' } })).status, 200);
  for (let i = 0; i < 10; i++) assert.equal((await login('sai', '10.0.0.1')).status, 401);
  assert.equal((await login('matkhau-dung-1', '10.0.0.1')).status, 429, 'IP dò mật khẩu bị khoá với tài khoản này');
  assert.equal((await login('matkhau-dung-1', '10.0.0.2')).status, 200, 'chủ tài khoản ở IP khác vẫn vào được');
  for (let i = 0; i < 5; i++) await login('sai', '10.0.0.' + (20 + i));
  assert.equal((await login('matkhau-dung-1', '10.0.0.3')).status, 429, 'trần theo tên chặn dò phân tán');
  // Tên không tồn tại vẫn trả 401 (không lộ), không 500.
  assert.equal((await request(env, '/api/dang-nhap', { method: 'POST', body: { ten: 'khongco', mk: 'x' }, headers: { 'CF-Connecting-IP': '10.0.0.4' } })).status, 401);
}

// F12b — dò phân tán 5 IP × 10 lần đẩy trần theo tên lên 50: chủ ở IP từng đăng nhập thành công vẫn vào (200), IP lạ vẫn 429.
{
  const env = await makeEnv();
  const login = (mk, ip) => request(env, '/api/dang-nhap', { method: 'POST', body: { ten: 'chutk', mk }, headers: { 'CF-Connecting-IP': ip } });
  assert.equal((await request(env, '/api/dang-ky', { method: 'POST', body: { ten: 'chutk', mk: 'matkhau-dung-2' }, headers: { 'CF-Connecting-IP': '10.1.0.9' } })).status, 200);
  assert.equal((await login('matkhau-dung-2', '10.1.0.1')).status, 200);
  for (let ip = 0; ip < 5; ip++) for (let i = 0; i < 10; i++) assert.equal((await login('sai', '10.2.0.' + ip)).status, 401);
  assert.equal((await login('matkhau-dung-2', '10.1.0.1')).status, 200, 'IP từng đăng nhập thành công không bị khoá bởi dò phân tán');
  assert.equal((await login('matkhau-dung-2', '10.3.0.1')).status, 429, 'IP lạ vẫn bị trần theo tên chặn');
  for (let i = 0; i < 10; i++) assert.equal((await login('sai', '10.1.0.1')).status, 401);
  assert.equal((await login('matkhau-dung-2', '10.1.0.1')).status, 429, 'IP quen vẫn chịu trần theo (tên, IP)');
}

// F12c — 20 request sai song song từ một IP: số lượt được so mật khẩu (401) không vượt LOGIN_FAIL_MAX.
{
  const env = await makeEnv();
  assert.equal((await request(env, '/api/dang-ky', { method: 'POST', body: { ten: 'songsong', mk: 'matkhau-dung-3' }, headers: { 'CF-Connecting-IP': '10.4.0.9' } })).status, 200);
  const st = (await Promise.all(Array.from({ length: 20 }, () => request(env, '/api/dang-nhap', { method: 'POST', body: { ten: 'songsong', mk: 'sai' }, headers: { 'CF-Connecting-IP': '10.4.0.1' } })))).map((r) => r.status);
  assert.ok(st.every((s) => s === 401 || s === 429), String(st));
  assert.ok(st.filter((s) => s === 401).length <= 10, 'race: ' + st.filter((s) => s === 401).length + ' lượt lọt');
}

// F12d — không ghi được bộ đếm → từ chối (fail closed), không so mật khẩu.
{
  const env = await makeEnv();
  assert.equal((await request(env, '/api/dang-ky', { method: 'POST', body: { ten: 'failclosed', mk: 'matkhau-dung-4' } })).status, 200);
  const prep = env.DB.prepare.bind(env.DB);
  env.DB.prepare = (sql) => { const st = prep(sql); const bind = st.bind.bind(st); st.bind = (...a) => (String(a[0]).startsWith('loginfail') ? { first: async () => { throw new Error('D1 down'); } } : bind(...a)); return st; };
  const err = console.error; console.error = () => {};
  try { assert.equal((await request(env, '/api/dang-nhap', { method: 'POST', body: { ten: 'failclosed', mk: 'matkhau-dung-4' } })).status, 503); }
  finally { console.error = err; env.DB.prepare = prep; }
}

// F17 — CSP chỉ cho WebSocket tới đúng host.
{
  const env = await makeEnv();
  const csp = (await request(env, '/play/')).headers.get('content-security-policy');
  assert.match(csp, /connect-src 'self' wss:\/\/portal\.test(;|$)/); assert.doesNotMatch(csp, / ws: wss:/);
}
console.log('PASS audit regressions: F01 realm-config, F03 admin autosave, F12 login limits/lockout/race/fail-closed, F17 CSP');
