# FINAL HANDOFF — Group4 economy checkpoint

14/11/2026. Đã chốt phạm vi đang làm theo yêu cầu điều phối; **không mở phase mới, không deploy shared staging/production**. Goal audit tổng thể chưa hoàn thành. E09 chỉ được đọc lại sau E72, không có source/WIP mới cho E09.

## Checkpoint có thể review

- Worktree: `E:\ALL JX\NEWEST\.codex-worktrees\online-economy-replay`.
- Nhánh: `audit/online-economy-replay`.
- E72 reviewed GREEN code: **fc7d92dcc0a8df0201855737e745f831da343293**.
- E72 bằng chứng/tài liệu đã commit: **7050755931ea5aadbdcb671243a8fe497a394093**.
- Parent trực tiếp của code E72: **dba130e33186bbdfeeabb5734d4fd98a14cc2d1a**, checkpoint test RED, không phải source phát hành độc lập.
- Baseline production trước E72: E71 **f99a7eb2e91574193f8ee129222f749f54ab3da1**; tài liệu E71 **97ddc266413aa6d8fc3d594cad13fec6d7e93100**.
- Dependency tài chính Phong Hỏa E70: **af7a45a75a1446b0182f173b38e67d18054cb41e**; không bỏ qua admission/receipt schema và canonical room snapshot của phase này.
- Tại lúc ghi handoff: toàn bộ code GREEN và báo cáo E72 đã nằm trên đĩa/commit, không có tracked source WIP; không còn tiến trình kiểm thử chờ. Browser fixture8804 đã dừng. Không đụng dịch vụ8797 có sẵn. File handoff này được commit riêng sau các checkpoint trên; SHA commit handoff nằm trong log nhánh và trả lời cuối.

Coordinator duy nhất của candidate/staging: chat `01a1da56-27f9-7333-877f-d9dd7fc4dbe3`. Chưa merge hay xác minh các phiên bản shared cuối Group2/3 trong worktree này. Không suy kết quả test của checkpoint sang candidate tổng hợp khác blob.

## Đã sửa trong checkpoint mới nhất

E72 đóng đường trả thưởng Dã Tẩu với túi rỗng của E71: yêu cầu sáu loại lấy đúng native row/source fingerprint; types1/2 tiêu hao món thực tế đúng yêu cầu, type3 trình xem giữ món, types4..6 kiểm protected context/counters/baseline. Giữ đặc tính wildcard/magic/EXP của Lua thay vì suy từ label web.

Nộp đồ, toàn bộ thưởng, trạng thái nhiệm vụ, history và receipt cùng batch CID/version. Túi thay đổi làm quote cũ hết hiệu lực và giữ đồ; lỗi ghi/IGNORE/túi đầy không làm mất input hoặc quyền thưởng. Replay sau mất phản hồi chỉ nhận lại kết quả đã ghi. Trợ Thủ dùng cùng contract và kiểm lại bậc cấp khi retry. Client ghim chủ sở hữu/slot/world/task/quote và outbox lưu đúng intent trước gửi.

E70 đã chặn room tái xuất cumulative score cũ bằng owner/admission và actor receipt. E71 đã làm atomic/CID/history/capacity cho Dã Tẩu. E72 là bổ sung bắt buộc cho completion; không phát hành E71 đơn lẻ như đã đầy đủ bảo vệ Dã Tẩu.

## File và dependency tích hợp

Source E72 cần đi cùng nhau:

```text
backend/src/datau-native.json
backend/src/datau-native.js
backend/src/datau-schema.js
backend/src/api/datau.js
backend/src/api/tulam.js
backend/src/npc-operation.js
src/game/main.js
src/game/net.js
src/game/npc-request.js
```

Tools/tests cuối cùng cũng phải lấy đầy đủ từ GREEN: `tools/audit/native_tasklink.py`, `backend/test/native-tasklink.py`, `datau-native.mjs`, `datau-client.mjs`, `datau-completion.mjs`, `datau-atomic.mjs`, `datau-completion-probe.mjs`, `datau-browser-server.mjs`, `datau-browser.py`.

