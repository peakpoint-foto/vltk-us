-- Bounded keyset scan over source positions. No data deletion/backfill.
CREATE INDEX IF NOT EXISTS room_reward_positions_retention
ON room_reward_positions(published_at,receipt_id);
