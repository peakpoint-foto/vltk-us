# E72 — Dã Tẩu: chứng minh hoàn thành và nộp vật phẩm an toàn

Ngày: 14/11/2026. Phạm vi Group4 kinh tế/settlement. **Chỉ kiểm thử cục bộ; chưa tích hợp staging và chưa deploy production.** Goal audit tổng thể vẫn tiếp tục.

Reviewed GREEN code: **fc7d92dcc0a8df0201855737e745f831da343293**.

Worktree: `E:\ALL JX\NEWEST\.codex-worktrees\online-economy-replay`; nhánh `audit/online-economy-replay`. Baseline production E71: `f99a7eb2e91574193f8ee129222f749f54ab3da1`. RED test-only: `dba130e33186bbdfeeabb5734d4fd98a14cc2d1a`, 0PASS/19FAIL trên mỗi database trước sửa. RED là bằng chứng lịch sử, không phải ứng viên phát hành độc lập. Khi tích hợp, lấy toàn bộ phiên bản cuối của source/tests trong GREEN; tránh cherry-pick thiếu file test chỉ được tạo ở RED.

## Kết quả đã chứng minh

Lỗi E71 `DT-COMPLETION-AUTHORITY` có đường trả thưởng trực tiếp khi túi rỗng. Sau E72, `tra` của loại1..3 chỉ mở hộp nộp đồ, không đổi nhân vật hoặc trả thưởng. `xong` bắt buộc đúng một UID nguyên dương của vật phẩm hiện đang thuộc túi chuẩn trên máy chủ. Nộp rỗng trả409 và không phát EXP/tiền/vật phẩm.

Probe giữ nguyên nhiệm vụ1001/bậc6: nộp rỗng phát0 EXP/0 gold; đối chứng nộp `meleeweapon:3`, hệ0, UID44 được tiêu hao và nhận29528 EXP+24000 gold với RNG cố định của fixture; gửi lại đúng packet giữ nguyên toàn bộ dữ liệu. Các con số thưởng này chứng minh đối chứng của luật web hiện tại, **không xác nhận thưởng đã cân bằng giống server1**.

Các loại1/2 tiêu hao món đúng yêu cầu; loại3 chỉ trình xem và giữ món. Đối chiếu thuộc tính dựa trên bảng trang bị nguồn, không tin tên hiển thị hoặc thuộc tính trong body. Mã cũ `meleeweapon:21` không thể giả làm nhiệm vụ1001; yêu cầu nguồn thực tế là `meleeweapon:3`.

Loại4 kiểm tra counter1025 và xóa về0 khi thành công; loại5 so chênh lệch EXP/danh vọng/task151/task747 từ mốc do máy chủ chụp lúc nhận; loại6 trừ task1027 và giữ phần dư. Tất cả yêu cầu context nguồn/row/CID/nonce hiện hành. Body `progress`, `completed`, EXP hay danh vọng không phải bằng chứng. Cấm nhận nhiệm vụ PK theo cấu hình nguồn. Ca đối chứng của counter/stat có sửa dữ liệu fixture trực tiếp để kiểm tra consumer; chưa chứng minh producer online tương ứng.

## Nguồn server1 và hợp đồng dữ liệu

Đọc ngoại tuyến, không chạy game/ELF. `tools/audit/native_tasklink.py` xuất `backend/src/datau-native.json`; `--check` xác minh toàn bộ artifact không lệch nguồn hiện tại. Fingerprint nguồn native:

`e2f45b46b66f22a2abc0f4223c64754ca69725294d1ad0c7f706f011f21fe458`.

Manifest chứa SHA256 từng bảng/script. Fingerprint bao phủ đầu vào native; tên hiển thị còn dùng asset web và không nằm trong fingerprint này. Git blob của artifact bên dưới ghim toàn bộ nội dung thực tế, kể cả tên.

| Nhóm nguồn `settings/task/tasklink_*.txt` | Số dòng giữ lại |
|---|---:|
| buygoods | 35 |
| findgoods | 480 |
| showgoods | 45 |
| findmaps | 333 |
| upground | 45 |
| worldmaps | 11 |
| Tổng | **949** |

Giữ riêng từng native row bắt đầu từ2. Loại3 có45 dòng nhưng chỉ33 TaskID; không gộp theo ID. Loại4 bắt đầu bằng7001, không dùng bộ4001 của bản web cũ. Xuất660 định nghĩa trang bị thường, bậc nhiệm vụ, EXP nền và cấu hình loại bỏ PK.

