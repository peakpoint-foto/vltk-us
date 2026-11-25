// Hồi quy cho các lỗi audit 22/11/2026 (Worker thật qua portal/test/harness.mjs).
// F01: thiếu realm → 503; F03: autosave admin không ghi được tài sản; F12: giới hạn đăng nhập hai tầng; F17: CSP connect-src.
import assert from 'node:assert/strict';
import { makeEnv, request, addUser, cookieFor } from '../../portal/test/harness.mjs';
import { datCongTac } from '../src/congtac.js';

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

// S8-10 — quản trị: người thường bị từ chối mọi thao tác /api/quan-tri/*, admin không khoá/xoá/đổi mật khẩu admin khác.
{
  const env = await makeEnv();
  const chup = () => {
    const ten = env.DB._db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all().map((r) => r.name);
    return JSON.stringify(ten.map((t) => [t, env.DB._db.prepare(`SELECT * FROM "${t}"`).all()]), (_k, v) => typeof v === 'bigint' ? String(v) : v);
  };
  const thuong = await addUser(env, 'thuong1'), nan = await addUser(env, 'nannhan2');
  const qt1 = await addUser(env, 'qt_mot', { admin: true }), qt2 = await addUser(env, 'qt_hai', { admin: true });
  for (const [uid, ten] of [[thuong, 'T'], [nan, 'N'], [qt2, 'Q']]) {
    await env.DB.prepare('INSERT INTO characters (user_id, slot, data) VALUES (?,0,?)').bind(uid, JSON.stringify({ v: 1, name: ten, slot: 0, lvl: 10, gold: 100, xu: 0, bag: [], attr: {} })).run();
  }
  const ck = { thuong: await cookieFor(env, thuong), qt1: await cookieFor(env, qt1), qt2: await cookieFor(env, qt2) };
  const qtri = (cookie, viec, body = {}) => request(env, '/api/quan-tri/' + viec, { method: 'POST', cookie, body });

  const VIEC = ['ds', 'online', 'canh-bao', 'gian-lan', 'bao-loi', 'bao-loi-doc', 'to-cao', 'tk', 'mon', 'nhat-ky', 'qua-tat', 'ghim', 'bao-tri', 'cong-tac',
    'luu-ip', 'soi', 'qua', 'thong-bao', 'thong-bao-hen', 'lich-hd', 'xu-ly', 'don-bang', 'ma-qua', 'nv', 'uy-thac'];
  const XU_LY = [
    { viec: 'tao', ten: 'moi_do_thuong', mk: 'matkhau-moi' }, { viec: 'khoa', ten: 'nannhan2', gio: 0, lyDo: 'x' }, { viec: 'khoa', ten: 'qt_hai', gio: 0, lyDo: 'x' },
    { viec: 'mo-khoa', ten: 'nannhan2' }, { viec: 'doi-mk', ten: 'nannhan2', mk: 'matkhau-moi' }, { viec: 'doi-mk', ten: 'qt_hai', mk: 'matkhau-moi' },
    { viec: 'xoa-tk', ten: 'nannhan2' }, { viec: 'xoa-tk', ten: 'qt_hai' }, { viec: 'da', ten: 'nannhan2' }, { viec: 'cap', ten: 'thuong1', lvl: 150 },
    { viec: 'luyen', ten: 'thuong1', o: 0, chieu: 1, cap: 300 }, { viec: 'doi-mk-minh', cu: 'AAAA', mk: 'matkhau-moi' },
  ];

  // công tắc F6/F8 mặc định tắt sẽ chặn 503 trước cổng quyền: bật để chứng minh cổng quyền mới là thứ từ chối.
  await env.DB.exec('CREATE TABLE IF NOT EXISTS cau_hinh (khoa TEXT PRIMARY KEY, gia TEXT)');   // damBaoBang chỉ chạy một lần mỗi tiến trình, env mới của khối này không được tạo
  for (const t of ['gian-lan', 'thong-bao-hen']) await datCongTac(env, t, true);
  // người thường: mọi route 403 'khong-quyen', DB không đổi một byte (kể cả khi tự nhắm vào mình hoặc vào admin).
  const truoc = chup();
  for (const viec of VIEC) {
    const r = await qtri(ck.thuong, viec, viec === 'xu-ly' ? { viec: 'xoa-tk', ten: 'nannhan2' } : { viec: 'dat', ten: 'diem-danh', bat: false, tien: 1000 });
    assert.equal(r.status, 403, `người thường gọi quan-tri/${viec}`); assert.equal((await r.json()).ma, 'khong-quyen', viec);
  }
  for (const b of XU_LY) {
    const r = await qtri(ck.thuong, 'xu-ly', b);
    assert.equal(r.status, 403, `người thường xu-ly ${b.viec} ${b.ten || ''}`); assert.equal((await r.json()).ma, 'khong-quyen');
  }
  assert.equal(chup(), truoc, 'người thường bị từ chối mà DB vẫn đổi');
  // chưa đăng nhập / phiên rác: 401, không ghi gì.
  assert.equal((await qtri(undefined, 'xu-ly', { viec: 'xoa-tk', ten: 'nannhan2' })).status, 401);
  assert.equal((await qtri('phien=rac', 'xu-ly', { viec: 'khoa', ten: 'nannhan2' })).status, 401);
  assert.equal(chup(), truoc);

  // admin không đụng được admin khác (cũng không tự khoá/xoá mình): 409, không ghi nhật ký, không thu hồi phiên, tài khoản + nhân vật còn nguyên.
  for (const [cookie, dich] of [[ck.qt1, 'qt_hai'], [ck.qt2, 'qt_hai'], [ck.qt2, 'qt_mot']]) {
    for (const b of [{ viec: 'khoa', gio: 0, lyDo: 'x' }, { viec: 'khoa', gio: 24, lyDo: 'x' }, { viec: 'xoa-tk', lyDo: 'x' }, { viec: 'doi-mk', mk: 'matkhau-moi' }]) {
      const r = await qtri(cookie, 'xu-ly', { ...b, ten: dich });
      assert.equal(r.status, 409, `${b.viec} -> ${dich}: ${r.status}`);
    }
  }
  assert.equal(chup(), truoc, 'admin bị chặn mà DB vẫn đổi');
  for (const c of [ck.qt1, ck.qt2]) assert.equal((await request(env, '/api/toi', { cookie: c })).status, 200, 'phiên admin còn hiệu lực');
  assert.equal((await qtri(ck.qt1, 'xu-ly', { viec: 'khoa', ten: 'khongco_tk' })).status, 404);

  // đối chứng: cùng đường đi, nhắm tài khoản thường thì admin làm được (khoá, đổi mật khẩu, xoá).
  assert.equal((await qtri(ck.qt1, 'xu-ly', { viec: 'khoa', ten: 'nannhan2', gio: 0, lyDo: 'x' })).status, 200);
  assert.equal((await env.DB.prepare('SELECT boi FROM khoa_tk WHERE user_id=?').bind(nan).first()).boi, 'qt_mot');
  assert.equal((await qtri(ck.qt1, 'xu-ly', { viec: 'doi-mk', ten: 'nannhan2', mk: 'matkhau-moi' })).status, 200);
  const sach = await addUser(env, 'sach3');
  assert.equal((await qtri(ck.qt1, 'xu-ly', { viec: 'xoa-tk', ten: 'sach3' })).status, 200);
  assert.equal(await env.DB.prepare('SELECT 1 AS x FROM users WHERE id=?').bind(sach).first(), null);
  assert.equal((await env.DB.prepare('SELECT admin FROM users WHERE id=?').bind(qt2).first()).admin, 1);
}

