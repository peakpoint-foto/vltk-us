-- Portal v2 (CMS mở rộng): danh mục cẩm nang, thẻ, ghim bài; chỉ mục cho lịch sự kiện.
-- Cần 0028_cms_revisions.sql (thêm starts_at/ends_at). Production dùng `wrangler d1 migrations apply`
-- (bảng d1_migrations), migrations_dir = ../portal/migrations.
-- TRẠNG THÁI PRODUCTION (22/11/2026): ba cột đã được thêm tay ngày 21/11 và chỉ mục portal_posts_event đã có,
-- nhưng tên file CHƯA nằm trong d1_migrations. Trước lần `migrations apply` tới, chạy từ thư mục backend/:
--   npx wrangler d1 execute vltk-web --remote --command="CREATE INDEX IF NOT EXISTS portal_posts_pinned ON portal_posts(type, status, pinned, published_at); INSERT INTO d1_migrations(name) VALUES ('0029_portal_v2.sql')"
-- Nếu không, `migrations apply` sẽ dừng ở ALTER đầu tiên (trùng cột).
-- Code portal tự nhận biết DB chưa có các cột này (PRAGMA table_info) và tắt tính năng tương ứng.
ALTER TABLE portal_posts ADD COLUMN category TEXT NOT NULL DEFAULT '';
ALTER TABLE portal_posts ADD COLUMN tags TEXT NOT NULL DEFAULT '';
ALTER TABLE portal_posts ADD COLUMN pinned INTEGER NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS portal_posts_pinned ON portal_posts(type, status, pinned, published_at);
CREATE INDEX IF NOT EXISTS portal_posts_event ON portal_posts(type, starts_at, ends_at);
