# Hướng dẫn chi tiết tiếp tục local và chuyển JX1 Web sang Codex Cloud

Ngày14/11/2026. Đây là hướng dẫn thực hiện tiếp; chưa tạo repo, chưa push code, chưa chuẩn bị/xuất bản environment JX1 và chưa kiểm fresh clone trên Cloud.

## 1. Chọn đúng điểm bắt đầu

Đọc RELEASE-REPORT.md trước. Có hai công việc khác nhau:

- Bảo trì bản QA đã deploy: source80d4680d9a5bfe63304f9c5ff77a35d4fc527763; tài liệu tổng hợp ở commit2fd77b68d2cea135ef32d179cd7a4cb69899acb5 của nhánh codex/staging-sn-hotfix-20261114. Source ứng dụng không đổi giữa hai commit.
- Tiếp tục tích hợp: worktree C:/Users/Admin/.codex/worktrees/jx1-final-integration/WEB VERSION, HEAD620eb97, MERGE_HEADaa240eec. Đây là WIP chưa commit; clone HEAD620eb97 đơn thuần sẽ KHÔNG có phần tích hợp đang làm.

Ưu tiên đóng WIP local trước khi đưa toàn bộ candidate sang Cloud. Nếu chuyển WIP trước, phải cung cấp cả patch/zip/manifest và ancestry nguồn qua kho riêng được chọn, ghi rõ không GREEN. Không dùng branch staging làm nơi thử áp patch3259file.

## 2. Những thứ cần chuẩn bị trên máy hiện tại

| Gói | Nơi hiện có | Điều phải bảo toàn |
|---|---|---|
| Code staging + báo cáo | Worktree hotfix dưới .audit-release | FullSHA80d4680 và source không đổi |
| WIP đang merge | Worktree C jx1-final-integration | HEAD620eb97/MERGE_HEADaa240eec,15unmerged index, không reset |
| Gói phục hồi WIP | GROUP3-WIP.patch / GROUP3-WIP-FILES.zip / GROUP3-WIP-MANIFEST.json | Kiểm SHA256 trong báo cáo trước khi dùng |
| Kết quả test | group3-final-checks/results.json và từng .log | 136có mặt,127đạt,9đỏ,3missing; không chỉ chép các log xanh |
| Media baseline staging | coordinator-staging-payload-20261114-20461b7 | 22993asset/2.34GB, hash manifest đã ghi |
| Media nhóm3 mới | Nguồn server1-map-npc-drop và bản local bổ sung | Ba map80/100/162 chưa có trong payload staging cũ; phải tạo manifest mới |
| Reference PC | server clone/server1, Client_VLTK | Chỉ các test nguồn cần; không mặc định có trên Cloud |
| Credentials/SQL | Thư mục private ngoài Git | Không bỏ vào repo hoặc prompt |

Web repo hiện không có remote cấu hình. Cần chọn tài khoản/tổ chức và private GitHub/GitLab repository thực sự muốn dùng trước khi xuất bản code. Không tự tạo URL giả hoặc push vào một remote suy đoán. Với bản tích hợp, source nào chưa được đưa lên repo có quyền truy cập thì Cloud chưa thể fetch chỉ bằng fullSHA.

Trước khi push, kiểm các file cần thiết thực sự được track. .gitignore hiện bỏ qua nhiều docs/tools/test/media; việc thấy file trên Windows không chứng minh file sẽ xuất hiện trong clone. Chỉ force-add đúng file tài liệu/test/công cụ cần dùng, không add cả private hoặc baseline2GB vào Git một cách vô điều kiện.

## 3. Tạo môi trường Cloud sau khi repo đã sẵn sàng

