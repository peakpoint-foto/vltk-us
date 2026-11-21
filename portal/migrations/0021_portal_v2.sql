-- Portal v2 (CMS mở rộng): danh mục cẩm nang, thẻ, ghim bài; chỉ mục cho lịch sự kiện.
-- Cần 0020_portal_event_window.sql (starts_at/ends_at) — production và staging đã có sẵn hai cột đó.
-- Chạy MỘT lần trên production, từ thư mục backend/ (giống 0005, không dùng `d1 migrations apply`):
--   npx wrangler d1 execute vltk-web --remote --file=../portal/migrations/0021_portal_v2.sql
-- Code portal tự nhận biết DB chưa có các cột này (PRAGMA table_info) và tắt tính năng tương ứng,
-- nên deploy code trước hay chạy migration trước đều an toàn. Chỉ thêm cột có giá trị mặc định.
ALTER TABLE portal_posts ADD COLUMN category TEXT NOT NULL DEFAULT '';
ALTER TABLE portal_posts ADD COLUMN tags TEXT NOT NULL DEFAULT '';
ALTER TABLE portal_posts ADD COLUMN pinned INTEGER NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS portal_posts_pinned ON portal_posts(type, status, pinned, published_at);
CREATE INDEX IF NOT EXISTS portal_posts_event ON portal_posts(type, starts_at, ends_at);