Nếu cherry-pick từ baseline E71, lưu ý `datau-completion.mjs` được tạo trong RED rồi sửa tại GREEN: cherry-pick riêng delta GREEN có thể thiếu file hoặc conflict. Lấy phiên bản file cuối tại full SHA GREEN, hoặc mang test-only history trước GREEN trong nhánh tích hợp; **không phát hành RED trung gian**. Kiểm lại source blobs trước build. E72 không đổi các blob shared nguyentu/activity/tui/schema.sql; bảng blob chính xác của cả source E72 và dependency nằm trong handoff phase liên kết phía dưới.

Thứ tự phối hợp bắt buộc: **schema → reader → resource → authority → death → recipient → reward → outbox**. E72 schema/contract/checker phải sẵn trước reward handler; client/Net/outbox phải được ghép tương thích cùng candidate. Không dùng chỉ source backend mới với packet client cũ thiếu quote. Coordinator quyết định một candidate tích hợp và một thứ tự staging duy nhất.

## Schema, flags, nguồn và rollback

- Lazy schema thêm `da_tau.contract TEXT` nullable, giữ CID nullable/unique reward history của E71. Không mass-backfill legacy contract từ ID/tên web. Lịch sử trùng phải báo lỗi, giữ nguyên dữ liệu.
- Contract mới ghim source/CID/type/id/native-row/nonce/baseline; protected context nằm trong `hero.srv.daTau` và `taskPc`. Nhiệm vụ cũ không xác minh được, quá ngày hoặc sai nguồn được giữ để đối soát. Hủy hợp lệ chuyển state3, không DELETE để reset số lượt.
- Cần `SESSION_KEY` hiện có; không thêm flag E72. Combat `PVE_ACTOR_PREVIEW` của các phase B vẫn default-off; E72 không bật combat hay public execution/claim route.
- Native catalog fingerprint: `e2f45b46b66f22a2abc0f4223c64754ca69725294d1ad0c7f706f011f21fe458`. Giữ949 dòng/6 bảng, kể cả TaskID trùng, và660 định nghĩa trang bị thường. `--check` đã khớp nguồn. Chỉ đọc server1, không chạy game/ELF hay sửa native.
- Snapshot characters/da_tau/da_tau_thuong và đối soát legacy trước rollout. Không DROP dữ liệu, xóa receipt hay chuyển nhiệm vụ cũ sang CID mới.
- Nếu integration hỏng, giữ reader/schema/receipt kind `da-tau` tương thích, tạm trả409 cho mutation Dã Tẩu trong bản route hold rồi forward-fix. **Không downgrade thẳng E71** vì mở lại nhận thưởng không cần bằng chứng và reader receipt cũ không biết kind mới. Chưa thêm sẵn flag route hold; coordinator cần đưa hold vào candidate nếu sử dụng. Không suy đoán và trừ lại tài sản đã phát.

## Lệnh và kết quả đã chạy

**431 scoped checks PASS,0FAIL**:352 strict/branch/client/regression,69 workerd D1 cục bộ,7 Python nguồn,3 Chromium. Log Node421 checks đã commit ở `docs/AUDIT-ECONOMY-20261113/current-e72-verification.log`. Browser và nguồn7 được ghi riêng trong báo cáo phase. JS/security/fixture và Python/source review độc lập đều đã duyệt; delta cuối kiểm bậc cấp Trợ Thủ đã được review.