Trong web/desktop, chọn **Work in → Cloud → Select environment → Create environment**, chọn repo đã kết nối, rồi **Get started**. Để Codex chuẩn bị và kiểm setup; xem báo cáo, giải quyết phần thiếu rồi **Publish**. Khi đổi setup, dùng **Edit → Republish** và kiểm ở task mới. Mỗi task có workspace riêng; file local không tự chuyển sang Cloud. Các bước giao diện theo [tài liệu chính thức Cloud environments](https://learn.chatgpt.com/docs/environments/cloud-environments), đã mở kiểm ngày14/11/2026.

Đặt tên dễ nhận biết, chẳng hạn JX1 Web QA. Đây chỉ là tên đề xuất, chưa phải environment đã tạo. Ban đầu chỉ cần quyền đọc repo, tải dependencies/media đã được chọn và chạy kiểm local. Chưa cần cấp Cloudflare production credentials để sửa code/test.

## 4. Yêu cầu setup phù hợp chính repo này

Gửi yêu cầu setup sau, điều chỉnh tên repo/ref thực tế đã chọn:

> Chuẩn bị JX1 Web từ đúng fullSHA trong RELEASE-REPORT.md. Trước khi sửa, báo git HEAD, trạng thái working tree và repo root; phân biệt source staging80d4680 với WIP620eb97+aa240eec. Dùng Node25.9.0 và Wrangler4.162.0 để tái hiện baseline đã ghi; kiểm khả năng cài trên environment này, ghi phiên bản thực và tạo dependency manifest/lockfile tối thiểu sau review. Cần Python3 và Playwright để chạy browser fixture, cùng esbuild/Miniflare cho Worker+D1+DO local. Repo hiện chưa có package/lockfile đủ để giả định npm ci hoạt động. Chỉ cài những dependency của các check được chọn. Khôi phục media và reference từ nguồn được cấp, hash-check; không dùng dữ liệu lưu/người dùng thật làm fixture. Giữ PRIVATE_FARM_V2 off và chỉ QC319; không deploy trong bước setup. Đánh dấu từng kiểm source/native/media thiếu là NOT RUN, không phải PASS.

Các đường dẫn Windows tuyệt đối trong driver hiện tại phải được chuyển thành tham số hoặc đường dẫn repo tương đối trên một nhánh riêng. Đặc biệt: AUDIT_TOOL_MODULES, JX_STATIC_PAYLOAD, output screenshot và source PC parent directory. Không copy junction Windows như một giải pháp portable. Giữ manifest/hash dữ liệu nguồn để biết mình đang kiểm code và media nào.

Chọn nguồn tải media riêng có quyền truy cập, cung cấp manifest và checksum. Đối chiếu candidate source ưu tiên hơn baseline: tuyệt đối không giải nén payload cũ đè main.js/backend/config mới. Chỉ bổ sung file còn thiếu hoặc tạo overlay sạch từ manifest. Hạn chế tải toàn PC/Client khi task chỉ sửa HUD/API.

## 5. Kiểm fresh clone trước khi gọi môi trường sẵn sàng

Từ đúng repo root trên Cloud, ghi lại kết quả thực của các lệnh sau; chúng là lệnh dự kiến cần chạy, không phải kết quả đã đạt trên Cloud:

```text
git rev-parse HEAD
git status --short
node --version
python --version
node --import ./backend/test/register.mjs backend/test/sonhap-hud.mjs
node --import ./backend/test/register.mjs backend/test/sn-status-contract.mjs
node --import ./backend/test/register.mjs backend/test/travel-queue.mjs
node --import ./backend/test/register.mjs backend/test/revive-api.mjs
```

Chỉ chạy các test thực sự có trong ref đã checkout. Test private-mana-ui/actor-snapshot mới thuộc WIP, không tự có trong staging80d4680. Nếu một file thiếu, dừng suy luận về kết quả của nó và đối chiếu manifest đóng gói.

Sau các check nhanh, chạy local runtime Worker/auth/D1/DO bằng đúng dependencies vừa cài. Các bài activity-travel-runtime và staging-access-runtime dùng Miniflare thật, cần AUDIT_TOOL_MODULES đúng ở environment. Kiểm driver không trỏ workers.dev trước khi chạy fixture local. Tiếp theo khởi động game local, đợi loading biến mất, chụp desktop và mobile, kiểm nguồn browser thực sự tải khớp source đang checkout.

Publish môi trường sau khi đã ghi rõ: sourceSHA, tool versions, dependency lock, media manifest, test pass/fail/missing, local service start/stop và nơi lưu ảnh. Đây là tiêu chí của dự án; báo cáo setup xanh của một lệnh cài đặt chưa đủ chứng minh game chạy đầy đủ.

## 6. Task đầu tiên để tiếp tục code

Dùng một task có phạm vi nhỏ, không yêu cầu Cloud nhập tất cả nguồn cùng lúc:

> Tiếp tục JX1 Web từ gói bàn giao ngày14/11/2026. Staging hiện là80d4680/versionbac65ffc, không được ghi đè bằng WIP. Nhóm3 đang merge620eb97+aa240eec,136script127pass9fail3missing; xem RELEASE-REPORT.md và manifest trước khi sửa. Giữ QA allowlist, PRIVATE_FARM_V2off, QC_ENABLED_ZONES=[319], signed travel/revive/CID/epoch và receipt readers. Đầu tiên chẩn đoán thuốc chuanhoa, tách test dữ liệu native khỏi giả định mở QC mọi map, sửa fixture so-nhap-thanh với cả hai server movement views, đồng bộ HUD với backend420/430. Không nới gate để làm test xanh. Viết test thất bại cho lỗi thực, sửa tối thiểu, review, chạy lại các bộ liên quan và chụp game đúng candidate. Chưa deploy; cuối task giao fullSHA hoặc WIP manifest, kết quả thật và phần còn mở.

Task tiếp theo sau GREEN: tạo payload media bất biến cho map80/100/162 và kiểm browser fullgame trên candidate. Sau đó mới nhập realm/economy/TK GREEN theo dependency manifest và tiếp tục A/C. Không mở tải200 người chơi trước khi vòng chơi/chết/hồi sinh/drop/pickup/replay đủ bằng chứng.

## 7. Khi nào mới cấp quyền staging

Chỉ sau khi candidate/source/media đã ghim và review, đưa quyền staging cần thiết vào environment settings theo phương thức của kết nối dịch vụ, không vào source hoặc prompt. Giữ một người/task làm deploy owner; Cloud và máy local không đồng thời deploy chung Worker.

Luôn ghi rõ `backend/wrangler.staging.toml`. `backend/wrangler.toml` mặc định dùng production resources, không được dùng như lệnh triển khai suy đoán. Chạy dry-run trước. Khi có triển khai được cho phép: ghi source fullSHA, Worker hash, version/deployment/time, effective bindings, static manifest; kiểm anonymous/outsider bị chặn, QA vào game và ảnh desktop/mobile thực tế.

Không dùng phiên bản cũ bất kỳ làm rollback khi chưa biết reader tương thích receipt/actor state. Phương án containment hiện chuẩn bị ở rollback-closed.toml, trỏ đúng hotfix immutable và payload đã ghim; chưa kích hoạt. Nhánh queued-actor allowlist mới chỉ nằm trong WIP, nên phải kiểm phiên đang mở khi thật sự đổi cấu hình QA.

## 8. Điều kiện bàn giao một task Cloud

- Commit/branch và repo nguồn có thể fetch lại, hoặc WIP patch/manifest có hash nếu chưa GREEN.
- Danh sách file đã đổi và lý do; giữ mọi WIP ngoài phạm vi.
- Lệnh kiểm thực sự đã chạy, pass/fail/missing riêng, tool/dependency/media/source phiên bản rõ ràng.
- Ảnh đúng candidate và môi trường, không dùng ảnh local cũ làm proof edge.
- Không nâng E09/F26 hoặc năm nguồn/A/B/C/tải thành hoàn tất chỉ vì một task con xanh.
- Cập nhật RELEASE-REPORT/CLOUD-HANDOFF cho task sau; không dựa vào việc task Cloud đã đọc các chat local.

Các bước tạo repo, kết nối account, tạo/publish environment, tải media lên kho và triển khai Cloud **chưa được thực hiện trong đợt này**. Tài liệu này làm cho bước tiếp theo cụ thể và kiểm được, không thay thế bằng chứng fresh-clone/cloud runtime.
