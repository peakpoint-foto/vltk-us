# Bàn giao phase lưu vị trí và triển khai staging

Cập nhật quyền triển khai 14/11/2026. Người dùng giao staging cho luồng kia. Bằng chứng version xen kẽ, lỗi qc-storage-version và cleanup nằm ở BAN-GIAO-XUNG-DOT-STAGING.md. Các version thành công bên dưới là lịch sử từng lượt kiểm. Chat audit tiếp tục local và soak phiên 54341.

Nhánh `audit/sn-mcv-combat-budget`. Commit `bfd663a` giữ tọa độ và bãi đã lưu khi người chơi gọi PUT nhân vật. Ca hồi quy trước sửa nằm ở `79961ed`. `viTri.c` vẫn lưu được khi client gửi cùng bãi đã lưu. PUT quản trị giữ đường sửa riêng hiện có. Khi thoát giữa hai nhịp, lần vào sau bắt đầu từ vị trí ở nhịp cuối đã được chấp nhận. Luồng thoát hiện gửi `s:null`.

## Kiểm lại phase

Chạy trong `backend/test` với Node 25 và `node --import ./register.mjs <tên>.mjs`. Trên bản xuất từ index Git, `put-position` đạt 5 nhóm, `zone-authority` đạt 8 và `qc-removal` đạt 5. Hai reviewer đã kiểm. Bản Git loại các sửa song song chưa commit ở `backend/src/api/nhip.js`, `backend/src/npc-luck.js` và `src/game/main.js`.

## Trạng thái Cloudflare

Staging `vltk-web-staging` đã triển khai thành công qua `backend/wrangler.staging.toml`, version `97e5d722-c380-43e2-a141-d76f46e497b4`. URL là https://vltk-web-staging.khoa-vnd92.workers.dev. Version trước là `7ceed6cc-5fbf-43b3-b7b1-6b08ff8e581f`.

Đã xuất D1 vào `C:/Users/Admin/AppData/Local/Temp/vltk-staging-before-bfd663a.sql` và khôi phục thử SQLite thành công, đếm một nhân vật. Backup chứa dữ liệu tài khoản và được giữ ngoài Git. Đã áp năm migration staging 0007–0011, rồi thực thi các file portal 0009_tong_kim, 0010_room_reward_positions, 0011_room_reward_checkpoints, 0012_room_reward_retention, 0013_room_reward_retention_job. Mỗi lệnh exit 0. Các file portal thực thi trực tiếp chưa được ghi vào lịch sử migration staging. Khi chạy lại phải đối chiếu theo nội dung vì số thứ tự trùng nhau.

Dry-run ban đầu exit 0, đếm 40.688 tệp ở workspace. Gói deploy thực tế dựng tại `C:/Users/Admin/AppData/Local/Temp/vltk-budget-stage-0000290a47c5473d9f790222b251937d` bằng checkout-index, bổ sung assets đầy đủ cùng index.html/game.html và cấu hình staging. Wrangler đếm 24.358 tệp, upload 9 asset thay đổi và dùng lại 23.082 asset. Worker 2985,79 KiB, gzip 450,61 KiB, startup 9 ms. Deploy exit 0. Ba file sửa song song được loại khỏi gói bằng checkout-index.

HTTP sau deploy đạt sáu probe. `/` và `/play` trả 200, `/api/toi` trả 401, `/api/ws?zone=319` thiếu Upgrade trả 426, JS quái chung và full map index trả 200 và khớp byte với gói. Cả sáu có CSP. Kiểm combat có đăng nhập, restart DO và EXP trên edge vẫn cần chạy tiếp. Cấu hình staging không khai cron retention và công tắc retention chưa bật.

## Tiếp tục staging

