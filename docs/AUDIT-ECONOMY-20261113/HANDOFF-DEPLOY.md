# Bàn giao audit online và kinh tế — 14/11/2026

## Phiên bản đang chạy

- Worker production vltk-web tại https://vltk-web.khoa-vnd92.workers.dev.
- Nhánh audit/online-economy-replay. Commit triển khai ea2c48b, gồm 7b85c2b (Sát Thủ/Kim Hoàng) và 1931e99 (world dùng chung).
- Version đang chạy fcc564c5-7e68-4d29-8b67-6456c404a871. PvE preview mặc định tắt. D1/R2 giữ các binding hiện có.
- Wrangler báo 0007_nhat_ky.sql và 0009_tong_kim.sql chưa ghi vào lịch sử migration. Truy vấn sqlite_master xác nhận các bảng tương ứng đã tồn tại. Đợt này không chạy migrations apply.

## Sự cố và khôi phục

Version 2080df13-6571-4a3a-9d24-01adfe18f95c deploy thành công nhưng /play/ trả 404. Worker đọc asset /game cho /play/, trong khi worktree audit thiếu game.html. Dry-run chỉ xác nhận bundle, không phát hiện thiếu entry. Wrangler rollback về 064bfa17-0ffe-488f-8c7e-3d9a3d2b3f6e bị Cloudflare từ chối với mã 10210 vì migration Durable Object đã chuyển từ v1 sang v2-pve-world. Commit ea2c48b đưa game.html từ WEB VERSION vào worktree. Deploy lại với migration hiện tại đã khôi phục /play/ trả 200 và HTML có src/game/main.js.

Nếu cần khôi phục sau này, kiểm tra tương thích migration trước khi rollback. Khi phiên bản cũ không thể chạy với migration hiện tại, chuẩn bị commit sửa trên migration đang hoạt động và deploy tiến. Kiểm tra game.html có trong Git và kiểm /play/ cùng các asset bootstrap trước và sau mỗi lần deploy.

## Kiểm thử và cách chạy lại

Từ gốc worktree, chạy các lệnh sau. Các test dùng dữ liệu cô lập.

    node --import ./backend/test/register.mjs backend/test/npc-remaining-conservation.mjs
    node --import ./backend/test/register.mjs backend/test/npc-assets-runtime.mjs
    node --import ./backend/test/register.mjs backend/test/pve-shared-world.mjs
    node --import ./backend/test/register.mjs backend/test/pve-actor-admission.mjs
    node --import ./backend/test/register.mjs backend/test/pve-admission-runtime.mjs
    python backend/test/native-pve-catalog.py
    node tools/build-pve-catalog.mjs --check

E45 đạt 35 kiểm tra bảo toàn tài sản và 21 kiểm tra Worker/D1. B2 đạt 16 kiểm tra world, 19 kiểm tra API, 14 kiểm tra Worker có restart và 20 kiểm tra Python. Hồi quy tiền, kho, điểm hoạt động và nhận thưởng đạt trong các log cùng thư mục. Smoke production kiểm trang và asset công khai, cùng phản hồi từ chối khi chưa đăng nhập. Chơi toàn vòng và giao dịch bằng nhân vật production chưa được xác minh.

## Tiếp tục goal

1. E09 vẫn chặn kết luận sẵn sàng online. Quyền cấp EXP/vàng dựa trên khai báo kill cũ cần được thay bằng trạng thái combat do server xác thực. B2 mới xác minh world và HP dùng chung qua restart. Tiếp tục kiểm vị trí, kỹ năng và tài nguyên, rồi ghi tử vong và phần thưởng đúng một lần trước khi chuyển client.
2. Bổ sung nguồn HP cho 302 vị trí kind 0 còn thiếu ở 5 bãi. Catalog có 24.504 NPC đặt sẵn trên 37 bãi. Map 342 đã lấy đúng thư mục theo maplist của server1.
3. E45 bảo vệ giao dịch khi lưu lỗi hoặc xung đột trong cùng request. Tiếp tục đối soát lần gửi mới sau mất phản hồi. Sát Thủ cần tách ý định nhận mới và nộp. Kim Hoàng cần xác thực phiên bản món đã chọn khi request đến muộn.
4. Đối chiếu rate và luồng chơi đầy đủ với server1 sau khi đường combat và cấp thưởng đã ổn định. Xem E09-B2-SHARED-NATIVE-WORLD.md và PHASE-E45-NPC-REMAINING.md để lấy chi tiết và log.

## Kiểm tra Chromium và kho asset bổ sung

Sau lần sửa game.html, kiểm tra trình duyệt phát hiện nhiều asset bootstrap vẫn404. Worktree chỉ chứa source được Git theo dõi, trong khi .gitignore loại phần lớn media. Đã copy các file còn thiếu từ E:/ALL JX/NEWEST/WEB VERSION/assets vào worktree bằng robocopy /E /XC /XN /XO. Các file đã có trong worktree được giữ lại, gồm catalog audit. Kho media này là một đầu vào triển khai bổ sung cần giữ để tái tạo bản deploy.

Manifest cuối đọc24.489file. Upload1.345file mới hoặc khác,21.784file đã có trên Cloudflare. Version cuối fcc564c5-7e68-4d29-8b67-6456c404a871 dùng code ea2c48b và asset manifest đầy đủ. Tài liệu được commit sau deploy nên SHA HEAD tài liệu khác SHA code đang chạy.

Chromium thật đã mở /play/, hiển thị tên tài khoản, mật khẩu và nút Đăng nhập. Không có pageerror hoặc lỗi tải JSON bootstrap. /api/toi trả401 phù hợp trạng thái chưa đăng nhập. Còn404 ở /play/assets/ui/hud/cursor/0.png. Nguồn hud.js cursorCss dựng URL với location.href làm sai đường dẫn khi chạy dưới /play/. Cần sửa cả cursorCss và các URL button tương tự bằng base URL của tài liệu rồi kiểm lại dưới /play/. Trình duyệt chưa kiểm vòng chơi sau đăng nhập.

Kiểm tra HTTP riêng đã duyệt62module/CSS bắt đầu từ entry và tất cả trả thành công. Reviewer đối chiếu game.html với bản gốc,57moduleJS và7asset entry, không phát hiện lỗi bootstrap trong phần đã kiểm. Trước deploy tiếp theo, phải bổ sung kho asset vào worktree rồi kiểm Chromium tải tới màn đăng nhập. Chỉ chạy dry-run hoặc kiểm HTTP200 của HTML chưa đủ xác nhận khả năng tải game.