Đối chiếu `script/global/seasonnpc.lua`, `script/task/newtask/tasklink/tasklink_head.lua` và các script/config được ghim trong manifest. Giữ đúng wildcard `n`, biên min/max bao gồm hai đầu và chỉ sáu ô magic đầu. Nhánh type2 có magic cố ý bỏ qua level/hệ theo Lua; không tự sửa nhánh này. EXP qua cấp dùng bảng EXP nền; nhánh cùng/giảm cấp trừ EXP trực tiếp như nguồn, không thay bằng hàm thưởng có hệ số chuyển sinh.

## Transaction, schema và client

- `da_tau.contract TEXT` nullable được tạo hoặc thêm bằng kiểm tra PRAGMA. Contract mới ghim version1, source fingerprint, CID, type, ID, native row, nonce, baseline. `hero.srv.daTau` và `taskPc` là dữ liệu do máy chủ bảo vệ.
- Giữ CID nullable của E71, unique history theo `khoa` và guard version/CID. Dữ liệu legacy không có contract/CID, sai fingerprint/context, nhiệm vụ quá ngày hoặc nhiều lượt chưa đối soát được giữ nguyên; không tự suy ra yêu cầu mới, xóa hàng hoặc trả thưởng.
- Manual và Trợ Thủ dùng chung catalog/builder. Chỉ có một nhiệm vụ đang làm trên slot; nhận mới không ghi đè nhiệm vụ cũ. Retry của Trợ Thủ kiểm lại bậc cấp mới. Chưa port đầy đủ cách chọn/chuỗi native.
- Hủy hợp lệ chuyển state3, giữ hàng và số lượt nhận; không DELETE để reset quota. Receipt cho hủy vẫn replay được. Chính sách hủy/expiry toàn chuỗi native còn cần audit riêng.
- Kind ký `da-tau` dùng scope `dt:<task row id>:<nonce>` hoặc `dt:assign`, CID, revision receipt và fingerprint metadata toàn túi. Chỉ endpoint này chuẩn hóa mảng UID đúng một phần tử thành scalar cho intent; không nới quy tắc mảng của module ký dùng chung.
- Tiêu hao đầu vào, EXP/gold/toàn bộ đầu ra, task state, lịch sử thưởng và receipt cùng một batch có guard. Lỗi/IGNORE ở characters, task hoặc lịch sử đều hoàn tác. Thay đổi túi làm quote cũ hết hiệu lực, giữ đồ cho lần mở mới; thay đổi tiền cùng CID được retry và giữ kết quả roll, cấp UID mới không đụng chồng đồ khác.
- `tra` của loại1..3 trả `npcAck.preview=true`: xác nhận yêu cầu không có tác dụng tài chính, không có receipt được lưu và không thay đổi nhân vật. Quote mới trong hộp nộp đồ dùng cho `xong`. `tra` loại4..6 là giao dịch có receipt tài chính.
- Net dùng outbox NPC hiện có: lưu đúng packet trước gửi, đối soát khi mở lại sau mất phản hồi. Callback main.js ghim nhân vật/world/slot, task key, quote và UID đầy đủ. Metadata thưởng số không mở nhầm hộp chọn thưởng. Đường native `Net.server` giữ packet cũ.

Không thêm flag môi trường. Cần `SESSION_KEY` ký NPC như các luồng hiện có; không ghi secret vào tài liệu. Preview combat tổng thể của các phase trước vẫn chưa được bật bởi E72.

## Bằng chứng kiểm thử của code GREEN

| Kiểm thử | Kết quả |
|---|---:|
| Native branch consumer | 25PASS |
| Client/callback/outbox qua handler thật | 16PASS |
| Completion API, strict SQLite | 26PASS |
| Atomicity/CID/quota/legacy, strict SQLite | 31PASS |
| 11 suite hồi quy liên quan, strict | 254PASS |
| Completion API, local workerd D1 | 26PASS |
| Atomicity, local workerd D1 | 31PASS |
| Paid unlock, local workerd D1 | 12PASS |
| Python nguồn native | 7PASS |
| Chromium + Net/callback production + HTTP Worker/auth/D1 | 3PASS |
| Tổng theo nhóm kiểm tra | **431PASS, 0FAIL** |

Hồi quy254 = PH receipts32 + PH API24 + paid unlock12 + Fuyuan6 + inventory26 + NPC assets35 + central CAS7 + Minh Chủ26 + NPC operation7 + NPC outbox31 + NPC client ownership48. Log đầy đủ Node strict/D1: `current-e72-verification.log` (421 checks). Python7 và browser3 được ghi riêng trong bảng.

Bundle đầy đủ Worker **3048955 bytes**, client **1629440 bytes**, syntax và mixed-EOL whitespace check PASS. Review độc lập Python/source và JS/security/fixtures: không còn finding nghiêm trọng trong phạm vi hỗ trợ này; delta cuối về retry cấp của Trợ Thủ cũng được duyệt.

