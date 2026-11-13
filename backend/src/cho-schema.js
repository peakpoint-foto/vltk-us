const initialized = new WeakMap();
export async function marketSchema(db) {
  let ready = initialized.get(db);
  if (!ready) {
    ready = (async () => {
      const columns = await db.prepare('PRAGMA table_info(cho)').all();
      if (!(columns.results || []).some(c => c.name === 'item')) {
        try { await db.prepare('ALTER TABLE cho ADD COLUMN item TEXT').run(); }
        catch (e) {
          const again = await db.prepare('PRAGMA table_info(cho)').all();
          if (!(again.results || []).some(c => c.name === 'item')) throw e;
        }
      }
    })().catch(e => { initialized.delete(db); throw e; });
    initialized.set(db, ready);
  }
  await ready;
}
