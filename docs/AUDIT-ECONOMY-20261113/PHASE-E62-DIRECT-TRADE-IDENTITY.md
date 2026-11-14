# E62 — Đúng nhân vật và đúng món trong giao dịch trực tiếp

2026-11-14. Branch `audit/online-economy-replay`, base GREEN27d4d22. Chỉ local, chưa deploy production. E61 là tiến triển đã kiểm chứng; goal audit kinh tế/logic online toàn diện vẫn active.

## Lỗi xác nhận và sửa

- Đặt từng món dùng `Number(u)|0`, nên UID4294967297 bị chọn thành áo quý UID1. Nay giữ nguyên safe integer dương; slot phải nguyên0..2, không cắt số lớn/fraction sang ô khác. Nhánh đặt grid vốn có safe UID vẫn giữ đầy đủ ID.
- Tự thử lại sau xung đột có thể đặt món khác cùng UID vào escrow. Nay giữ fingerprint UID/count/toàn dữ liệu món (bỏ vị trí ô) trong requestMemo cho cả legacy/grid; chọn khác thì409 và giữ nguyên món mới. Concurrent gold không liên quan vẫn được giữ khi retry thành công.
- Các ghi trước đây chỉ theo user/slot/version. Nay đọc CID/version từ DB gốc, pin requester và các recipient được đọc trong cùng request; ghi hero theo user/slot/CID/version. Invitation INSERT có điều kiện actor CID/version; bind slot/lock/confirm đi cùng guard actor; cancel/refund và settlement giữ toàn bộ trade-delete/credit trong một batch. Nếu requester không nhận refund, vẫn guard actor trước khi huỷ, tránh đường bỏ qua CID.
- Response nay dùng joined tradeSnapshot hiện hữu để hero/gd cùng snapshot, chặn nếu CID trả về đã khác. Hoàn tất/huỷ vẫn trả gd:null khi không có trade mới; giữ hợp đồng client.
- gdLam, invitation answer và cửa sổ exchange giữ hero/world/slot. Frame cũ, tác vụ đang xếp hàng, nút đóng và response/error cũ không được gửi/áp lên nhân vật mới. Busy counter được giải phóng trong finally; khung hiện tại vẫn khoá/xác nhận/huỷ bình thường.
- Runtime phát hiện Net.call không gửi JSON Content-Type khi không có body. POST logout và DELETE nhân vật bị gateway sameOriginWrite trả415; logout client còn có thể chỉ xoá trạng thái local. Nay mọi POST/PUT/PATCH/DELETE có JSON Content-Type dù không body; GET giữ nguyên. Browser chứng minh logout thực sự làm /api/toi trả401 và Net.remove chạm chốt409 khi có escrow, thay vì bị415 ở gateway.

Không thay số tiền, phí, công thức item, catalog hoặc cơ chế consent id/rev/lock hiện hữu. Không thêm bảng/migration. Lifecycle DELETE guard đang có vẫn chặn người chơi xoá nhân vật trong trade. Không thực thi hoặc sửa executable/server1.

## Bằng chứng

- RED46500c2:3PASS/17FAIL cho UID alias, slot, requester/peer replacement và selected-item retry. GREEN trade-identity23/23 sau bổ sung settlement peer CID version0/5 và missing-recipient.
- Client RED102bb06:1PASS/21FAIL; GREEN trade-client-owner22/22 chạy nguyên production gdApply/gdLam và phương thức _gdGoi được trích vào VM. Checkpoint5d2944e trước đó có lỗi fixture thiếu newline sau comment khi trích phương thức, không tính là full business RED; đã sửa trước102bb06.
- REDf576056:1PASS/3FAIL cho empty writes; GREEN net-empty-writes4/4. Sửa chỉ wire headers, không thêm body hoặc đổi GET.
- Hồi quy strict/controller389/389:340E61 +23identity +22client owner +4headers. Có trade-assets13, trade-ui positive flow, trade-net và toàn bộ market/reward/activity/inventory/room/NPC suites trước. `current-e62-regression.log`.
- trade-identity-runtime8/8: full production Worker/auth/local workerd/D1. Kiểm high UID chính xác, grid transfer toàn portable metadata, số tiền hai bên, replay confirm cũ sau restart409 không chuyển thêm, refund về slot gốc, trigger thất bại giữ escrow để hoàn trả, confirm/cancel đồng thời chỉ một outcome, DELETE người chơi409, final recipient mất giữ escrow. Race test gắn owner món với đúng cặp gold outcome, không chỉ đếm tổng món. `current-e62-runtime.log`.
- Market runtime18/18 và NPC runtime48/48 chạy lại. Tổng389strict +74runtime =463 kiểm tra đạt, không cộng các log characterization E09 vào số này.
- Chromium trade5/5 qua real UiWins exchange, production GameWindows/Net và hai cookie contexts +Worker/D1: đặt món/tiền bằng DOM, cả hai khoá/xác nhận, so toàn portable item (n/k/d/m/s/expiry/custom origin), chặn stale frame hero/world/slot bằng synchronous dispatch counter, bỏ queued action cũ, live cancel chờ response gd:null rồi đọc server không còn trade, logout thật401. So cả hai DB hero sau cancel; không chỉ chờ UI đóng. `current-e62-browser.log`.
- Chromium market10/10 và NPC10/10 hồi quy trên source hiện tại, tổng25browser scenarios. Helper exit0, fixtures8798/8807 được xác nhận đóng; không tác động listener có trước ở8797. `current-e62-market-browser.log`, `current-e62-npc-browser.log`, `current-e62-fixture-cleanup.log`.
- Hai reviewer độc lập duyệt. Source reviewer tự chạy identity23/runtime8/header4/trade-net, cùng56checks trước đó; test reviewer tự chạy identity23/runtime8/client22/header4 và kiểm Python. Các finding về assertion mixed cancel/settle outcome và live cancellation completion đã sửa và chạy lại; không còn finding trong scope.

## Hand-off và giới hạn

Giữ chung backend/client khi triển khai sau này. Không cần DB migration mới. Native-shaped market contract và các NPC receipt vẫn đạt hồi quy; đổi header bodyless writes cũng dùng cho native mode nhưng không thay packet/balance native.

CID pin recipient trong phase này bảo vệ từ lúc đọc recipient tới commit/retry của request. Trade vẫn lưu user/slot, chưa thêm a_cid/b_cid bền xuyên request. Normal authenticated character DELETE không thể thay owner trong active trade và đã kiểm bằng HTTP/browser. Raw SQL/admin thay CID **trước lần đọc đầu tiên** chưa được chứng minh thuộc original actor; không suy rộng fault-injection giữa read/write thành bảo vệ mọi writer quản trị hoặc legacy recovery. Dữ liệu legacy thiếu slot vẫn được giữ để khôi phục có chứng cứ, không tự gán.

Pin selected metadata chỉ bảo vệ CAS retry trong request; chưa thêm selected-item proof cho mọi legacy/grid request xuyên HTTP. UI ownership tránh gửi modal cũ cho actor khác, nhưng cùng actor đổi inventory trước lần handler đọc đầu tiên vẫn cần audit thêm với server-issued inventory/offer intent. Không coi23tests này là chứng nhận toàn bộ thao tác inventory.

Browser fixture dựng cửa sổ/handlers liên quan, không khởi tạo toàn game world. Native direct-trade/insurance parity, account-wide client ordering/cache, mọi admin lifecycle path và positive full-game stability vẫn cần audit. E09 vẫn OPEN: probe cấp30/zone19/template11 không actor/hit vẫn195EXP (`current-e62-probe.log`). Chưa hoàn tất goal, không deploy.
