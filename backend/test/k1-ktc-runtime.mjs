// K1 (16/11/2026): Worker thật (backend/src/index.js) trên workerd + D1 cục bộ — mua rồi dùng MỌI món có giá ở Kỳ Trân Các / Phúc Duyên
// đúng như client (POST /api/do muaKtc|muaPd rồi act "dung", theo chon/hoiSo nếu máy chủ hỏi). Không gọi dịch vụ thật.
//   AUDIT_TOOL_MODULES=<thư mục node_modules có miniflare + esbuild> node backend/test/k1-ktc-runtime.mjs
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
const modules = process.env.AUDIT_TOOL_MODULES || 'C:/Users/Admin/AppData/Local/npm-cache/_npx/d77349f55c2be1c0/node_modules';
const require = createRequire(join(resolve(modules), '_k1_audit.cjs'));
const {Miniflare} = require('miniflare'), {build} = require('esbuild');
const root = fileURLToPath(new URL('../../', import.meta.url));
const VD = JSON.parse(readFileSync(join(root, 'backend/src/vat-dung.json'), 'utf8'));
const G = JSON.parse(readFileSync(join(root, 'backend/src/ktc-gia.json'), 'utf8'));
const AN = new Set(['ms:1157', 'ms:15', 'ms:1884', 'qk:979']);
const bundle = await build({entryPoints: [join(root, 'backend/src/index.js')], bundle: true, write: false, format: 'esm', platform: 'browser', target: 'es2022', logLevel: 'silent'});
const mf = new Miniflare({modules: true, script: bundle.outputFiles[0].text, compatibilityDate: '2026-01-01', d1Databases: {DB: 'k1-runtime'},
  durableObjects: {PHONG: {className: 'Phong', useSQLite: true}, PVE_WORLDS: {className: 'PveWorld', useSQLite: true}},
  bindings: {REALM_COMPAT: '1', SESSION_KEY: 'k1-secret', SESSION_TTL: '604800'}, serviceBindings: {ASSETS: () => new Response('', {status: 404})}});
let pass = 0;
try {
  const db = await mf.getD1Database('DB'), schema = new DatabaseSync(':memory:');
  for (const p of ['backend/schema.sql', 'portal/migrations/0001_portal.sql']) schema.exec(readFileSync(join(root, p), 'utf8'));
  for (const r of schema.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 0 ELSE 1 END").all()) await db.prepare(r.sql).run();
  let cookie = '';
  const call = async (path, body, method = 'POST') => { const r = await mf.dispatchFetch('https://k1.test' + path, {method, headers: {'Content-Type': 'application/json', Cookie: cookie}, body: method === 'GET' ? undefined : JSON.stringify(body)}); let j = null; try { j = await r.json(); } catch {} return {status: r.status, cookie: r.headers.get('set-cookie'), j}; };
  const reg = await call('/api/dang-ky', {ten: 'k1runtime', mk: 'local-password-123'}); assert.equal(reg.status, 200); cookie = reg.cookie.split(';')[0];
  const base = {name: 'K1Runtime', lvl: 120, exp: 0, gold: 1000000, xu: 100000, pd: {diem: 100000}, fac: 0, bag: [], equip: {}, skills: {'318': 5, '709': 3}, skMin: {}, attr: {}, viTri: {z: 53, x: 1, y: 1}};
  await db.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').bind(JSON.stringify(base)).run();
  const write = (h) => db.prepare('UPDATE characters SET data=? WHERE user_id=1 AND slot=0').bind(JSON.stringify(h)).run();
  const read = async () => JSON.parse((await db.prepare('SELECT data FROM characters WHERE user_id=1 AND slot=0').first()).data);
  const priced = [...new Set([...Object.keys(G.xu), ...Object.keys(G.pd)])].sort();
  const ketQua = [];
  for (const k of priced) {
    const d = (VD.items[k] || {}).dung, act = G.xu[k] ? 'muaKtc' : 'muaPd';
    const moi = d && (d.loai === 'sach' || d.loai === 'sach120');
    await write({...base, fac: d && d.loai === 'sach' ? d.phai : 0, ...(moi ? {skills: {}} : {})});
    const mua = await call('/api/do', {o: 0, act, k, n: 1});
    if (AN.has(k)) { assert.equal(mua.status, 409, k); assert.match(mua.j.loi, /tạm ngừng bán/); ketQua.push([k, 'ẩn']); continue; }
    assert.equal(mua.status, 200, `${k} ${JSON.stringify(mua.j)}`);
    const h1 = await read(), b = h1.bag.find((x) => x.k === k);
    if (!d || d.loai === 'nop') { ketQua.push([k, 'không phải món chuột phải']); continue; }
    let r = await call('/api/do', {o: 0, act: 'dung', u: b.u, k});
    if (r.status === 200 && r.j.chon) r = await call('/api/do', {o: 0, act: 'dung', u: b.u, k, chon: r.j.chon[0][0]});
    if (r.status === 200 && r.j.hoiSo) r = await call('/api/do', {o: 0, act: 'dung', u: b.u, k, so: r.j.hoiSo});
    assert.equal(r.status, 200, `${k} ${d.loai} ${JSON.stringify(r.j && (r.j.loi || r.j))}`);
    const h2 = await read();
    assert.ok(!h2.bag.some((x) => x.u === b.u && x.k === k && (x.con === undefined || x.con === b.con)), `${k} không bị trừ`);
    ketQua.push([k, d.loai, r.j.msg || '']);
  }
  pass++; console.log(`PASS ${priced.length} món có giá: ${ketQua.filter((x) => x[1] === 'ẩn').length} ẩn (409 khi mua), ${ketQua.filter((x) => x[1] !== 'ẩn' && x[1] !== 'không phải món chuột phải').length} dùng được và bị trừ, ${ketQua.filter((x) => x[1] === 'không phải món chuột phải').length} món nộp NPC`);
  // Tiên Thảo Lộ qua nhịp: hero.buff và hệ số kinh nghiệm
  await write({...base, bag: [{u: 1000001, k: 'ms:71', n: 1}]});
  const t = await call('/api/do', {o: 0, act: 'dung', u: 1000001, k: 'ms:71'});
  assert.equal(t.status, 200); assert.ok(t.j.nv.buff.x2 > 3590 && t.j.nv.buff.x2 <= 3600); assert.ok((await read()).srv.buffHet.x2 > Date.now());
  pass++; console.log('PASS Tiên Thảo Lộ qua HTTP: máy chủ giữ hạn, trả hero.buff giây còn lại');
  const again = await call('/api/do', {o: 0, act: 'dung', u: 1000001, k: 'ms:71'});
  assert.equal(again.status, 409);
  pass++; console.log('PASS dùng lại món đã hết trong túi → 409, không trừ gì thêm');
  console.log(`${pass} PASS`);
} finally { await mf.dispose(); }