// S8-11 — admin xoá tài khoản (quan-tri/xu-ly viec=xoa-tk): MỘT lô D1 gồm guard + phụ thuộc không-cascade + characters + users + nhật ký.
{
  const env = await makeEnv();
  const sql = env.DB._db;
  const dem = (q, ...a) => Number(sql.prepare(q).get(...a).n);
  const chup = () => {
    const ten = sql.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all().map((r) => r.name);
    return JSON.stringify(ten.map((t) => [t, sql.prepare(`SELECT * FROM "${t}"`).all()]), (_k, v) => (typeof v === 'bigint' ? String(v) : v));
  };
  const hero = (name, gold = 100) => JSON.stringify({ v: 1, name, slot: 0, lvl: 10, gold, xu: 0, bag: [], attr: {} });
  const themNv = async (uid, slots = [0, 1]) => { for (const s of slots) await env.DB.prepare('INSERT INTO characters (user_id, slot, data) VALUES (?,?,?)').bind(uid, s, hero('N' + uid + '_' + s)).run(); };
  const trongTk = (uid) => ({
    users: dem('SELECT COUNT(*) n FROM users WHERE id=?', uid),
    nv: dem('SELECT COUNT(*) n FROM characters WHERE user_id=?', uid),
    ver: dem('SELECT COUNT(*) n FROM portal_account_versions WHERE user_id=?', uid),
    role: dem('SELECT COUNT(*) n FROM portal_roles WHERE user_id=?', uid),
  });
  const qt = await addUser(env, 'xoa_qt_mot', { admin: true }), qt2 = await addUser(env, 'xoa_qt_hai', { admin: true });
  const ck = await cookieFor(env, qt);
  const xuLy = (b) => request(env, '/api/quan-tri/xu-ly', { method: 'POST', cookie: ck, body: b });
  const nkXoa = () => dem("SELECT COUNT(*) n FROM nhat_ky WHERE viec='xoa-tk'");

  // người ngoài cuộc: dữ liệu phải bất biến qua mọi lần xoá bên dưới.
  const khac = await addUser(env, 'xoa_nguoi_khac');
  await themNv(khac);
  await env.DB.prepare('INSERT INTO portal_account_versions(user_id,version) VALUES (?,7)').bind(khac).run();
  await env.DB.prepare("INSERT INTO portal_roles(user_id,role) VALUES (?,'editor')").bind(khac).run();
  await env.DB.prepare("INSERT INTO khoa_tk(user_id,den,ly_do,boi,luc) VALUES (?,NULL,'x','xoa_qt_mot','2026-01-01')").bind(khac).run();
  const baoVeKhac = () => JSON.stringify([trongTk(khac), sql.prepare('SELECT * FROM characters WHERE user_id=?').all(khac), sql.prepare('SELECT * FROM portal_account_versions WHERE user_id=?').all(khac), sql.prepare('SELECT * FROM khoa_tk WHERE user_id=?').all(khac)], (_k, v) => (typeof v === 'bigint' ? String(v) : v));
  const khacTruoc = baoVeKhac();

  // 1) đổi mật khẩu -> xoá (lỗi gốc: FK portal_account_versions làm DELETE users 500 sau khi characters đã mất)
  {
    const u = await addUser(env, 'xoa_doi_roi_xoa'); await themNv(u);
    assert.equal((await xuLy({ viec: 'doi-mk', ten: 'xoa_doi_roi_xoa', mk: 'matkhau-moi' })).status, 200);
    assert.equal(trongTk(u).ver, 1);
    const r = await xuLy({ viec: 'xoa-tk', ten: 'xoa_doi_roi_xoa', lyDo: 'x' });
    assert.equal(r.status, 200, 'xoá sau đổi mật khẩu: ' + r.status);
    assert.deepEqual(trongTk(u), { users: 0, nv: 0, ver: 0, role: 0 });
  }
  // 2) khoá -> xoá (cũng có role editor)
  {
    const u = await addUser(env, 'xoa_khoa_roi_xoa'); await themNv(u, [0, 1, 2]);
    await env.DB.prepare("INSERT INTO portal_roles(user_id,role) VALUES (?,'editor')").bind(u).run();
    assert.equal((await xuLy({ viec: 'khoa', ten: 'xoa_khoa_roi_xoa', gio: 0, lyDo: 'x' })).status, 200);
    assert.equal(trongTk(u).ver, 1);
    assert.equal((await xuLy({ viec: 'xoa-tk', ten: 'xoa_khoa_roi_xoa', lyDo: 'x' })).status, 200);
    assert.deepEqual(trongTk(u), { users: 0, nv: 0, ver: 0, role: 0 });
  }
  // 3) tài khoản không có nhân vật / không có phụ thuộc vẫn xoá được
  {
    const u = await addUser(env, 'xoa_tk_tron');
    assert.equal((await xuLy({ viec: 'xoa-tk', ten: 'xoa_tk_tron' })).status, 200);
    assert.equal(trongTk(u).users, 0);
  }
  assert.equal(baoVeKhac(), khacTruoc, 'xoá tài khoản khác làm đổi dữ liệu người không liên quan');
  assert.equal(nkXoa(), 3);

  // 4) lỗi giữa lô -> hoàn tác toàn bộ; lỗi ở chính câu ghi nhật ký cũng hoàn tác (không còn "đã xoá nhưng 500")
  for (const [ten, bang, dieuKien, khi] of [['xoa_giua_lo_nv', 'characters', 'OLD.user_id', 'DELETE'], ['xoa_cuoi_lo_users', 'users', 'OLD.id', 'DELETE'], ['xoa_dau_lo_role', 'portal_roles', 'OLD.user_id', 'DELETE'], ['xoa_log_loi', 'nhat_ky', "NEW.chi_tiet LIKE 'xoa_log_loi%'", 'INSERT']]) {
    const u = await addUser(env, ten); await themNv(u);
    await env.DB.prepare("INSERT INTO portal_roles(user_id,role) VALUES (?,'editor')").bind(u).run();
    await xuLy({ viec: 'doi-mk', ten, mk: 'matkhau-moi' });
    const dk = khi === 'DELETE' ? `${dieuKien}=${u}` : dieuKien;
    sql.exec(`CREATE TRIGGER loi_gia BEFORE ${khi} ON ${bang} WHEN ${dk} BEGIN SELECT RAISE(ABORT,'fixture-failure'); END`);
    const truoc = chup(), nk = nkXoa();
    const r = await xuLy({ viec: 'xoa-tk', ten });
    assert.equal(r.status, 500, `${bang}: ${r.status}`);
    assert.equal(chup(), truoc, `${bang}: lỗi giữa lô nhưng DB vẫn đổi`);
    assert.deepEqual(trongTk(u), { users: 1, nv: 2, ver: 1, role: 1 });
    assert.equal(nkXoa(), nk);
    sql.exec('DROP TRIGGER loi_gia');
    assert.equal((await xuLy({ viec: 'xoa-tk', ten })).status, 200, `${bang}: thử lại sau khi hết lỗi`);
    assert.deepEqual(trongTk(u), { users: 0, nv: 0, ver: 0, role: 0 });
    assert.equal(nkXoa(), nk + 1, `${bang}: đúng một dòng nhật ký cho lần xoá thành công`);
  }

  // 5) guard admin: không xoá admin (kể cả đã có nhân vật/phiên bản), DB không đổi
  {
    await themNv(qt2); await env.DB.prepare('INSERT INTO portal_account_versions(user_id,version) VALUES (?,3)').bind(qt2).run();
    const truoc = chup();
    for (const ten of ['xoa_qt_hai', 'xoa_qt_mot']) assert.equal((await xuLy({ viec: 'xoa-tk', ten })).status, 409, ten);
    assert.equal(chup(), truoc);
  }
  // 5b) guard admin nguyên tử: tài khoản thăng admin sau lúc kiểm, trước lô -> lô bị chặn và hoàn tác
  {
    const u = await addUser(env, 'xoa_len_admin_giua'); await themNv(u);
    await xuLy({ viec: 'doi-mk', ten: 'xoa_len_admin_giua', mk: 'matkhau-moi' });
    const batchGoc = env.DB.batch;
    env.DB.batch = async (l) => { sql.prepare('UPDATE users SET admin=1 WHERE id=?').run(u); return batchGoc.call(env.DB, l); };
    const truoc = chup();
    const r = await xuLy({ viec: 'xoa-tk', ten: 'xoa_len_admin_giua' });
    env.DB.batch = batchGoc;
    assert.equal(r.status, 409, 'status ' + r.status);
    sql.prepare('UPDATE users SET admin=0 WHERE id=?').run(u);
    assert.equal(chup(), truoc, 'lô bị chặn mà DB vẫn đổi');
    assert.deepEqual(trongTk(u), { users: 1, nv: 2, ver: 1, role: 0 });
  }
  // 5c) tác giả bài CMS: không xoá (FK + lịch sử bất biến), từ chối sạch, không mất nhân vật
  {
    const u = await addUser(env, 'xoa_tac_gia'); await themNv(u);
    await env.DB.prepare("INSERT INTO portal_posts(type,title,slug,author_id) VALUES ('news','t','xoa-tac-gia-bai',?)").bind(u).run();
    const truoc = chup();
    const r = await xuLy({ viec: 'xoa-tk', ten: 'xoa_tac_gia' });
    assert.equal(r.status, 409, 'status ' + r.status);
    assert.equal(chup(), truoc);
  }

  // 6) giao dịch ký quỹ: không xoá bên nào của giao dịch (409), không tự xoá/hoàn escrow; sau khi người chơi tự huỷ (hoàn đồ) thì xoá được.
  await (await import('../src/trade-schema.js')).tradeSchema(env.DB);
  const gd = {};
  {
    const a = await addUser(env, 'xoa_gd_a'), b = await addUser(env, 'xoa_gd_b');
    for (const [uid, ten, vang] of [[a, 'GdA', 100], [b, 'GdB', 50]]) await env.DB.prepare('INSERT INTO characters (user_id, slot, data) VALUES (?,0,?)').bind(uid, hero(ten, vang)).run();
    await env.DB.prepare("INSERT INTO giao_dich (a_user, a_ten, b_user, b_ten, a_slot, b_slot, a_tien, a_do) VALUES (?,?,?,?,0,0,500,'[]')").bind(a, 'xoa_gd_a', b, 'xoa_gd_b').run();
    Object.assign(gd, { a, b, id: Number(sql.prepare('SELECT id FROM giao_dich WHERE a_user=?').get(a).id) });
    const truoc = chup(), nk = nkXoa();
    for (const ten of ['xoa_gd_a', 'xoa_gd_b']) {
      const r = await xuLy({ viec: 'xoa-tk', ten, lyDo: 'x' });
      assert.equal(r.status, 409, `${ten}: ${r.status}`);
    }
    assert.equal(chup(), truoc, 'xoá bị chặn vì giao dịch mà DB vẫn đổi (escrow/nhân vật/nhật ký)');
    assert.equal(nkXoa(), nk);
    // người chơi tự huỷ: escrow hoàn về bên gửi, rồi xoá được cả hai
    const ckA = await cookieFor(env, a);
    const huy = await request(env, '/api/giao-dich', { method: 'POST', cookie: ckA, body: { viec: 'huy', o: 0, id: gd.id } });
    assert.equal(huy.status, 200, 'huỷ giao dịch: ' + huy.status);
    assert.equal(JSON.parse(sql.prepare('SELECT data FROM characters WHERE user_id=?').get(a).data).gold, 600, 'escrow phải hoàn về chủ');
    for (const ten of ['xoa_gd_a', 'xoa_gd_b']) assert.equal((await xuLy({ viec: 'xoa-tk', ten })).status, 200, ten);
  }
  // 6b) race: giao dịch xuất hiện sau lúc kiểm, trước lô xoá -> guard trong lô chặn và hoàn tác
  {
    const a = await addUser(env, 'xoa_race_a'), b = await addUser(env, 'xoa_race_b');
    for (const [uid, ten] of [[a, 'RaceA'], [b, 'RaceB']]) await env.DB.prepare('INSERT INTO characters (user_id, slot, data) VALUES (?,0,?)').bind(uid, hero(ten)).run();
    const batchGoc = env.DB.batch;
    env.DB.batch = async (l) => { sql.prepare("INSERT INTO giao_dich (a_user, a_ten, b_user, b_ten, a_slot, a_tien) VALUES (?,?,?,?,0,300)").run(a, 'xoa_race_a', b, 'xoa_race_b'); return batchGoc.call(env.DB, l); };
    const r = await xuLy({ viec: 'xoa-tk', ten: 'xoa_race_b' });
    env.DB.batch = batchGoc;
    assert.equal(r.status, 409, 'status ' + r.status);
    assert.equal(trongTk(b).users, 1); assert.equal(trongTk(b).nv, 1);
    assert.equal(dem('SELECT COUNT(*) n FROM giao_dich WHERE a_user=?', a), 1, 'giao dịch ký quỹ không bị xoá');
    assert.equal(dem('SELECT a_tien n FROM giao_dich WHERE a_user=?', a), 300);
    sql.prepare('DELETE FROM giao_dich WHERE a_user=?').run(a);
  }
  // 6c) race ngược: admin xoá thắng sau lúc /api/giao-dich tra người nhận, trước câu INSERT -> không tạo giao dịch mồ côi
  {
    const a = await addUser(env, 'xoa_moi_a'), b = await addUser(env, 'xoa_moi_b');
    for (const [uid, ten] of [[a, 'MoiA'], [b, 'MoiB']]) await env.DB.prepare('INSERT INTO characters (user_id, slot, data) VALUES (?,0,?)').bind(uid, hero(ten)).run();
    const ckA = await cookieFor(env, a);
    const prepGoc = env.DB.prepare;
    env.DB.prepare = function (s) { if (/^INSERT INTO giao_dich/.test(s)) sql.prepare('DELETE FROM users WHERE id=?').run(b); return prepGoc.call(this, s); };
    const r = await request(env, '/api/giao-dich', { method: 'POST', cookie: ckA, body: { viec: 'mo', o: 0, ten: 'xoa_moi_b' } });
    env.DB.prepare = prepGoc;
    assert.equal(r.status, 409, 'status ' + r.status);
    assert.equal(dem('SELECT COUNT(*) n FROM giao_dich WHERE a_user=? OR b_user=?', a, b), 0, 'giao dịch tới tài khoản đã xoá');
    assert.equal(trongTk(b).users, 0);
  }
  // 6d) đồng thời thật: mời giao dịch và xoá chạy song song -> không bao giờ có giao_dich trỏ tới tài khoản đã mất; hai lần xoá song song chỉ một lần thành công
  for (let i = 0; i < 6; i++) {
    const a = await addUser(env, `xoa_cc_a${i}`), b = await addUser(env, `xoa_cc_b${i}`);
    for (const [uid, ten] of [[a, `CcA${i}`], [b, `CcB${i}`]]) await env.DB.prepare('INSERT INTO characters (user_id, slot, data) VALUES (?,0,?)').bind(uid, hero(ten)).run();
    const ckA = await cookieFor(env, a);
    const [moi, xoa] = await Promise.all([
      request(env, '/api/giao-dich', { method: 'POST', cookie: ckA, body: { viec: 'mo', o: 0, ten: `xoa_cc_b${i}` } }),
      xuLy({ viec: 'xoa-tk', ten: `xoa_cc_b${i}` }),
    ]);
    assert.equal(dem('SELECT COUNT(*) n FROM giao_dich g WHERE g.b_user=? AND NOT EXISTS (SELECT 1 FROM users WHERE id=g.b_user)', b), 0, `vòng ${i}: giao dịch mồ côi`);
    if (xoa.status === 200) assert.equal(dem('SELECT COUNT(*) n FROM giao_dich WHERE b_user=?', b), 0, `vòng ${i}: đã xoá mà còn giao dịch`);
    else { assert.equal(xoa.status, 409, `vòng ${i}: xoá ${xoa.status}`); assert.equal(moi.status, 200, `vòng ${i}: xoá bị chặn thì giao dịch phải thành công`); }
    sql.prepare('DELETE FROM giao_dich WHERE a_user=?').run(a);
  }
  {
    const u = await addUser(env, 'xoa_song_song'); await themNv(u);
    const nk = nkXoa();
    const kq = await Promise.all([xuLy({ viec: 'xoa-tk', ten: 'xoa_song_song' }), xuLy({ viec: 'xoa-tk', ten: 'xoa_song_song' })]);
    assert.deepEqual(kq.map((r) => r.status).sort(), kq.some((r) => r.status === 409) ? [200, 409] : [200, 404]);
    assert.equal(nkXoa(), nk + 1, 'hai lần xoá song song phải chỉ ghi một dòng nhật ký');
    assert.equal(trongTk(u).users, 0);
  }
  assert.equal(baoVeKhac(), khacTruoc, 'dữ liệu người không liên quan bị đổi');
}