```powershell
node --import ./backend/test/register.mjs backend/test/datau-native.mjs          #25
node --import ./backend/test/register.mjs backend/test/datau-client.mjs          #16
node --import ./backend/test/register.mjs backend/test/datau-completion.mjs      #26
node --import ./backend/test/register.mjs backend/test/datau-atomic.mjs          #31
$env:AUDIT_REAL_D1='1'
node --import ./backend/test/register.mjs backend/test/datau-completion.mjs      #26
node --import ./backend/test/register.mjs backend/test/datau-atomic.mjs          #31
node --import ./backend/test/register.mjs backend/test/tulam-unlock-atomic.mjs   #12
Remove-Item Env:AUDIT_REAL_D1
python tools/audit/native_tasklink.py --server-root 'E:/ALL JX/NEWEST/server clone/server1' --check
python backend/test/native-tasklink.py 'E:/ALL JX/NEWEST/server clone/server1'   #7
python 'C:/Users/Admin/.agents/skills/webapp-testing/scripts/with_server.py' --server 'node backend/test/datau-browser-server.mjs' --port 8804 --timeout 60 -- python backend/test/datau-browser.py  #3
node --import ./backend/test/register.mjs backend/test/datau-completion-probe.mjs
node --import ./backend/test/register.mjs backend/test/e09-economy-probe.mjs
git -c core.whitespace=cr-at-eol diff --check
```

Hồi quy254: PH receipts32, PH API24, paid unlock12, Fuyuan6, inventory26, NPC assets35, central CAS7, Minh Chủ26, NPC operation7, outbox31, client ownership48. Không cần chạy lại toàn bộ suite chỉ để chốt tài liệu; coordinator phải chạy trên candidate nếu đổi blob hoặc giải conflict.

Bundle GREEN đầy đủ: Worker3048955 bytes, client1629440 bytes. Node syntax và mixed-EOL whitespace PASS. E72 probe: túi rỗng409/0EXP/0gold; valid UID44 consume+29528EXP+24000gold với RNG fixture cố định; exact replay không đổi dữ liệu. Không dùng số thưởng fixture để chứng nhận native balance.

Browser chụp mới nhất từ đúng GREEN: authenticated full Worker+actual local D1+production Net/callbacks, cố tình abort HTTP sau commit và reload. Một history, input chỉ tiêu hao một lần, packet gửi lại trùng hệt, DB không đổi và outbox được dọn. Vỏ UI là fixture, không phải gameplay hoặc staging. Test đã tự dừng cổng8804.

## Ảnh và tài liệu trên đĩa

- [Handoff E72 đầy đủ và exact tested blobs](docs/AUDIT-ECONOMY-20261113/PHASE-E72-DATAU-NATIVE-COMPLETION.md).
- [Báo cáo tổng audit](docs/AUDIT-ECONOMY-20261113/BAO-CAO.md).
- [E70 receipt/room source/schema](docs/AUDIT-ECONOMY-20261113/PHASE-E70-PHONGHOA-RECEIPTS.md).
- [E71 atomicity/CID baseline](docs/AUDIT-ECONOMY-20261113/PHASE-E71-DATAU-ATOMIC.md).
- [Kế hoạch authority tổng thể và gate chưa đóng](docs/superpowers/plans/2026-11-14-pve-authority.md).

![Ảnh Chromium cục bộ mới nhất](docs/AUDIT-ECONOMY-20261113/E72-BROWSER.png)
![Báo cáo kết quả phase](docs/AUDIT-ECONOMY-20261113/E72-REPORT.png)

## Lỗi còn mở, bước tiếp và giới hạn tuyên bố

**E09 vẫn OPEN**: zone19/template11/level30,0 actor/không hit vẫn nhận195EXP+118gold. Zone319/template588/level200 không tái hiện. Đây là exploit có bằng chứng; không đóng bằng default-off admission, helper native hoặc probe exit0. Các B1..B30 là thành phần nội bộ/prerequisite; B/C/D authority, executor/callback/runtime ownership, HP/death/economic receipt và client full gameplay vẫn chưa được chứng minh hoàn chỉnh. Sau chỉ đạo chốt không có code E09 mới hoặc phase mới để tích hợp.

Dã Tẩu còn native pickup/team/map producers, task151/task747 producer mapping, full reward/chain/selection/expiry/hủy policy, trợ thủ tìm/nộp thực tế, unsupported equipment variants và legacy upgrade. Counter/stat positive fixture kiểm consumer, chưa chứng minh producer online. Manual template selection hợp lệ theo bậc chưa được chứng minh là quyền chọn tương đương Lua.