Browser test dùng cổng riêng8804, authenticated Worker đầy đủ và D1 thật cục bộ; cố tình abort HTTP sau khi commit, reload, kiểm packet `xong` trùng hệt, history vẫn1 và toàn bộ DB không đổi. Callbacks daTau/xuLyDaTau lấy từ main.js; vỏ hộp thoại là fixture, không phải giao diện gameplay đầy đủ. Dịch vụ test đã dừng, không còn listener8804; không đụng dịch vụ8797 có sẵn.

![Ảnh kiểm thử trình duyệt cục bộ](E72-BROWSER.png)
![Báo cáo phase](E72-REPORT.png)

Các lệnh tái kiểm tra từ worktree:

```powershell
node --import ./backend/test/register.mjs backend/test/datau-native.mjs
node --import ./backend/test/register.mjs backend/test/datau-client.mjs
node --import ./backend/test/register.mjs backend/test/datau-completion.mjs
node --import ./backend/test/register.mjs backend/test/datau-atomic.mjs
$env:AUDIT_REAL_D1='1'
node --import ./backend/test/register.mjs backend/test/datau-completion.mjs
node --import ./backend/test/register.mjs backend/test/datau-atomic.mjs
node --import ./backend/test/register.mjs backend/test/tulam-unlock-atomic.mjs
Remove-Item Env:AUDIT_REAL_D1
python tools/audit/native_tasklink.py --server-root 'E:/ALL JX/NEWEST/server clone/server1' --check
python backend/test/native-tasklink.py 'E:/ALL JX/NEWEST/server clone/server1'
python 'C:/Users/Admin/.agents/skills/webapp-testing/scripts/with_server.py' --server 'node backend/test/datau-browser-server.mjs' --port 8804 --timeout 60 -- python backend/test/datau-browser.py
node --import ./backend/test/register.mjs backend/test/datau-completion-probe.mjs
node --import ./backend/test/register.mjs backend/test/e09-economy-probe.mjs
```

Miniflare/esbuild hiện dùng tool cache cục bộ đã mô tả trong fixtures. Nếu chuyển máy, đặt `AUDIT_MINIFLARE`/`AUDIT_TOOL_MODULES` đúng đường dẫn thư viện; không biến missing runtime thành skip PASS. Fixture browser cần cổng8804 trống trước chạy.

## Handoff cho coordinator và blob đã test

Coordinator duy nhất: chat `01a1da56-27f9-7333-877f-d9dd7fc4dbe3`. Không tự deploy shared staging. Đây là checkpoint trên nhánh riêng; chưa merge candidate của Group2/3 và chưa xác minh candidate tổng hợp.

Thứ tự tích hợp giữ nguyên: **schema → reader → resource → authority → death → recipient → reward → outbox**. Tích hợp thay đổi schema/contract/checker và nhiệm vụ vào reward sau các dependency authority; ghép đồng thời client/Net/outbox để không để `xong` thiếu quote hoặc backend mới chạy cùng client cũ. Khi lấy bản shared khác, coordinator phải so blob, giải conflict, build và chạy lại trên chính candidate tổng hợp; không suy kết quả từ checkpoint này sang bản khác.

| File | Git blob trong GREEN |
|---|---|
| backend/src/api/datau.js | 7578a90ef87980ce9135f8341cd820134fd4135b |
| backend/src/api/tulam.js | 9490ce53d9c2bae8386267a9ac1903ef4739c4dc |
| backend/src/datau-schema.js | 3762dba253e546599352635d74fde61409866391 |
| backend/src/datau-native.js | 79b76db2bae9e1093d63ec7d144759ede2fece82 |
| backend/src/datau-native.json | e8c73c9fba546c519f686aa1f99fb0a6efc3fcc6 |
| backend/src/npc-operation.js | 5e6ea61c3cc1c4e4819a0e48601a69c4bad2c841 |
| src/game/main.js | c4e67d16502f53ad776b268918fc784d3797a51c |
| src/game/net.js | cfe6cb99c5598b5ca90dba8e76c961982b812e8e |
| src/game/npc-request.js | 9c793a9df35d6b4c1450bd1762746bcd51c8b2dc |
| backend/src/nguyentu.js (shared unchanged) | 09bc902c3dabc8ed2d9cb70e07ef01e145e13d55 |
| backend/src/activity-schema.js (shared unchanged) | a17c3274f61161b2c0dc179dd7b92686ee1e12b3 |
| backend/src/tui.js (shared unchanged) | 0b779b56f669af8cf8bca1c73a5e5756ea26587a |
| backend/schema.sql (shared unchanged) | 3e4f174c83fc5126bcb985b57708e680af63f9ee |
| backend/src/da-tau-thuong.json (unchanged web reward rules) | 75e890049d8af4c76a0348f2cac8d189d8517d1c |

