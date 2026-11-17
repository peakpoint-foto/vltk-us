-- Dọn tài khoản audit UI khỏi D1 staging (chạy SAU khi deploy đã bỏ audit_ui_161111 khỏi
-- STAGING_ALLOWED_ACCOUNTS). Đọc trước, xoá sau. characters.user_id có ON DELETE CASCADE.
--   npx wrangler d1 execute DB --remote --config backend/wrangler.staging.toml --file tools/deploy/don-tai-khoan-audit-20261117.sql

SELECT id, ten, admin FROM users WHERE ten = 'audit_ui_161111';
SELECT id, user_id FROM characters WHERE user_id = (SELECT id FROM users WHERE ten = 'audit_ui_161111');
SELECT COUNT(*) AS so_ban_be FROM ban_be WHERE user_id = (SELECT id FROM users WHERE ten = 'audit_ui_161111');

DELETE FROM characters WHERE user_id = (SELECT id FROM users WHERE ten = 'audit_ui_161111');
DELETE FROM users WHERE ten = 'audit_ui_161111';

SELECT COUNT(*) AS con_lai FROM users WHERE ten = 'audit_ui_161111';
