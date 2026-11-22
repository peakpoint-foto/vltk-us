import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync, mkdtempSync, copyFileSync, unlinkSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const base = readFileSync(new URL('../schema.sql', import.meta.url), 'utf8');
const migrations = new URL('../../portal/migrations/', import.meta.url);
const names = readdirSync(migrations).filter(n => n.endsWith('.sql')).sort();
let failed = 0;
for (const mode of ['fresh', 'legacy']) {
  const db = new DatabaseSync(':memory:');
  try {
    const schema = mode === 'fresh' ? base : base
      .replace(/^\s*ver\s+INTEGER[^\n]*\n/m, '')
      .replace(/CREATE TRIGGER IF NOT EXISTS characters_ver[\s\S]*?END;/, '')
      .replace(/-- Game administration audit log \(migration 0007\)\.[\s\S]*$/, '');
    db.exec(schema);
    db.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'migration-fixture','salt','hash'); INSERT INTO characters(user_id,slot,data) VALUES(1,0,'{\"gold\":123}');");
    for (const name of names) {
      // 0002 is the documented legacy-only ALTER. Fresh schema already has ver.
      const path = mode === 'fresh' && name === '0002_nguyen_tu.sql'
        ? new URL('../staging-migrations/' + name, import.meta.url) : new URL(name, migrations);
      // 0027 alters the runtime-created `online` table (backend/src/schema.js); real DBs already have it.
      if (name === '0027_online_mode.sql') db.exec(readFileSync(new URL('../src/schema.js', import.meta.url), 'utf8').match(/"(CREATE TABLE IF NOT EXISTS online [^"]+)"/)[1]);
      db.exec(readFileSync(path, 'utf8'));
    }
    assert.equal(db.prepare('SELECT data FROM characters WHERE user_id=1').get().data, '{"gold":123}');
    db.exec("INSERT INTO nhat_ky(boi,viec,chi_tiet,luc) VALUES('admin','test','fixture',CURRENT_TIMESTAMP)");
    const before = db.prepare('SELECT ver FROM characters WHERE user_id=1').get().ver;
    db.exec("UPDATE characters SET data='{\"gold\":124}' WHERE user_id=1");
    assert.equal(db.prepare('SELECT ver FROM characters WHERE user_id=1').get().ver, before + 1);
    db.exec('BEGIN');
    try {
      db.exec("UPDATE characters SET data='{\"gold\":999}' WHERE user_id=1; INSERT INTO chan_nt(x) VALUES(NULL)");
      assert.fail('guard must reject invalid batch');
    } catch (error) { db.exec('ROLLBACK'); assert.match(error.message, /NOT NULL/); }
    assert.equal(JSON.parse(db.prepare('SELECT data FROM characters WHERE user_id=1').get().data).gold, 124);
    db.exec(readFileSync(new URL('0007_nhat_ky.sql', migrations), 'utf8'));
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM nhat_ky').get().n, 1);
    const dir = mkdtempSync(join(tmpdir(), 'vltk-migration-audit-'));
    const snapshot = join(dir, 'backup.sqlite'), restored = join(dir, 'restored.sqlite');
    let copy;
    try {
      db.prepare('VACUUM INTO ?').run(snapshot);
      copyFileSync(snapshot, restored);
      copy = new DatabaseSync(restored, { readOnly: true });
      assert.equal(copy.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
      assert.equal(copy.prepare('SELECT data FROM characters WHERE user_id=1').get().data,
        db.prepare('SELECT data FROM characters WHERE user_id=1').get().data);
      assert.equal(copy.prepare('SELECT COUNT(*) AS n FROM nhat_ky').get().n, 1);
      assert.equal(copy.prepare('SELECT COUNT(*) AS n FROM sqlite_master WHERE type=\'trigger\' AND name=\'characters_ver\'').get().n, 1);
    } finally {
      copy?.close();
      for (const file of [restored, snapshot]) try { unlinkSync(file); } catch (e) { if (e.code !== 'ENOENT') throw e; }
      rmdirSync(dir);
    }
    console.log('PASS migration', mode, 'preserves data, version trigger, transaction rollback, idempotent audit table');
    console.log('PASS backup/restore', mode, 'integrity, character data, audit rows and trigger');
  } catch (error) { failed++; console.error('FAIL migration', mode, error.message); }
  finally { db.close(); }
}
process.exitCode = failed ? 1 : 0;
