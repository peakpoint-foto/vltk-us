-- Persist PvE visit revisions and one receipt per durable death ID.
CREATE TABLE IF NOT EXISTS pve_visits (character_id INTEGER PRIMARY KEY REFERENCES characters(id) ON DELETE CASCADE, revision INTEGER NOT NULL DEFAULT 0 CHECK(revision >= 0));
CREATE TRIGGER IF NOT EXISTS pve_character_visit AFTER UPDATE OF data ON characters
WHEN CASE WHEN json_valid(OLD.data) AND json_valid(NEW.data) THEN
  typeof(COALESCE(json_extract(OLD.data, '$.viTri.z'), json_extract(OLD.data, '$.srv.vt.z'), 0)) IN ('integer', 'real')
  AND typeof(COALESCE(json_extract(NEW.data, '$.viTri.z'), json_extract(NEW.data, '$.srv.vt.z'), 0)) IN ('integer', 'real')
  AND COALESCE(json_extract(OLD.data, '$.viTri.z'), json_extract(OLD.data, '$.srv.vt.z'), 0)
      IS NOT COALESCE(json_extract(NEW.data, '$.viTri.z'), json_extract(NEW.data, '$.srv.vt.z'), 0)
ELSE 0 END
BEGIN UPDATE pve_visits SET revision = revision + 1 WHERE character_id = NEW.id; END;

-- One durable receipt per PvE death: the deterministic death id is the key.
CREATE TABLE IF NOT EXISTS pve_receipts (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  account TEXT NOT NULL,
  user_id INTEGER NOT NULL,
  slot INTEGER NOT NULL,
  character_id INTEGER NOT NULL,
  zone INTEGER NOT NULL,
  kn INTEGER NOT NULL CHECK(typeof(kn) = 'integer' AND kn >= 0),
  at INTEGER NOT NULL CHECK(typeof(at) = 'integer' AND at >= 0),
  payload TEXT NOT NULL,
  claimed_at INTEGER
);
