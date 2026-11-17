-- Apply to the selected environment only; no remote migration is run by this audit.
CREATE TABLE IF NOT EXISTS ground_items (id TEXT PRIMARY KEY, zone INTEGER NOT NULL, item TEXT NOT NULL, expires INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS ground_items_zone_expiry ON ground_items(zone, expires);
CREATE INDEX IF NOT EXISTS ground_items_expiry ON ground_items(expires);
