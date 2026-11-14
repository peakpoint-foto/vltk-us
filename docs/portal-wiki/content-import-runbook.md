# Chạy nhập cẩm nang theo revision

Nguồn: `portal/docs/cam-nang-v2.json`. Chỉ nhập nháp. Proof phải được review, khớp hash bundle/đủ nguồn và Worker production. Không sửa proof thành reviewed để vượt kiểm tra khi chưa đối chiếu nội dung.

1. Export D1 vào `backups/portal-wiki/`, chuyển log export vào thư mục riêng này để URL tải tạm không lọt vào báo cáo.
2. `node tools/wiki/prepare-content-actor.mjs staging` (hoặc production). Tệp credentials/grant/lock chỉ ở backups, không Git. Nếu đăng ký lỗi, giữ tệp riêng và điều tra; không đăng ký hoặc POST lại mù.
3. Dùng cấu hình D1 chỉ định đúng môi trường từ `backups/portal-wiki/latest-migration-config.json`. Trong một khối PowerShell try/finally, apply grant SQL, chạy CLI dưới đây, rồi luôn apply lock SQL trong finally. Kiểm LASTEXITCODE sau từng lệnh; lỗi cleanup phải được giải quyết trước khi kết thúc. Không cấp users.admin.

```powershell
node tools/wiki/import-guides.mjs --origin https://vltk-web-portal-staging.khoa-vnd92.workers.dev --credentials backups/portal-wiki/content-actor-staging.json
node tools/wiki/import-guides.mjs --origin https://vltk-web-portal-staging.khoa-vnd92.workers.dev --credentials backups/portal-wiki/content-actor-staging.json --apply
```

Lệnh đầu chỉ lập kế hoạch; lệnh sau mới ghi. Production dùng origin/file production tương ứng, có guard Worker version. Sao chép report lần đầu thành `content-import-staging-first.json` trước khi chạy lại để giữ chứng cứ tạo/cập nhật. Nhập lại cùng bundle phải skip; khác nháp có sẵn hoặc CAS409 thì dừng và duyệt trong CMS, không ghi đè bằng SQL.

4. Khi editor staging còn quyền, chạy `node tools/wiki/check-guide-previews.mjs` để kiểm16 preview. Công cụ này chỉ mở staging. Cuối cùng phải lock/revoke actor kể cả khi browser lỗi.
5. Đọc lại D1 xác nhận trạng thái nháp, tác giả cũ, admin0/editor0/locked1; kiểm origin thật sau deploy. Giữ history/audit và row actor đã khóa. Không restore toàn bộ DB game chỉ để hoàn tác bài.

Không tự xuất bản từ importer. Giai đoạn xuất bản cần review và nghiệm thu của đợt phát hành tương ứng. Mật khẩu/cookie không được thêm vào lệnh, log công khai, ảnh chụp hoặc report Git.