// S8-11b — schema thật có thể thiếu FK cascade (production tạo tay/trước FK): bảng cho/minh_chu/nhat_chia_se/tk_thuong/tong_kim/tu_lam
// còn dữ liệu của tài khoản → chặn 409, không xoá mồ côi, không đụng dữ liệu người khác; hết dữ liệu thì xoá bình thường.
{
  const HANG = {
    cho: 'user_id, ten, u, gia', minh_chu: 'user_id, slot, ngay', nhat_chia_se: 'user_id, ten, nhat', tk_thuong: 'user_id, slot, tran_id, ten, phe, hang',
    tong_kim: 'user_id, slot', tu_lam: 'user_id, slot, ngay, loai',
  };
  const GIA_TRI = {
    cho: (u) => [u, 'ban', 1, 10], minh_chu: (u) => [u, 0, '2026-11-24'], nhat_chia_se: (u) => [u, 'x', '[]'], tk_thuong: (u) => [u, 0, 1, 'x', 0, 1],
    tong_kim: (u) => [u, 0], tu_lam: (u) => [u, 0, '2026-11-24', 'l'],
  };
  const khongCascade = (sql, bang) => {
    const ddl = sql.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name=?").get(bang).sql;
    const moi = ddl.replace(/\s*REFERENCES\s+users\s*\(\s*id\s*\)\s+ON\s+DELETE\s+CASCADE/gi, '');
    assert.notEqual(moi, ddl, `${bang}: schema mẫu phải có FK cascade để gỡ`);
    sql.exec(`DROP TABLE ${bang}`); sql.exec(moi);
    assert.equal(Number(sql.prepare(`SELECT COUNT(*) n FROM pragma_foreign_key_list('${bang}') WHERE "table"='users'`).get().n), 0);
  };
  const dung = async (env, ten, admin = false) => { const id = await addUser(env, ten, { admin }); await env.DB.prepare('INSERT INTO characters (user_id, slot, data) VALUES (?,0,?)').bind(id, JSON.stringify({ v: 1, name: 'N' + ten, slot: 0, lvl: 1, gold: 1, bag: [] })).run(); return id; };
  const chen = (sql, bang, u) => sql.prepare(`INSERT INTO ${bang} (${HANG[bang]}) VALUES (${GIA_TRI[bang](u).map(() => '?').join(',')})`).run(...GIA_TRI[bang](u));
  const dem = (sql, bang, u) => Number(sql.prepare(`SELECT COUNT(*) n FROM ${bang} WHERE user_id=?`).get(u).n);

  for (const bang of Object.keys(HANG)) {
    const env = await makeEnv(), sql = env.DB._db;
    if (bang === 'tk_thuong') sql.exec("INSERT INTO tk_tran (bai) VALUES (380)");
    khongCascade(sql, bang);
    const qt = await addUser(env, 'qt_cas', { admin: true }), ck = await cookieFor(env, qt);
    const xoa = (ten) => request(env, '/api/quan-tri/xu-ly', { method: 'POST', cookie: ck, body: { viec: 'xoa-tk', ten } });
    const nan = await dung(env, 'nan_cas'), khac = await dung(env, 'khac_cas');
    chen(sql, bang, nan); chen(sql, bang, khac);
    const nk = Number(sql.prepare("SELECT COUNT(*) n FROM nhat_ky WHERE viec='xoa-tk'").get().n);
    const r = await xoa('nan_cas');
    assert.equal(r.status, 409, `${bang}: ${r.status}`);
    assert.equal(dem(sql, bang, nan), 1, `${bang}: dòng của nạn nhân bị xoá/để mồ côi`);
    assert.equal(dem(sql, bang, khac), 1, `${bang}: dòng của người khác bị đụng`);
    assert.equal(Number(sql.prepare('SELECT COUNT(*) n FROM users WHERE id=?').get(nan).n), 1);
    assert.equal(Number(sql.prepare('SELECT COUNT(*) n FROM characters WHERE user_id=?').get(nan).n), 1, `${bang}: mất nhân vật dù bị chặn`);
    assert.equal(Number(sql.prepare("SELECT COUNT(*) n FROM nhat_ky WHERE viec='xoa-tk'").get().n), nk);
    // dòng xuất hiện giữa lúc kiểm và lô (race): guard trong lô vẫn chặn
    const sach = await dung(env, 'sach_cas');
    const batchGoc = env.DB.batch;
    env.DB.batch = async (l) => { chen(sql, bang, sach); return batchGoc.call(env.DB, l); };
    const r2 = await xoa('sach_cas');
    env.DB.batch = batchGoc;
    assert.equal(r2.status, 409, `${bang} race: ${r2.status}`);
    assert.equal(dem(sql, bang, sach), 1); assert.equal(Number(sql.prepare('SELECT COUNT(*) n FROM users WHERE id=?').get(sach).n), 1);
    // hết ràng buộc → xoá được, dòng của người khác còn nguyên
    sql.prepare(`DELETE FROM ${bang} WHERE user_id=?`).run(nan);
    assert.equal((await xoa('nan_cas')).status, 200, bang);
    assert.equal(dem(sql, bang, khac), 1, `${bang}: xoá làm mất dòng người khác`);
    assert.equal(Number(sql.prepare('SELECT COUNT(*) n FROM users WHERE id=?').get(nan).n), 0);
  }

  // schema đúng (có cascade): dòng của nạn nhân đi theo, của người khác ở lại
  {
    const env = await makeEnv(), sql = env.DB._db;
    sql.exec("INSERT INTO tk_tran (bai) VALUES (380)");
    const qt = await addUser(env, 'qt_cas2', { admin: true }), ck = await cookieFor(env, qt);
    const nan = await dung(env, 'nan_cas2'), khac = await dung(env, 'khac_cas2');
    for (const bang of Object.keys(HANG)) { chen(sql, bang, nan); chen(sql, bang, khac); }
    const r = await request(env, '/api/quan-tri/xu-ly', { method: 'POST', cookie: ck, body: { viec: 'xoa-tk', ten: 'nan_cas2' } });
    assert.equal(r.status, 200, 'schema có cascade: ' + r.status);
    for (const bang of Object.keys(HANG)) { assert.equal(dem(sql, bang, nan), 0, bang); assert.equal(dem(sql, bang, khac), 1, bang); }
  }
  // không đọc được PRAGMA foreign_key_list → fail-closed như không cascade
  {
    const env = await makeEnv(), sql = env.DB._db;
    const qt = await addUser(env, 'qt_cas3', { admin: true }), ck = await cookieFor(env, qt);
    const nan = await dung(env, 'nan_cas3'); chen(sql, 'cho', nan);
    const prepGoc = env.DB.prepare;
    env.DB.prepare = function (s) { if (/^PRAGMA foreign_key_list/.test(s)) throw new Error('pragma-fixture'); return prepGoc.call(this, s); };
    const r = await request(env, '/api/quan-tri/xu-ly', { method: 'POST', cookie: ck, body: { viec: 'xoa-tk', ten: 'nan_cas3' } });
    env.DB.prepare = prepGoc;
    assert.equal(r.status, 409, 'status ' + r.status); assert.equal(dem(sql, 'cho', nan), 1);
  }
}

