-- Portal v2 trên staging = portal/migrations/0021_portal_v2.sql (danh mục, thẻ, ghim bài + chỉ mục).
-- starts_at/ends_at đã có sẵn trên DB staging. Staging DB đã ghi 0025_missing_tables, 0027_online_mode
-- (không có trong repo), nên file này dùng số 0028. Từ thư mục backend/:
--   npx wrangler d1 migrations apply vltk-web-staging --remote -c wrangler.staging.toml
ALTER TABLE portal_posts ADD COLUMN category TEXT NOT NULL DEFAULT '';
ALTER TABLE portal_posts ADD COLUMN tags TEXT NOT NULL DEFAULT '';
ALTER TABLE portal_posts ADD COLUMN pinned INTEGER NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS portal_posts_pinned ON portal_posts(type, status, pinned, published_at);
CREATE INDEX IF NOT EXISTS portal_posts_event ON portal_posts(type, starts_at, ends_at);
