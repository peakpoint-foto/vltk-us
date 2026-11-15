// Visits update in the same transaction as every numeric canonical map change.
// Unregistered characters have no counter row and incur no extra row mutation.
import {PVE_RECEIPTS_TABLE} from './pve-receipts.js';
export const PVE_VISITS_TABLE="CREATE TABLE IF NOT EXISTS pve_visits (character_id INTEGER PRIMARY KEY REFERENCES characters(id) ON DELETE CASCADE, revision INTEGER NOT NULL DEFAULT 0 CHECK(typeof(revision) = 'integer' AND revision >= 0))";
export const PVE_VISITS_TRIGGER=`CREATE TRIGGER IF NOT EXISTS pve_character_visit AFTER UPDATE OF data ON characters
WHEN CASE WHEN json_valid(OLD.data) AND json_valid(NEW.data) THEN
  typeof(COALESCE(json_extract(OLD.data, '$.viTri.z'), json_extract(OLD.data, '$.srv.vt.z'), 0)) IN ('integer', 'real')
  AND typeof(COALESCE(json_extract(NEW.data, '$.viTri.z'), json_extract(NEW.data, '$.srv.vt.z'), 0)) IN ('integer', 'real')
  AND COALESCE(json_extract(OLD.data, '$.viTri.z'), json_extract(OLD.data, '$.srv.vt.z'), 0)
      IS NOT COALESCE(json_extract(NEW.data, '$.viTri.z'), json_extract(NEW.data, '$.srv.vt.z'), 0)
ELSE 0 END
BEGIN UPDATE pve_visits SET revision = revision + 1 WHERE character_id = NEW.id; END`;
const ready=new WeakMap();
export function ensurePveSchema(db){
  let pending=ready.get(db);
  if(!pending){pending=(async()=>{
    await db.batch([db.prepare(PVE_VISITS_TABLE),db.prepare(PVE_RECEIPTS_TABLE),db.prepare(PVE_VISITS_TRIGGER)]);
    // Older preview rows predate the claim column; heal them once per instance.
    try{await db.prepare('ALTER TABLE pve_receipts ADD COLUMN claimed_at INTEGER').run();}catch{}
  })();ready.set(db,pending);pending.catch(()=>ready.delete(db));}
  return pending;
}
