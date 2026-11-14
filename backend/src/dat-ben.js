// Ground ownership is stored beside characters so debit/claim can be atomic.
const initialized = new WeakMap();
const cleanupWindows = new WeakMap();

// Expiry is enforced by reads and pickup, independently of physical deletion.
// Reserve before awaiting D1; requests never share another request's promise.
export async function cleanupExpiredGround(db, now = Date.now()) {
  const previous = cleanupWindows.get(db);
  if (previous && now >= previous.startedAt && now < previous.nextAt) return false;
  const reservation = { startedAt: now, nextAt: now + 1000 };
  cleanupWindows.set(db, reservation);
  try {
    await db.prepare("DELETE FROM ground_items WHERE id IN (SELECT id FROM ground_items WHERE expires <= ? LIMIT 100)").bind(now).run();
    return true;
  } catch (error) {
    if (cleanupWindows.get(db) === reservation) cleanupWindows.delete(db);
    throw error;
  }
}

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
