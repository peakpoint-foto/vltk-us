-- Lịch sự kiện cho bài viết (giờ UTC 'YYYY-MM-DD HH:MM:SS', rỗng = không đặt).
-- Hai cột này ĐÃ được thêm thủ công trên D1 production (vltk-web) và staging (vltk-web-staging)
-- trước portal v2 — KHÔNG chạy lại trên hai DB đó (ALTER sẽ báo trùng cột).
-- Chỉ chạy cho DB mới tạo từ đầu, từ thư mục backend/:
--   npx wrangler d1 execute <tên-db> --remote --file=../portal/migrations/0020_portal_event_window.sql
ALTER TABLE portal_posts ADD COLUMN starts_at TEXT NOT NULL DEFAULT '';
ALTER TABLE portal_posts ADD COLUMN ends_at TEXT NOT NULL DEFAULT '';