// S8-11c — biên nhận phòng chưa nhận (room_rewards.claimed=0) chặn xoá tài khoản; ba bên công bố (room-rewards, qc-loot, private-farm)
// chèn có điều kiện theo đúng user/character trong chính câu INSERT: xoá thắng thì không có biên nhận mồ côi, công bố thắng thì xoá bị chặn.
{
  const RR = await import('../src/room-rewards.js');
  const { flushQcLoot } = await import('../src/qc-loot-receipts.js');
  const { newQcLootGrant, makeQcLoot, readQcLoot } = await import('../src/qc-loot.js');
  const { publishPrivateDeaths } = await import('../src/private-farm-receipts.js');
  const { PrivateFarmStore } = await import('../src/private-farm-store.js');
  const { taoHeroMoi } = await import('../src/hero-moi.js');
  const { envNT } = await import('../src/nguyentu.js');
  const env = await makeEnv(), sql = env.DB._db;
  await RR.roomRewardSchema(env.DB);
  const dem = (q, ...a) => Number(sql.prepare(q).get(...a).n);
  const qt = await addUser(env, 'rr_qt', { admin: true }), ck = await cookieFor(env, qt);
  const xuLy = (b) => request(env, '/api/quan-tri/xu-ly', { method: 'POST', cookie: ck, body: b });
  const xoa = async (o, status = 200) => { const r = await xuLy({ viec: 'xoa-tk', ten: o.ten, lyDo: 'x' }); assert.equal(r.status, status, `${o.ten}: xoá ${r.status}`); };
  let soTk = 0;
  const mk = async (tien) => {
    const ten = `rr_${tien}_${soTk++}`, uid = await addUser(env, ten);
    await env.DB.prepare('INSERT INTO characters (user_id, slot, data) VALUES (?,0,?)').bind(uid, JSON.stringify({ v: 1, name: 'R' + uid, slot: 0, lvl: 30, exp: 0, gold: 100, xu: 0, bag: [], attr: {}, equip: {} })).run();
    return { ten, uid, cid: Number(sql.prepare('SELECT id FROM characters WHERE user_id=?').get(uid).id) };
  };
  const trong = (o) => ({ users: dem('SELECT COUNT(*) n FROM users WHERE id=?', o.uid), nv: dem('SELECT COUNT(*) n FROM characters WHERE user_id=?', o.uid), pending: dem('SELECT COUNT(*) n FROM room_rewards WHERE user_id=? AND claimed=0', o.uid) });
  const meta = makeQcLoot({ tpl: 3, lvl: 32, se: 1, x: 400, y: 500 }, 145, 10, 12345);
  const disk = () => ({ rows: new Map(), async list({ prefix }) { return structuredClone(new Map([...this.rows].filter(([k]) => k.startsWith(prefix)))); }, async transaction(fn) { const next = structuredClone(this.rows); await fn({ put: async (k, v) => next.set(k, structuredClone(v)), delete: async (k) => next.delete(k), setAlarm: async () => {}, deleteAlarm: async () => {} }); this.rows = next; } });
  const tuPrivate = async (o) => {
    const storage = disk(), owner = { uid: o.uid, slot: 0, characterId: o.cid, zone: 145 };
    const hero = { ...taoHeroMoi(0, { name: 'PF' + o.uid, series: 0, sex: 'm' }).hero, lvl: 40, gold: 100, bag: [], equip: {}, skills: {}, srv: { vt: { z: 145, x: 100, y: 200, c: 0, t: Date.now() }, mau: { hp: 100 } }, viTri: { z: 145, x: 100, y: 200 } };
    let seed = 0;
    const farm = new PrivateFarmStore(storage, owner, { random: () => .5, lootSeed: () => seed }), entry = await farm.enter();
    const actor = (await farm.command({ stream: entry.stream, seq: 1, spawn: [{ i: 0, x: 100, y: 200 }] })).actors[0];
    for (let i = 0; i < 20000; i++) { seed = Math.imul(i, 2654435761) >>> 0; if (readQcLoot(makeQcLoot({ ...actor.spawn, x: 100, y: 200 }, 145, 0, seed)).items.some((it) => it.pcNative)) break; }
    storage.rows.get('pve:v2:zone:145:actor:0').hp = 1;
    await farm.command({ stream: entry.stream, seq: 2, hits: [{ id: actor.spawn.id, skill: 0 }] }, { owner, hero, now: Date.now() });
    return [...storage.rows].find(([k]) => k.startsWith('pve:v2:death:'))[1];
  };
  // mỗi bên công bố: flush() trả true khi đã nhận ack (xoá khỏi outbox / ghi nhận), false khi giữ lại; lỗi "chưa xác nhận" là retry hợp lệ.
  const BEN = {
    room: async (o) => { const ph = { env }; assert.ok(RR.queueRoomReward(ph, 'qcCho', o.ten, { uid: o.uid, o: 0, characterId: o.cid }, 'qcKq', 145, 10)); const id = ph.qcCho.get(o.ten)._grants[0].id; return { id, flush: () => RR.flushRoomRewards(ph), acked: () => !ph.qcCho.get(o.ten)._grants.length, sai: null }; },
    roomVitri: async (o) => { const ph = { env }; assert.ok(RR.queueRoomReward(ph, 'qcCho', o.ten, { uid: o.uid, o: 0, characterId: o.cid }, 'qcKq', 145, 10)); const g = ph.qcCho.get(o.ten)._grants[0]; g.producer = 'combat:' + String(o.uid).padStart(64, '0'); g.sequence = 1; return { id: g.id, flush: () => RR.flushRoomRewards(ph), acked: () => !ph.qcCho.get(o.ten)._grants.length, sai: null }; },
    qc: async (o) => { const g = newQcLootGrant(o.ten, { uid: o.uid, o: 0, characterId: o.cid }, 145, meta), ph = { env, qcDrops: new Map([[g.id, g]]) }; return { id: g.id, flush: () => flushQcLoot(ph), acked: () => ph.qcDrops.size === 0, sai: /qc-loot-publication-not-confirmed/ }; },
    private: async (o) => { const g = await tuPrivate(o); let ok = false; return { id: g.id, flush: async () => { ok = false; await publishPrivateDeaths(env.DB, [g]); ok = true; }, acked: () => ok, sai: /private-publication-not-confirmed/ }; },
  };
  const thu = async (p) => { try { await p.flush(); } catch (e) { assert.ok(p.sai && p.sai.test(String(e.message)), 'lỗi không mong đợi: ' + e.message); } return p.acked(); };
  const nhapVao = (host, ten, f) => { const goc = host[ten]; host[ten] = function (...a) { host[ten] = goc; return f.call(this, goc, a); }; };

  for (const loai of Object.keys(BEN)) {
    // 1) thưởng hợp lệ: công bố được; còn thưởng chưa nhận → xoá bị chặn 409, không mất gì; nhận xong thì xoá được
    {
      const o = await mk(loai), p = await BEN[loai](o);
      assert.equal(await thu(p), true, `${loai}: công bố thưởng hợp lệ`);
      assert.equal(dem('SELECT COUNT(*) n FROM room_rewards WHERE id=?', p.id), 1);
      const truoc = JSON.stringify([trong(o), sql.prepare('SELECT * FROM room_rewards WHERE user_id=?').all(o.uid)], (_k, v) => (typeof v === 'bigint' ? String(v) : v)), nk = dem("SELECT COUNT(*) n FROM nhat_ky WHERE viec='xoa-tk'");
      await xoa(o, 409);
      assert.equal(JSON.stringify([trong(o), sql.prepare('SELECT * FROM room_rewards WHERE user_id=?').all(o.uid)], (_k, v) => (typeof v === 'bigint' ? String(v) : v)), truoc, `${loai}: xoá bị chặn mà DB vẫn đổi`);
      assert.equal(dem("SELECT COUNT(*) n FROM nhat_ky WHERE viec='xoa-tk'"), nk);
      assert.deepEqual(trong(o), { users: 1, nv: 1, pending: 1 });
      if (loai === 'room') {
        const kq = await RR.claimRoomRewards(envNT(env), o.uid, 0);
        assert.ok(kq, 'nhận thưởng thật'); assert.equal(dem('SELECT claimed n FROM room_rewards WHERE id=?', p.id), 1);
      } else sql.prepare('UPDATE room_rewards SET claimed=1 WHERE id=?').run(p.id);
      await xoa(o);
      assert.deepEqual(trong(o), { users: 0, nv: 0, pending: 0 });
    }
    // 2) công bố thắng SAU lúc kiểm, TRƯỚC lô xoá → guard trong lô chặn và hoàn tác
    {
      const o = await mk(loai), p = await BEN[loai](o);
      nhapVao(env.DB, 'batch', async (goc, a) => { assert.equal(await thu(p), true); return goc.apply(env.DB, a); });
      await xoa(o, 409);
      assert.deepEqual(trong(o), { users: 1, nv: 1, pending: 1 }, `${loai}: công bố-trước-xoá`);
      assert.equal(dem('SELECT COUNT(*) n FROM room_rewards WHERE id=?', p.id), 1);
      sql.prepare('UPDATE room_rewards SET claimed=1 WHERE id=?').run(p.id); await xoa(o);
    }
    // 3) xoá thắng SAU lúc bên công bố đọc chủ (đọc cũ), TRƯỚC câu INSERT → không biên nhận mồ côi, không ack, lần sau vào quarantine
    {
      const o = await mk(loai), p = await BEN[loai](o);
      if (loai === 'room' || loai === 'roomVitri') {
        const goc = env.DB.prepare;
        env.DB.prepare = function (s) {
          const st = goc.call(this, s);
          if (s !== 'SELECT id FROM characters WHERE user_id = ? AND slot = ?') return st;
          env.DB.prepare = goc;
          return { bind: (...a) => { const b = st.bind(...a); return { first: async () => { const r = await b.first(); await xoa(o); return r; } }; } };
        };
      } else nhapVao(env.DB, 'batch', async (goc, a) => { const r = await goc.apply(env.DB, a); await xoa(o); return r; });
      assert.equal(await thu(p), false, `${loai}: xoá thắng mà vẫn ack`);
      assert.equal(dem('SELECT COUNT(*) n FROM room_rewards WHERE user_id=?', o.uid), 0, `${loai}: biên nhận mồ côi sau khi xoá`);
      assert.equal(dem('SELECT COUNT(*) n FROM room_reward_positions WHERE receipt_id=?', p.id), 0);
      assert.deepEqual(trong(o), { users: 0, nv: 0, pending: 0 });
      assert.equal(dem('SELECT COUNT(*) n FROM room_reward_quarantine WHERE id=?', p.id), 0, `${loai}: chưa quyết định số phận thì chưa quarantine`);
      assert.equal(await thu(p), true, `${loai}: lần flush sau phải ack`);
      assert.equal(dem('SELECT COUNT(*) n FROM room_reward_quarantine WHERE id=? AND reason=?', p.id, 'owner-not-found'), 1, `${loai}: thưởng phải còn dấu vết (quarantine), không biến mất`);
      assert.equal(dem('SELECT COUNT(*) n FROM room_rewards WHERE user_id=?', o.uid), 0);
    }
    // 4) xoá xong rồi mới công bố → quarantine owner-not-found, không biên nhận
    {
      const o = await mk(loai), p = await BEN[loai](o);
      await xoa(o);
      assert.equal(await thu(p), true, `${loai}: chủ đã xoá`);
      assert.equal(dem('SELECT COUNT(*) n FROM room_rewards WHERE user_id=?', o.uid), 0);
      assert.equal(dem('SELECT COUNT(*) n FROM room_reward_quarantine WHERE id=?', p.id), 1);
    }
  }
  assert.equal(dem('SELECT COUNT(*) n FROM room_rewards r WHERE r.claimed=0 AND NOT EXISTS (SELECT 1 FROM users u WHERE u.id=r.user_id)'), 0, 'biên nhận chưa nhận mồ côi');
}

console.log('PASS audit regressions: F01 realm-config, F03 admin autosave, F12 login limits/lockout/race/fail-closed, F17 CSP, S8-10 quản trị phân quyền, S8-11 xoá tài khoản nguyên tử (giao dịch/nhật ký/FK)');
