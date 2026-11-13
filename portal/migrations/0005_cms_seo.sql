-- CMS: trường SEO riêng cho từng bài (đợt 2). Chạy MỘT lần:
--   npx wrangler d1 execute vltk-web --remote --file=portal/migrations/0005_cms_seo.sql
-- (Không dùng `d1 migrations apply` vì 0002–0004 đã được áp thủ công trước đó.)
ALTER TABLE portal_posts ADD COLUMN seo_title TEXT NOT NULL DEFAULT '';
ALTER TABLE portal_posts ADD COLUMN seo_description TEXT NOT NULL DEFAULT '';
ALTER TABLE portal_posts ADD COLUMN og_image TEXT NOT NULL DEFAULT '';