1. Dựng gói phát hành từ commit, bổ sung bộ Assets đầy đủ theo danh mục được duyệt. So lại danh mục Assets, tệp vượt giới hạn, dữ liệu nội bộ và hash. Xác nhận gói Workers của staging hỗ trợ số tệp thực tế.
2. Xuất bản sao staging D1 ra ngoài repo và thử khôi phục. Đối chiếu schema remote với code và thử thứ tự migration trên bản sao. Giữ dữ liệu receipt cũ, kiểm các bảng và chỉ mục mới trước khi chuyển lưu lượng.
3. Chạy `wrangler deploy --dry-run --config backend/wrangler.staging.toml` từ gói đã kiểm, rồi dùng cùng cấu hình để deploy staging. Ghi version ID và kiểm HTTP, Assets, D1, WebSocket, đăng xuất/nối lại, lưu vị trí, sinh quái, hạ quái và nhận EXP một lần. Giữ lịch retention tắt cho đến khi kiểm tải và chuyển đổi dữ liệu xong.
4. Nếu phải lùi, kiểm khả năng đọc dữ liệu Durable Object trước khi đổi Worker. Receipt control phiên bản 2 có thể khiến bản cũ từ chối đọc. Bảo toàn dữ liệu và dùng bản sửa tiến khi phiên bản lùi không tương thích. Version staging cũ là mốc đối chiếu, chưa được xác nhận là bản rollback an toàn.

Goal vẫn mở ở quyền vị trí qua nhịp, cổng bản đồ, mô phỏng quái, tầm đánh, kỹ năng, tải dài, retention và kiểm phát hành online. Thứ tự triển khai ở `docs/DEPLOY-KIEM-PHAT-HANH.md`.

## Kiểm combat có đăng nhập sau deploy

`backend/test/qc-staging-online.mjs` đã chạy hai lượt exit 0 trên version staging nêu trên. Mỗi lượt tạo tài khoản mới với mật khẩu ngẫu nhiên chỉ giữ trong bộ nhớ, tạo nhân vật qua HTTP rồi cấp vị trí bãi 319/cấp 75/STR thử riêng qua SQL ràng buộc chính tài khoản và slot 0. Đây là fixture chỉ số để hạ quái nhanh. Các tài khoản thử còn lại là `qac8ed2343e821` và `qaf3f134b30fae`, đã đăng xuất và xóa nhân vật qua API. Receipt đã claim được giữ trong ledger.

WebSocket có cookie và Origin hợp lệ vào được bãi. Spawn client khai cấp 1/HP 1 được server chuyển sang cấp 75 và HP thực tế. Gói đánh chứa cùng ID hai lần hạ quái, hai nhịp claim liên tiếp giữ EXP bằng 7.027. PUT tự đổi sang bãi 11 vẫn giữ bãi 319. D1 đọc độc lập sau lượt đầu xác nhận một receipt claimed=1, exp=7027, sequence=1, số nhân vật tài khoản thử bằng 0. Ca này kiểm claim lặp, còn phép so EXP gói trùng ID với baseline một entry được kiểm trong unit local.

Harness cuối thêm thời hạn HTTP 20 giây, handshake 15 giây, chờ snapshot 15 giây và SQL 60 giây. Cleanup thử claim trước khi xóa, luôn thử đăng xuất riêng và gộp lỗi để giữ cả lỗi test lẫn lỗi dọn. Sau bổ sung đã chạy lại lượt thứ hai exit 0. Kiểm restart DO, tải dài và combat nhiều người trên edge tiếp tục mở.

## Hai người góp công trên edge

`backend/test/qc-staging-contributors.mjs` chạy exit 0 trên staging. Hai tài khoản mới có fixture chỉ số riêng, một người góp sát thương nhỏ rồi ngắt WebSocket. Test đợi lease của người này về 0 trong D1, người còn lại hạ quái và gửi yêu cầu tiếp theo trên cùng socket để chờ publish hoàn tất. Trước nhịp claim đầu tiên, D1 đã có hai receipt với claimed=0, EXP lần lượt 2.343 và 7.026. Mỗi tài khoản gửi hai nhịp nhận thưởng và đọc lại nhân vật, EXP đúng receipt và giữ nguyên sau nhịp thứ hai.

Mob ID 3. Tài khoản `qa2376446eff06` và `qa828c366bffeb` đã xóa nhân vật qua API và đăng xuất. Tài khoản cùng receipt đã claim được giữ lại để đối chiếu. Mật khẩu ngẫu nhiên chỉ tồn tại trong bộ nhớ tiến trình. Test này kiểm hai người và một lượt hạ quái. Restart DO, CCU, tải dài, chi phí và các quyền combat còn mở.

