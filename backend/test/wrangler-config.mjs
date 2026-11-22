// Audit 22/11/2026 (F01, F02, F04): kiểm tĩnh mọi backend/wrangler*.toml trước khi deploy.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
const dir = new URL('../', import.meta.url);
const files = readdirSync(dir).filter(f => /^wrangler.*\.toml$/.test(f));
assert.ok(files.includes('wrangler.toml'), 'thiếu backend/wrangler.toml');
const strip = s => s.replace(/^﻿/, '').replace(/\r/g, '').split('\n').map(l => l.replace(/\s+#.*$/, '').replace(/^\s*#.*$/, '')).join('\n');
function parse(text) {
  const cfg = { top: {}, vars: {}, bindings: [], migrations: [], d1: [] };
  let section = 'top', cur = null;
  for (const line of strip(text).split('\n')) {
    const t = line.trim(); if (!t) continue;
    let m;
    if ((m = t.match(/^\[\[(.+)\]\]$/))) { section = m[1]; cur = {}; if (section === 'durable_objects.bindings') cfg.bindings.push(cur); else if (section === 'migrations') cfg.migrations.push(cur); else if (section === 'd1_databases') cfg.d1.push(cur); continue; }
    if ((m = t.match(/^\[(.+)\]$/))) { section = m[1]; cur = null; continue; }
    if ((m = t.match(/^([A-Za-z0-9_]+)\s*=\s*(.+)$/))) {
      const value = m[2].trim().replace(/^"(.*)"$/, '$1');
      if (section === 'vars') cfg.vars[m[1]] = value;
      else if (section === 'top') cfg.top[m[1]] = value;
      else if (cur) cur[m[1]] = value;
    }
  }
  return cfg;
}
const index = readFileSync(new URL('../src/index.js', import.meta.url), 'utf8');
const exported = [...index.matchAll(/export \{ (\w+) \} from/g)].map(m => m[1]);
assert.ok(exported.includes('Phong') && exported.includes('PveWorld'), 'index.js phải export Phong và PveWorld');
const byName = new Map(), byDb = new Map();
for (const file of files) {
  const cfg = parse(readFileSync(new URL(file, dir), 'utf8'));
  const name = cfg.top.name;
  const realm = cfg.vars.REALM_ID, compat = cfg.vars.REALM_COMPAT;
  assert.equal(cfg.top.minify, 'true', `${file}: cần minify = true (F16: bundle lớn làm chậm khởi động)`);
  // Worker chỉ-portal (entry riêng chặn mọi API ghi của game và /ws) không cần realm/cổng staging của game.
  const gameEntry = cfg.top.main === 'src/index.js';
  if (gameEntry) assert.ok((['ctc', 'phlt'].includes(realm) && compat !== '1') || (!realm && compat === '1'),
    `${file}: cần đúng một trong REALM_ID ("ctc"|"phlt") hoặc REALM_COMPAT="1"; nếu không mọi API ghi + /ws trả 503 realm-config`);
  for (const [binding, cls] of [['PHONG', 'Phong'], ['PVE_WORLDS', 'PveWorld']]) {
    assert.ok(cfg.bindings.some(b => b.name === binding && b.class_name === cls), `${file}: thiếu binding Durable Object ${binding} → ${cls}`);
    assert.ok(cfg.migrations.some(m => (m.new_sqlite_classes || m.new_classes || '').includes(`"${cls}"`)), `${file}: thiếu [[migrations]] tạo lớp ${cls}`);
  }
  if (gameEntry && /staging/.test(name)) {
    assert.equal(cfg.vars.STAGING_SAFE_MODE, '1', `${file}: Worker staging phải có STAGING_SAFE_MODE="1"`);
    assert.ok((cfg.vars.STAGING_ALLOWED_ACCOUNTS || cfg.vars.STAGING_COMBAT_QA_ACCOUNT || '').trim(), `${file}: staging cần danh sách tài khoản được phép`);
  } else if (!/staging/.test(name)) {
    assert.equal(cfg.vars.TEST_MODE, undefined, `${file}: TEST_MODE không được đặt ở production`);
    assert.equal(cfg.vars.STAGING_SAFE_MODE, undefined, `${file}: production không dùng cổng staging`);
  }
  // F22: cùng một D1 thì phải cùng chuỗi migration, nếu không wrangler áp nhầm chuỗi production lên staging.
  for (const db of cfg.d1) {
    if (db.migrations_dir === '../portal/migrations') assert.ok(!/staging/.test(db.database_name || ''), `${file}: DB staging "${db.database_name}" không được dùng chuỗi migration production`);
    const seen = byDb.get(db.database_id);
    if (seen) assert.equal(db.migrations_dir, seen[1], `${file} và ${seen[0]} cùng D1 ${db.database_name} nhưng khác migrations_dir`);
    else byDb.set(db.database_id, [file, db.migrations_dir]);
  }
  if (byName.has(name)) {
    const [other, ocfg] = byName.get(name);
    for (const k of ['REALM_ID', 'REALM_COMPAT', 'STAGING_SAFE_MODE', 'STAGING_ALLOWED_ACCOUNTS', 'STAGING_COMBAT_QA_ACCOUNT'])
      assert.equal(cfg.vars[k], ocfg.vars[k], `${file} và ${other} cùng deploy Worker "${name}" nhưng khác ${k}`);
  } else byName.set(name, [file, cfg]);
}
console.log(`PASS wrangler config: ${files.join(', ')} có realm, binding PHONG/PVE_WORLDS + migration, cổng staging khớp nhau`);