Trước rollout: snapshot characters/da_tau/da_tau_thuong, thống kê contract/CID NULL, lịch sử trùng và trạng thái quá ngày; diễn tập nâng schema với dữ liệu đó. Unique-history conflict phải báo lỗi và giữ dữ liệu. Không mass-backfill hợp đồng native từ ID web, không xóa receipt cũ, không xóa nhiệm vụ để vượt gate.

Rollback không phá dữ liệu: giữ cột contract, receipt kind `da-tau`, srv/context, state3 và toàn bộ ledger. Nếu có lỗi tích hợp, coordinator giữ/tạm chặn các mutation Dã Tẩu bằng phản hồi409 ở route trong bản sửa tương thích, đối soát outbox rồi forward-fix. **Không quay thẳng về E71** vì sẽ mở lại trả thưởng không cần bằng chứng và reader cũ còn không biết receipt kind mới, ảnh hưởng NPC khác. Không DROP bảng/cột, không trừ lại tiền/đồ bằng suy đoán, không chuyển nhiệm vụ sang nhân vật mới. Chưa thêm sẵn công tắc rollout trong phase này; route hold cần được coordinator đưa vào candidate nếu dùng.

## Gate còn mở và bước tiếp theo

1. Native producer thu thập địa đồ/mảnh (`ms:206`, `ms:213`) và cơ chế phát cho cả đội, map/type, ground ownership và protected counters. E72 chỉ có consumer + positive fixture; chưa chứng minh vòng chơi online loại4/6. Nguồn tăng task151/task747 và liên hệ Phúc Duyên/công trạng của web cũng chưa được đồng nhất; không suy `pd.diem` là task151.
2. Toàn bộ native reward/chuỗi/bậc lựa chọn, map theo cấp, cooldown/expiry/hủy, repeat policy và trợ thủ tìm/nộp đồ thực tế. Manual API vẫn có đường chọn template hợp lệ theo bậc; việc này chưa được chứng minh tương đương quyền chọn của Lua. Các nhiệm vụ quá ngày đang giữ để đối soát, không tự gia hạn hoặc xóa. Chưa tuyên bố Dã Tẩu đầy đủ server1.
3. Equipment vàng/biến thể không có mapping native hoặc metadata magic chưa chứng minh: giữ món, không dùng thuộc tính client làm fallback. Loại3 đang hỗ trợ định nghĩa trang bị thường đã ghim và pcNative/pcReward version4, không tuyên bố bao phủ mọi món native.
4. Legacy migration và chạy lại shared candidate Group2/3; staging/edge rollout, tải/soak và gameplay dài vẫn chưa thực hiện.
5. **E09 OPEN** tái kiểm: zone19/tpl11/lvl30, không có actor/hit vẫn nhận195 EXP+118 gold. Zone319/tpl588/lvl200 không tái hiện. Probe exit0 là diagnostic, không phải đóng E09. Ưu tiên tiếp tục authority combat/death/recipient/reward/outbox theo kế hoạch tổng thể.

Phase này không hoàn thành goal online tổng thể và không thay đổi yêu cầu chưa deploy production.


## E72 supplemental disk-restart verification (14/11/2026)

Test-only reviewed checkpoint **fa14ecae71bde6bc1c797fe4747fd38c87b3e76d** adds `backend/test/datau-durability.mjs`. Production/game source remains byte-identical to GREEN **fc7d92dcc0a8df0201855737e745f831da343293**; no new economy phase, deployment or E09 change. The earlier431 checks remain their recorded evidence; this focused addition does not claim a fresh rerun of all431.

Command: `node backend/test/datau-durability.mjs` — **12PASS,0FAIL** against the bundled production HTTP/auth Worker and disk-persisted actual local workerd D1. The fixture disposes/recreates Miniflare over the same resourcePersistencePath. It verifies pending CID/native contract/quote durability, consumption and one history after restart, exact financial replay without any row/revision change, changed-intent rejection, receipt-retirement rejection, cancellation replay, replacement CID at ver0/ver7, history-ABORT rollback across restart, successful retry after removing the fixture failure and harmless replay after another restart. The HTTP500 log `isolated durability history failure` is the intentional injected failure expected by the rollback assertion, not an unhandled test failure.

Independent JS/fixture review: no actionable findings. Syntax/whitespace checks passed. The fixture cleaned only its own checked `.audit-state/e72-durability-*` directory and left no active runtime handle. All final source differences from fc7d92d under backend/src, src/game and tools/audit are empty.

![Supplemental local test report, not gameplay or staging](E72-DURABILITY.png)

Carry the additional test file and image/documentation when transferring verification artifacts. No extra schema, flag, code cherry-pick or production dependency is introduced. E09/native producer/team/reward-chain/legacy/combined-candidate gates above remain OPEN.