D1 đọc độc lập sau cleanup xác nhận cả hai receipt claimed=1, sequence lần lượt 4 và 3, số nhân vật còn lại mỗi tài khoản bằng 0. Review đã bổ sung predicate đợi mục tiêu biến mất trước publication barrier để tránh nhận broadcast cũ. Lượt chạy lại sau sửa bị chặn ở đăng ký tài khoản thứ hai bởi HTTP 429. Nhân vật của tài khoản đầu `qaf3eb1e29ff57` đã được xóa và đăng xuất qua cleanup. Bản predicate cuối được kiểm cú pháp, cần chạy lại đầy đủ sau khi cửa sổ rate limit kết thúc. Giữ nguyên giới hạn đăng ký khi tiếp tục.

## Đồng bộ lịch sử migration staging

Đã thêm staging migrations 0012_tong_kim tới 0016_room_reward_retention_job, tương ứng portal 0009 tới 0013. Hai reviewer xác nhận năm cặp file giống từng byte và chỉ có CREATE TABLE/INDEX IF NOT EXISTS. Kiểm local khôi phục backup rồi chạy staging 0007–0016 hai lần vẫn giữ một nhân vật và tạo đủ các bảng/chỉ mục receipt.

Đã chạy `wrangler d1 migrations apply DB --remote --config backend/wrangler.staging.toml` exit 0. Lệnh list tiếp theo trả `No migrations to apply`. Đọc ledger remote sau đó có bốn receipt, cả bốn claimed, tổng EXP 23.423, tương ứng các lượt smoke đã ghi phía trên. Năm file portal từng áp tay nay có lịch sử tương ứng trong staging 0012–0016.

authRateLimit đăng ký có cửa sổ cố định 3.600 giây với trần 5 lần/IP. Khi kiểm lại ở epoch 1794626189, bucket hiện tại có count 6. Thời điểm hết bucket tính bằng `(floor(now/3600)+1)*3600`, còn expires_at phục vụ dọn hàng. Tiếp tục lượt predicate cuối ở cửa sổ mới, không xóa bucket để tạo bằng chứng vượt giới hạn.

## Đối chiếu schema remote

Đã đọc sqlite_master trên D1 cho chín bảng `room_rewards`, `room_reward_quarantine`, `room_reward_positions`, `room_reward_checkpoints`, `room_reward_retention_job`, `tong_kim`, `tk_tran`, `tk_nguoi`, `tk_thuong` cùng các chỉ mục. Capture chỉ chứa DDL, được lưu tại staging-combat-schema-capture.json. Kết quả và hash capture/baseline ở staging-combat-schema-verification.json.

Dựng SQLite từ DDL remote và từ backend/schema.sql rồi đối chiếu PRAGMA table_info, foreign_key_list, index_list, index_xinfo cùng SQL định nghĩa chỉ mục. Chín bảng đều đạt. index_list được sắp theo tên và bỏ trường seq liệt kê vì thứ tự tạo chỉ mục giữa môi trường có thể khác nhau. Điều kiện partial index được so qua SQL đã chuẩn hóa khoảng trắng và IF NOT EXISTS. Kiểm này xác nhận cột, khóa ngoại và chỉ mục, các CHECK của bảng vẫn cần đối chiếu riêng nếu schema legacy thay đổi.

## Version di chuyển mới nhất

Đã deploy staging version `e46b8d75-9b29-4eee-afae-ae0b630e368c`, gồm commit `66a23bf` ngân sách dung sai và `8143779` mốc đầu từ viTri lưu. Deploy exit 0, startup 10 ms, Worker 2986,70 KiB, gzip 450,89 KiB. Assets dùng lại toàn bộ. SHA256 nhip.js trong gói khớp HEAD là `28de988af835120fa096c2387718fc560f309a5bcb4db28c43543169e9498e4d`. Ba file sửa song song vẫn được giữ riêng ngoài gói.

Sau deploy, `/` và `/play` trả 200, `/api/toi` trả 401, WS thiếu Upgrade trả 426. Kiểm ngân sách/mốc đầu có bảy nhóm put-position và bộ movement-budget trên export local, hai reviewer đã thông qua. Cần kiểm ngân sách có đăng nhập trên edge sau khi cửa sổ đăng ký mở lại. Tiến trình phiên 75287 đang chờ epoch 1794628803, tức 11:00:03 ngày 14/11/2026 giờ Asia/Bangkok, rồi chạy lại qc-staging-contributors. Khi tiếp tục cần poll chính phiên này để lấy kết quả và xác nhận cleanup.

