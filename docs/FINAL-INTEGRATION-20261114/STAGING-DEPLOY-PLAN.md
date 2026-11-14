# Staging QA — quyết định triển khai và quay lui

Phạm vi: game thật có đăng nhập, chỉ hai tài khoản QA được chỉ định. Không mở công khai, không production; E09/F26/privateV2/VA authority, realm integration, A/C và toàn tân thủ còn OPEN.

## Candidate và dependency

- Nền444bf10, HUD1af6404/aa19c46, activity-exit8eb5d70/f30c6bd.
- E63: source98ec0a3/44d4fb7 -> candidate00aef3f/ae8c772. Đã tái hiện4pass2fail rồi6pass0fail.
- E64: sourcea2853fc/b94b329 -> candidate28e74fb/f498680. Đã tái hiện3pass11fail; giữ serverTransfer của candidate khi giải quyết xung đột import, bổ sung invariant đi/về:15pass0fail.
- D1 local thật trên candidate: PhúcDuyên5ca và tẩy tủy13ca đạt. Không chép schema nguồn kinh tế; giữ reader/schema/receipt tích hợp.
- Không nhập HEAD wiki RED,79commit realm hoặc68commit private để đạt mốc staging. Các bàn giao đó vẫn giữ nguyên cho phase tiếp.

## Cách ly có thực thi

`STAGING_SAFE_MODE="1"`, `STAGING_ALLOWED_ACCOUNTS="qa219220_n14,finalqa_20261114"`. `STAGING_COMBAT_QA_ACCOUNT="qa219220_n14"` giữ nguyên singleton vì ViêmĐế dùng nó cho QA control.

HTTP protected gameplay kiểm sau cookie -> DB user và trước dispatch/CAS. Cả /ws và /api/ws kiểm trước lease/DO fetch. nhip có defense riêng. ws-session kiểm lại account DB trên mỗi message/renew, nên đổi/đóng allowlist cũng chặn socket đang mở. Không tin X-Uid/X-Tk từ client, admin ngoài danh sách vẫn bị chặn. Public login/registration/portal/media giữ policy hiện có; chúng không là proxy mutation gameplay.

Local full Worker/auth/D1/WS: outsider403 qua6endpoint, không đổi id/data/ver; anonymousWS401; header giả vẫn403; QA login/create/pulse/WS/Sơnhậpds200/101; ongoing session true khi có trong list và false khi đóng list. Test E09 không actor/hit bị403 trước tài sản (không phải sửa công thức E09 cho tài khoản QA). Security/JS review đã duyệt phạm vi cách ly.

## Staging, schema, media

- Worker vltk-web-staging; D1cd2055f2-e56a-44ef-b6d4-a8a48ff16a36; R2vltk-media-staging; DOPhong.
- Version trước trong metadata:5506e256-e7d7-489b-96cd-9b71f6d7a88d. Chưa coi nó là rollback tương thích.
- Backup riêng ngoàiGit: private/staging-before.sql,83087byte,SHA2569b80ffefcd803378b6c3722ac2cf315943c771be653473cffe96d2e529e7785d. Restore SQLite56tables,quickcheckok,FK0. Đây là D1 snapshot, không là backup DO/R2 hoặc atomic cross-service.
- Migration0017 hashb751254784c29ab6a7cae313eab2b8aa3434cfba5345057019d44d654da9f64a: đã diễn tập hai lần trên fullbackup, nội dung56bảng cũ không đổi; đã áp remote thành công. viem_de.ngay legacy vẫn nullable, snapshot0NULL; writer hiện ghi ngày khôngNULL. Không rebuild hoặc xóa lịch sử chỉ để làmDDL giống nhau.
- Hai tài khoản đã xác minh sở hữu: QA cũ tồn tại; finalQA mới đăng ký+đăng nhập thành công, mật khẩu ngẫu nhiên chỉ private file. Trước thao tác có0outsider active ws_so; cần kiểm lại ngay trước upload.
- Payloadstatic E:/ALL JX/NEWEST/.audit-release/coordinator-staging-payload-20261114-20461b7.22993assets/2340790840byte, hash manifestf1a3554fd9e4c04ca23859d4099b4d5e2a3f17b133865751c779b6b58237fbf5. Filecandidate ưu tiên, bỏ .bak*, khôngsymlink, input/destSHAđều khớp. Worker build từ worktree candidate cuối, không từ backendcopy của staticpayload. Delta frontend20461b7->candidate hiện tại bằng0; chỉ backend/config/tests đổi.

## Lệnh và kiểm sau upload

Chạy Wrangler4.162.0 từ worktree candidate, cấu hình backend/wrangler.staging.toml, `--assets` trỏ payloadstatic. Dryrun rồi deploy cùng source/config/media. Không dùng cấu hình production. Ghi commit/bundle/version/deployment/bindings effective và asset số mới/tái sử dụng.

Smoke edge: root/play200; anonymousapi401; outsider cookie hợp lệ HTTP/WS403 và không đổi tài sản; QA đăng nhập -> nhân vật mới -> World/HUD/loadingready -> điNPC/nhậnSơnhập -> chuyểnmap/hồi sinh/tài sản trong phạm vi thật kiểm được. Kiểm byte các response Main/HUD/world so candidate và chụp desktop/mobile. Không nâng các smoke này thành chứng nhận balancing/load/wholequest.

## Quay lui và vận hành

Reader qc-storage của candidate có Gitobjecte97d5363ad26521c1c776627ae2853f3dd372c31, giống base444bf10;14suite predeploy và native activity restart đạt. Không nhập writer mới từ private/realm. Lịch sử staging từng có qc-storage-version khi Worker xen kẽ; không rollback mù về5506 hoặc xóa DO/receipt.

Phương án khẩn cấp được chuẩn bị: giữ CHÍNH artifact/reader hiện tại, STAGING_SAFE_MODE1 nhưng STAGING_ALLOWED_ACCOUNTS chuỗi rỗng. HTTP mới503, WS mới/đang mở bị chặn qua sessioncheck; không đổi schema, không khôi phụcDBcũ đè tài sản, không xóareceipt. Sau đó forwardfix reader-compatible và chỉ mở lại QA sau kiểm. Việc này là containment/quay lui chức năng của staging, không tuyên bố đã chứng minh rollback nguyên version cũ hoặc restoreDO.

Chưa deploy tại thời điểm ghi kế hoạch này. Báo cáo sau phải ghi kết quả thực, không suy từdryrun.
