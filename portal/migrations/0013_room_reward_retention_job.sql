-- Durable cursor, bounded-run telemetry and a fenced lease. No receipt deletion.
CREATE TABLE IF NOT EXISTS room_reward_retention_job(
 name TEXT NOT NULL PRIMARY KEY CHECK(name='combat-v1'),
 cursor_at INTEGER,cursor_id TEXT,
 version INTEGER NOT NULL DEFAULT 0 CHECK(version>=0),
 lease_token TEXT,lease_until INTEGER NOT NULL DEFAULT 0 CHECK(lease_until>=0),
 runs INTEGER NOT NULL DEFAULT 0,cycles INTEGER NOT NULL DEFAULT 0,failures INTEGER NOT NULL DEFAULT 0,
 last_started INTEGER,last_finished INTEGER,last_error TEXT,
 last_scanned INTEGER NOT NULL DEFAULT 0,last_deleted INTEGER NOT NULL DEFAULT 0,
 total_scanned INTEGER NOT NULL DEFAULT 0,total_deleted INTEGER NOT NULL DEFAULT 0,
 CHECK((cursor_at IS NULL AND cursor_id IS NULL) OR (cursor_at IS NOT NULL AND typeof(cursor_at)='integer' AND cursor_at>=0 AND cursor_id IS NOT NULL AND length(cursor_id) BETWEEN 1 AND 128))
);
