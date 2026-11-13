// Ground ownership is stored beside characters so debit/claim can be atomic.
const initialized = new WeakMap();
export async function groundDB(env) {
  const db = env.DB.raw && env.DB._ver ? env.DB.raw : env.DB;
  let ready = initialized.get(db);
  if (!ready) {
    ready = db.batch([
      db.prepare("CREATE TABLE IF NOT EXISTS ground_items (id TEXT PRIMARY KEY, zone INTEGER NOT NULL, item TEXT NOT NULL, expires INTEGER NOT NULL)"),
      db.prepare("CREATE INDEX IF NOT EXISTS ground_items_zone_expiry ON ground_items(zone, expires)"),
      db.prepare("CREATE INDEX IF NOT EXISTS ground_items_expiry ON ground_items(expires)"),
    ])
      .catch(e => { initialized.delete(db); throw e; });
    initialized.set(db, ready);
  }
  await ready;
  return db;
}
