# Hướng dẫn tiếp tục code JX1 trên Codex Cloud

Ngày đối chiếu:14/11/2026. Tài liệu này hướng dẫn chuẩn bị và làm việc tiếp; chưa phải biên bản xác nhận game đã chạy thử trong cloud. Đọc RELEASE-MANIFEST.json và báo cáo deploy của đợt bàn giao để lấy commit mới nhất, không dùng một SHA cũ trong lịch sử chat.

## 1. Hiểu đúng hai môi trường

Codex Cloud là nơi agent đọc/sửa mã, chạy lệnh và kiểm tra. Cloudflare Worker/D1/Durable Object/R2 là hạ tầng đang chạy game. Chuyển việc code sang Codex Cloud không tự chuyển máy chủ game, dữ liệu nhân vật hoặc năm chat local sang đó.

Theo tài liệu OpenAI, task cloud có workspace riêng, có thể lấy repository được tài khoản GitHub/GitLab kết nối cho phép truy cập và tiếp tục làm việc khi máy cá nhân ngủ. Cần commit để bảo toàn mã; trạng thái lưu của môi trường không thay thế Git. [Codex Cloud](https://learn.chatgpt.com/docs/cloud).

Đã kiểm tra tài khoản qua công cụ ngày14/11: chỉ thấy Default environment ở trạng thái ready, danh sách repository rỗng; hai dòng kết quả cùng một cấu hình mặc định, không phải hai máy JX1. Chưa tạo môi trường JX1, chưa tạo/push kho remote.

## 2. Chuẩn bị đúng bản mã để đưa lên

Chọn commit trong manifest phát hành cuối đợt. Phân biệt commit nguồn đã deploy, commit chỉ chứa tài liệu và nhánh đang phát triển. Bản hotfix Săn Nhím và nhánh tích hợp nhóm3 từng ở hai worktree khác nhau; không tự dùng HEAD của một nhánh bất kỳ.

Kho tích hợp đã kiểm kê tại:

`C:/Users/Admin/.codex/worktrees/jx1-final-integration/WEB VERSION`

Trước khi dùng kho này để push, kiểm tra:

```powershell
Set-Location -LiteralPath 'C:\Users\Admin\.codex\worktrees\jx1-final-integration\WEB VERSION'
git status --short
git diff --name-only --diff-filter=U
git branch --show-current
git rev-parse HEAD
```

Điều kiện: không còn merge dở, thay đổi cần bàn giao đã commit, SHA khớp manifest. Nếu còn thay đổi, đọc báo cáo final để biết phần nào là WIP; không dùng `git add .` hoặc tạo commit gom toàn bộ cho nhanh. Không reset/clean để xóa WIP.

Tại lần kiểm kê16:33UTC, main vẫn đang merge và chưa đủ điều kiện push làm bản release. Đọc manifest cuối đợt để biết trạng thái sau đó.

## 3. Tạo/kết nối kho riêng và đẩy nhánh đã chốt

Tạo một repository private ở tài khoản/nhóm GitHub hoặc GitLab bạn muốn dùng, hoặc chọn kho đã có đúng dự án. Dùng URL chính xác do dịch vụ cung cấp. Tại lần kiểm tra này repository final chưa cấu hình remote.

Nếu vẫn chưa có origin, thêm remote bằng URL của kho đó. Thay URL ví dụ trước khi chạy:

```powershell
git remote -v
git remote add origin 'https://github.com/TEN-TAI-KHOAN/TEN-KHO-RIENG.git'
git push -u origin codex/jx1-final-integration-20261114
```

Nếu origin đã tồn tại thì kiểm tra đích; không chạy add/set-url ghi đè theo hướng dẫn mẫu. Nếu nhánh release trong manifest khác, dùng đúng tên nhánh đó. Nếu kho remote có sẵn lịch sử không tương thích, giải quyết bằng nhánh/PR riêng; không force-push để ép đồng nhất.

Không đặt mật khẩu/token trong URL hoặc nội dung commit. Xác nhận trên dịch vụ rằng fullSHA đã có. Đừng chỉ kiểm tra thư mục trên máy cá nhân.

Trước khi push cần đưa tài liệu bàn giao, các test và công cụ cần dùng vào đúng commit. `.gitignore` hiện loại rộng `docs/`, `backend/test/*`, `tools/*` và media; file nằm trên đĩa chưa chắc đã được Git theo dõi. Dùng `git ls-files` với từng đường dẫn cần bàn giao. Chỉ thêm có chủ đích các file đã kiểm tra; không ép thêm cả thư mục chứa SQL/credential.

## 4. Chuẩn bị hình, âm thanh và dữ liệu tham chiếu

Mã nguồn Git không bao gồm toàn bộ media nền. Gói static nền hotfix đã kiểm có22.993file,2.340.790.840byte; candidate sau này có thể có manifest khác. Thiếu gói này thì clone vẫn có source nhưng cảnh game có thể đen/thiếu sprite/âm thanh.

Cách làm:

1. Lấy manifest asset đã chốt trong bàn giao, gồm đường dẫn tương đối, kích thước và SHA256.
2. Đặt bộ media tại kho riêng mà môi trường cloud đọc được. Không dùng thư mục `E:/...` làm địa chỉ tải trên cloud.
3. Cấp quyền đọc cần thiết qua cấu hình môi trường; khôi phục đúng các file media được liệt kê.
4. Kiểm lại hash và số file sau tải/giải nén.
5. Chỉ overlay phần media đã chọn. Gói static local cũ có thể chứa cả client/backend cũ; không chép toàn bộ gói đè lên source release mới.
6. Mở game thực tế để xác nhận ảnh/địa hình/NPC đã tải. HTTP200 của trang không chứng minh asset đầy đủ.

Một số generator/test đối chiếu nguồn đọc `../server clone/server1` và `../Client_VLTK` ngoài kho web. Cần cấp bộ dữ liệu này riêng và sửa cấu hình đường dẫn theo môi trường, giữ nguyên hash nguồn. Junction Windows vừa có trên local không tự tồn tại ở cloud. Nếu chưa có dữ liệu tham chiếu, ghi test đó là chưa chạy và tiếp tục test độc lập; không xóa assertion để làm xanh.

## 5. Tạo môi trường cloud cho JX1

Vào chat mới, chọn **Work in > Cloud > Select environment > Create environment**, hoặc **Settings > Codex Cloud > Environments > Create environment**. Chọn repository, để Codex chuẩn bị, kiểm báo cáo và Publish khi đã đạt. Trong cấu hình có thể yêu cầu phiên bản công cụ, mạng và biến cần thiết. [Hướng dẫn môi trường của OpenAI](https://learn.chatgpt.com/docs/environments/cloud-environments).

Tên gợi ý: `JX1-web-dev`. Ban đầu giữ riêng tư cho bạn. Mô tả yêu cầu thiết lập:

> Chuẩn bị môi trường cho repository JX1 web được chọn. Đọc README và bộ bàn giao trước. Checkout nhánh/commit trong RELEASE-MANIFEST.json. Dùng phiên bản Node/Wrangler được release ghi nhận; bổ sung Python và Playwright nếu các kiểm tra chọn dùng cần chúng. Khôi phục media theo manifest qua nguồn được cấp; không ghi đè source mới. Chạy các kiểm tra cơ sở đã liệt kê, báo thiếu dependency/dữ liệu riêng. Chưa sửa tính năng game, chưa áp migration remote hoặc deploy. Lưu cách cài và khởi động đã kiểm vào cấu hình môi trường, rồi báo kết quả để tôi Publish.

Dữ liệu công cụ đã biết: Node25.9.0 và Wrangler4.162.0 được dùng trong các lượt kiểm/deploy local gần nhất. Đây là mốc đối chiếu, không phải lời khẳng định cloud đã cài đúng. Chưa có package.json/lockfile ở root/backend trong lần kiểm kê; không tự áp quy trình `npm install && npm test` như một dự án framework khác. Nếu bổ sung lockfile/tool manifest, làm bằng thay đổi riêng được review.

Các nhu cầu thiết lập cụ thể:

| Thành phần | Để làm gì | Cách xác nhận |
|---|---|---|
| Node theo release | Chạy module JS và test loader | `node --version`; chạy focused suite |
| Wrangler theo release | Local Worker/D1/DO và bundle | `wrangler --version`; dùng cấu hình release |
| Python khi cần | Công cụ nguồn/browser hiện hữu | Kiểm interpreter và dependency thực tế |
| Playwright + browser | Gameplay và ảnh desktop/mobile | Mở browser, login QA, kiểm pageerrors |
| Media | Render cảnh/NPC/âm thanh | Hash manifest + ảnh game |
| Dữ liệu server1/client gốc | Source-fidelity tests/generator | Hash nguồn và các test tương ứng |

Cài browser/package chỉ trong quá trình thiết lập và ghi phiên bản đã kiểm. Cấu hình mạng cho registry, kho media và staging cần dùng. Các giá trị mật chỉ đưa vào phần quản lý biến/secrets; không chép file auth local hoặc toàn bộ SQL backup vào prompt. Nếu CLI cần đọc giá trị trực tiếp thay vì HTTP proxy, cấu hình đúng loại biến và kiểm tác dụng; không mặc định mọi loại secret đều dùng giống nhau.

## 6. Kiểm môi trường bằng test cơ sở

Từ root của kho web trong cloud, kiểm branch/SHA/status trước. Các lệnh dưới là kiểu lệnh đang dùng trong dự án, cần đối chiếu test có trong commit được chọn:

```sh
node --import ./backend/test/register.mjs backend/test/sn-status-contract.mjs
node --import ./backend/test/register.mjs backend/test/revive-state.mjs
node --import ./backend/test/register.mjs backend/test/revive-api.mjs
node --import ./backend/test/register.mjs backend/test/private-mana-api.mjs
node --import ./backend/test/register.mjs backend/test/travel-carriage-client.mjs
node --import ./backend/test/register.mjs backend/test/travel-catalog.mjs
```

`register.mjs` nạp loader của dự án, gồm cách import dữ liệu. Không bỏ loader chỉ vì báo lỗi JSON/module. Nếu chọn hotfix chỉ có SN thì các test nhóm3 mới có thể chưa tồn tại; đó là khác biệt commit, cần báo rõ.

Tiếp theo chạy bộ test được release manifest chỉ định. Báo riêng PASS, FAIL, chưa chạy do thiếu source/media/tool. Kết quả65suite chọn lọc không thay thế fullsuite. Một probe E09 có thể exit0 vì tái hiện thành công lỗ hổng; phải đọc nghĩa của output `OPEN`, không tính nó là kiểm tra an toàn đã đạt.

Khởi động Worker/client bằng lệnh local đã được final ghi trong runbook. Chọn local D1/DO và schema/migration chain đúng với candidate. Không lấy tùy ý cả `schema.sql`, portal migrations và chain hai realm áp chồng. Cấu hình mặc định của repo từng chỉ resource production; luôn chọn file config được runbook phê duyệt.

## 7. Lệnh đầu tiên để tiếp tục code

Sau Publish, mở task trên môi trường JX1 đã chuẩn bị và gửi:

> Tiếp tục dự án JX1 web từ bộ bàn giao trong repository. Đọc README, RELEASE-MANIFEST.json, báo cáo final, NEXT-STEPS và hướng dẫn cloud; báo branch/fullSHA đang dùng. Kiểm các phần đã tích hợp và các checkpoint còn chờ; không nhập toàn bộ HEAD của năm nhánh nguồn. Bắt đầu bằng mục ưu tiên cao nhất còn mở, tạo ca tái hiện trước khi sửa lỗi hành vi và chỉ sửa phạm vi đó. Tái sử dụng auto, Sơ nhập, lịch hoạt động, trạng thái combat và giao diện đã có. Giữ replay/receipt/CID/epoch và bảo toàn tài sản. Sau mỗi phase lưu báo cáo, log, commit và1–3ảnh bằng chứng thật. Chỉ một session được deploy staging, không tự deploy production. Khi thiếu dữ liệu nguồn thì ghi chưa kiểm; không nới guard để test xanh. Cuối lượt cập nhật bàn giao để task sau tiếp tục mà không cần lịch sử chat local.

Một task làm một mục có đầu ra rõ. Ví dụ:

> Xử lý sai lệch số lượt lịch hoạt động theo mục A trong NEXT-STEPS. Đối chiếu API/client/ngày VN/realm/receipt hiện có trước, thống nhất contract rồi nối số liệu thật. Kiểm đổi ngày, reload, pending receipt và desktop/mobile. Không dựng thêm lịch thứ hai và không mở các hoạt động bị policy đóng.

Không dùng lệnh chung “tối ưu toàn game” cho mỗi task; dễ tạo lại phần đã có và chạy suite trùng. Với ngân sách hạn chế, giữ một task chính và review cần thiết, thay vì duy trì năm task mở phạm vi cùng lúc.

## 8. Quy trình một thay đổi đến staging

1. Bắt đầu từ release/base có fullSHA đã biết; nhánh mới dùng tiền tố `codex/`.
2. Đọc owner và phụ thuộc của hạng mục. Nếu source khác đang sửa cùng file, chốt checkpoint trước khi nhập.
3. Tái hiện lỗi bằng test có ý nghĩa; sửa đúng hành vi, chạy hồi quy tương ứng.
4. Review thay đổi, xử lý findings, commit phần đã đạt. Không gộp RED/WIP của việc khác.
5. Kiểm trên browser thực khi có thay đổi gameplay; ảnh phải gắn commit/môi trường.
6. Session deploy duy nhất build candidate và giữ static/schema/config/flags đúng manifest. Triển khai staging, kiểm lại behavior và lưu deployment metadata.
7. Nếu không đạt, dùng runbook quay lui về candidate đã chốt; không xóa lịch sử giao dịch hoặc reset người chơi cho test qua.
8. Cập nhật manifest, ảnh và danh sách việc còn mở. Production là bước phát hành riêng khi các điều kiện đã đủ.

## 9. Những phần vẫn cần môi trường thích hợp

Các kiểm tra MSVC/DirectX, cửa sổ Windows và native runtime không được mặc định chạy trong cloud giống máy hiện tại. Dùng runner phù hợp hoặc giữ lượt kiểm local riêng và ghi rõ commit/bằng chứng. Game web có thể tiếp tục phát triển ở cloud, nhưng bằng chứng native/local cũ không tự trở thành bằng chứng cho candidate cloud mới.

## 10. Cách dừng an toàn để tiết kiệm token

Trước khi kết thúc lượt: commit phần GREEN, lưu riêng trạng thái WIP/RED với lý do, ghi bước chạy tiếp theo và ảnh/log mới nhất. Dừng mở scope mới. Lượt sau đọc bàn giao từ repository thay vì yêu cầu phân tích lại toàn bộ năm chat. Nếu đổi môi trường đã publish, task cũ có trạng thái riêng; kiểm SHA/tool version thực tế khi mở task mới.

Đích đạt của quá trình thiết lập cloud: repository đúngSHA tải được, media có đủ/hash đúng, test cơ sở chạy được, game mở được với local hoặc QA được cấp, và mọi thứ cần để tiếp tục đã nằm trong mã/tài liệu được truy cập. Đến khi có bằng chứng này mới gọi môi trường JX1 cloud là sẵn sàng.

## 11. Cách chuyển tiếp với trạng thái bàn giao hiện tại: main còn WIP

Có thể bắt đầu cloud từ bản QA đã commit mà không chờ bản ghép hoàn tất. Dùng fullSHA trong RELEASE-MANIFEST và báo cáo cuối, không push HEAD rồi gọi đó là bản mới đã deploy.

Khi đã chọn/kết nối origin private đúng dự án, từ repository final có các object tương ứng, có thể đưa hai mốc đã commit lên hai nhánh riêng. Kiểm SHA tồn tại trước; các lệnh push sau không mang phần working tree chưa commit lên cloud:

```powershell
git show --no-patch --format=fuller 80d4680d9a5bfe63304f9c5ff77a35d4fc527763
git show --no-patch --format=fuller 620eb97a4b53c7d531db9f73e5ea92085bb3a0f5
git push origin 80d4680d9a5bfe63304f9c5ff77a35d4fc527763:refs/heads/codex/qa-deployed-20261114
git push origin 620eb97a4b53c7d531db9f73e5ea92085bb3a0f5:refs/heads/codex/final-base-20261114
```

Nhánh thứ nhất là nguồn hotfix đã deploy; nhánh thứ hai là HEAD đã commit trước merge nhóm3. Cả hai đều chưa chứa phần sửa WIP trong working tree final. Nếu các SHA không tồn tại ở repo đang đứng, tìm đúng repo theo báo cáo; không thay bằng HEAD gần giống.

Để tiếp tục phần merge đang dở trong cloud, cần thêm:

1. Các checkpoint nguồn đầy đủ theo04-SESSION-MANIFEST.json và handoff từng nguồn. Đưa các nhánh/gói commit đã review vào private source được cloud truy cập, hoặc cung cấp patch/archive có manifest. Chỉ chép tài liệu ghi SHA không làm cho object/code đó xuất hiện trong cloud.
2. Với nhóm3, tối thiểu phải có base620eb97 và source aa240eec cho merge đang dở; các commit resource/cast mới sauaa240 là chuỗi phụ thuộc riêng. Không lấy chỉ5851265 rồi bỏ24commit trước.
3. Nhóm2 dùng các patch cụ thể trong handoff, không lấy parent CMS RED hoặc toàn HEAD. Nhóm hai realm là repo ngoài: xuất/import đúng subtree WEB VERSION; native chỉ gói tham chiếu phù hợp. Không ghép nguyên cây ngoài vào root web.
4. Bản phục hồi đang ở `E:/ALL JX/NEWEST/.audit-release/final-20261114/`: GROUP3-WIP.patch, GROUP3-WIP-FILES.zip và GROUP3-WIP-MANIFEST.json. Đây là gói WIP riêng lớn hàng trăm MB, chưa nằm trong ZIP tài liệu bàn giao. Đưa gói được kiểm soát này vào nơi cloud đọc được nếu cần phục hồi đúng các sửa đã làm; không công khai hoặc coi nó là bản đã nghiệm thu.
5. Kiểm hash backup theo manifest trước khi áp vào một worktree riêng ở base620eb97. Đọc hướng dẫn khôi phục của final, giữ quan hệ merge với aa240 khi chốt sau này. Ưu tiên worktree hiện hữu nếu vẫn làm local; không áp patch lên nhánh staging.
6. Tái chạy chín bộ chưa đạt và xử lý HUD420/430 theo NEXT-STEPS. Các sửa revive/resource đã review trong WIP vẫn cần đi vào commit hoàn chỉnh rồi kiểm đúng candidate. Chưa được gọi toàn bộ tích hợp là GREEN vì một test con đã qua.
7. Khi đã chốt thành commit thật, push nhánh cloud mới và cập nhật RELEASE-MANIFEST; bản working tree cũ trên Windows không tự đồng bộ theo cloud.

Trước khi import mã từ nhiều nguồn vào private remote, kiểm các file định đưa lên và dữ liệu vận hành đi kèm. Không đưa cả thư mục audit/private hoặc SQL/player-save chỉ để thuận tiện. Việc mở quyền repo/cấp secret cần được thực hiện ở tài khoản của bạn; tài liệu này chưa thực hiện các thao tác đó.