Các gate chung còn: legacy reconciliation, candidate Group2/3, chính sách native đầy đủ của activity/room, full browser gameplay, load/soak, staging/edge verification và balance. E72 không chứng nhận game online hoàn hảo.

Bước tiếp cho coordinator trong thời gian chốt: (1) khóa đúng candidate GREEN và shared blob; (2) đối chiếu dependency/schema/reader trước tích hợp; (3) chạy focused tests trên candidate thay đổi; (4) giữ toàn bộ gate trên ở trạng thái mở và không quảng bá production-ready; (5) chỉ thực hiện staging khi sole owner đã chốt quy trình. Không làm thêm phase trong nhánh economy để tránh trộn vào bản bàn giao.


## E72 supplemental disk-restart verification (14/11/2026)

Test-only reviewed checkpoint **fa14ecae71bde6bc1c797fe4747fd38c87b3e76d** adds `backend/test/datau-durability.mjs`. Production/game source remains byte-identical to GREEN **fc7d92dcc0a8df0201855737e745f831da343293**; no new economy phase, deployment or E09 change. The earlier431 checks remain their recorded evidence; this focused addition does not claim a fresh rerun of all431.

Command: `node backend/test/datau-durability.mjs` — **12PASS,0FAIL** against the bundled production HTTP/auth Worker and disk-persisted actual local workerd D1. The fixture disposes/recreates Miniflare over the same resourcePersistencePath. It verifies pending CID/native contract/quote durability, consumption and one history after restart, exact financial replay without any row/revision change, changed-intent rejection, receipt-retirement rejection, cancellation replay, replacement CID at ver0/ver7, history-ABORT rollback across restart, successful retry after removing the fixture failure and harmless replay after another restart. The HTTP500 log `isolated durability history failure` is the intentional injected failure expected by the rollback assertion, not an unhandled test failure.

Independent JS/fixture review: no actionable findings. Syntax/whitespace checks passed. The fixture cleaned only its own checked `.audit-state/e72-durability-*` directory and left no active runtime handle. All final source differences from fc7d92d under backend/src, src/game and tools/audit are empty.

![Supplemental local test report, not gameplay or staging](docs/AUDIT-ECONOMY-20261113/E72-DURABILITY.png)

Carry the additional test file and image/documentation when transferring verification artifacts. No extra schema, flag, code cherry-pick or production dependency is introduced. E09/native producer/team/reward-chain/legacy/combined-candidate gates above remain OPEN.


## Integration diagnosis follow-up: chuanhoa full-health potion case

Read-only final candidate HEAD620eb97a4b53c7d531db9f73e5ea92085bb3a0f5 plus WIP, backend256-file digest d7b9fd6215a5d084eaf94607d982abb2738ef47fe52f849f9b86aa82fa4aa3d1 unchanged before/after. Original potion case inherits dead=true/HP0 from prior failed legacy revival and retains the bottle. Seeding only the copied fixture to canonical alive/full HP makes its unchanged potion assertions PASS and consumes exactly1. Both full chuanhoa subprocesses still exit1; this does NOT fix/close other failures, E09, native parity or release gates.

Diagnostic tool: tools/audit/diagnose-chuanhoa-drink.mjs (read-only candidate, exclusive temporary file only in our worktree, guarded cleanup). Evidence/recommendations: docs/AUDIT-ECONOMY-20261113/E72-INTEGRATION-DRINK-DIAGNOSTIC.md, E72-CHUANHOA-DIAGNOSTIC.json and E72-CHUANHOA-DIAGNOSTIC.png. Independent JS/fixture review approved, syntax/whitespace PASS. Do not count these2diagnostic runs as a GREEN suite. New tool is additional verification tooling; backend/src and src/game remain identical to fc7d92d. Sole owner should isolate fixture preconditions and audit legacy revive case against the signed revive contract before rerunning related failures. No candidate/game source written, no deployment/new economy phase.