## Các tiến trình kiểm đang chạy

Phiên 75287 vẫn được poll xác nhận đang sống. Harness qc-staging-contributors đã bổ sung kiểm di chuyển trước khi mở WS cho mỗi nhân vật thử. Nhịp đầu x=100.000 phải giữ x=100, mười nhịp kế tiếp được đối chiếu quãng đường với `400 + 1200 * elapsedServerSeconds`, credit trong 0–400. Sau assertion mới phục hồi fixture của chính nhân vật để chạy combat. Hai reviewer đã thông qua phép kiểm tĩnh, lượt edge đầy đủ đang chờ cửa sổ đăng ký.

Phiên 54341 đã bắt đầu soak local ba giờ bằng `LEASE_SOAK_MS=10800000`, từ export Git. Report nằm tại `C:/Users/Admin/AppData/Local/Temp/vltk-budget-stage-0000290a47c5473d9f790222b251937d/docs/AUDIT-ONLINE-20261113-2237/lease-soak-10800000.json`. SHA256 bundle là `67a6bb76c8297b241527ef159e8e5ca7bf3b6814f37a3b6bab1fb5e31ec9ff78`. Mẫu đầu có ba lease và một nhịp, status running. Test giữ một tài khoản, ba phòng, một socket hoạt động và hai socket im lặng. Kết thúc cần kiểm nối lại, thu hồi phiên, lease cuối về 0, exit code và dispose trước khi công bố đạt. Hai reviewer đã kiểm phần mở rộng thời lượng. Report dài có tên riêng, giữ kết quả 330 giây cũ.

## Version kiểm mã bãi mới nhất

Commit `2825d01` dùng danh sách bãi hợp lệ của WS cho nhịp, sau RED `07ff32e`. Chín nhóm zone-authority, tám nhóm put-position, movement-budget và sáu ca quaicung đạt trên export. Hai reviewer đã thông qua.

Deploy lần đầu từ C bị lỗi hết dung lượng khi ghi sourcemap. Đã dựng gói theo commit tại `E:/ALL JX/NEWEST/.audit-release/combat-2825d01`, sao chép Assets và kiểm nhip.js khớp HEAD, đặt TEMP/TMP build trên E. Lần deploy lại exit 0, version `47c53b02-bf2d-4926-aad4-dfab97f05b28`, startup 10 ms, gzip 450,90 KiB. Bốn probe HTTP chuẩn sau deploy đạt. Các bản tạm C được giữ lại, gồm thư mục đang ghi report soak.

Harness edge chờ phiên 75287 thêm probe có đăng nhập gửi bãi 99999 và yêu cầu HTTP 400, trước vòng kiểm ngân sách. Probe này sẽ chạy trong cửa sổ đăng ký mới cùng ca công hiến hai người. Soak đang chạy vẫn dùng bundle ban đầu có hash ghi ở trên, trước sửa danh sách bãi, cần giữ đúng phạm vi khi đọc kết quả.

## Tải hiện diện local chưa đạt

KIEM-CHUNG-TAI-HIEN-DIEN.md ghi hai lượt tải local. Bản kiểm cuối có timeout và assertion 60 vòng nhưng chỉ đạt 31 vòng ở mức 30 người trong 61,89 giây, p95 HTTP nhịp 2.997,88 ms. Exit 1 sau dispose. Mức 60/100 chưa chạy ở bản cuối. Giữ gate tải mở và profile D1/DO trước khi chọn thay đổi sản phẩm. Report raw của cả hai lượt đã lưu, hai tiến trình dài 54341 và 75287 vẫn tiếp tục độc lập.

Profile D1 đã chỉ ra đường ghi nhân vật chờ API trung bình khoảng 761 ms dưới tải. Thử nghiệm đổi batch hai câu thành một UPDATE RETURNING không chứng minh cải thiện, đã bỏ trước deploy. Các kiểm CAS/thưởng/WS của thử nghiệm đạt nhưng hai profile tải vẫn thất bại. Patch, raw report và phạm vi đo được lưu ở KIEM-CHUNG-TAI-HIEN-DIEN.md. Chưa có tối ưu tải mới trên staging.
