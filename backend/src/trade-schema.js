// Extend existing installs without guessing the owner slot of legacy escrow.
const initialized = new WeakMap();
export async function tradeSchema(db) {
  let ready = initialized.get(db);
  if (!ready) {
    ready = (async () => {
      for (const [name, type] of [['a_slot','INTEGER'], ['b_slot','INTEGER'], ['rev','INTEGER NOT NULL DEFAULT 0']]) {
        const columns = await db.prepare('PRAGMA table_info(giao_dich)').all();
        if ((columns.results || []).some(c => c.name === name)) continue;
        try { await db.prepare(`ALTER TABLE giao_dich ADD COLUMN ${name} ${type}`).run(); }
        catch (e) {
          const again = await db.prepare('PRAGMA table_info(giao_dich)').all();
          if (!(again.results || []).some(c => c.name === name)) throw e;
        }
      }
      // The test and insert execute under the same SQLite/D1 write transaction.
      await db.prepare("CREATE TRIGGER IF NOT EXISTS trade_single_account BEFORE INSERT ON giao_dich WHEN EXISTS (SELECT 1 FROM giao_dich WHERE a_user IN (NEW.a_user,NEW.b_user) OR b_user IN (NEW.a_user,NEW.b_user)) BEGIN SELECT RAISE(ABORT,'trade_account_busy'); END").run();
    })().catch(e => { initialized.delete(db); throw e; });
    initialized.set(db, ready);
  }
  await ready;
}
