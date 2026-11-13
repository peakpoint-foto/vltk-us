# Phase E44–E45: bảo toàn tài sản ở NPC

Nhánh: `audit/online-economy-replay`. Baseline E43: `1bf0416`. Checkpoint kiểm thử trước sửa: `5309545` (9 PASS / 26 RED). Chưa deploy hoặc push.

## E44/P1 — cấp đồ vượt chồng/lưới, trộn thuộc tính

Tái hiện trên handler thật và SQLite dùng đúng schema khai báo:

- Tửu Dược Sư bán 999 Hoàng Linh Chi thành một chồng 999; mua thêm vào chồng 98 trong túi đầy có thể tạo chồng 100 và trừ tiền.
- `themMon` tìm theo khóa món nên vật phẩm mới có thể nhập vào món cùng khóa đã mang thuộc tính riêng. Thuộc tính món cũ bị áp lên số lượng mới.
- Công Trạng Quan chế Bàn Cổ Thạch khi hai chồng nguyên liệu vẫn còn sau khấu trừ có thể thêm món thứ 61 không có tọa độ.
- Thưởng cấp 80 kiểm từng đầu ra trên cùng trạng thái túi trước cấp; chỉ một ô trống vẫn đánh dấu đã nhận cả ba loại, hai loại nằm ngoài lưới.
- Ghép Huyền Tinh và đổi Loa Truyền Tin/Vô Danh Ký Thạch tạo chồng vượt 99.
- Bộ nhận món dùng chung vẫn cho cộng vào chồng có sẵn khi một món khác đang không xếp được vào lưới.

Sửa: năm handler dùng `nhanMon` để kiểm đủ chỗ cho toàn bộ số lượng, tách chồng tối đa 99, giữ định danh thuộc tính và UID riêng. Chế tạo thử khấu trừ/đặt thành phẩm trên bản túi trong bộ nhớ; chỉ ghi khi thành công. Thưởng cấp đặt đủ ba loại rồi mới ghi cờ nhận. Bộ nhận chung từ chối cấp thêm nếu món đang sở hữu còn không đặt được vào lưới; không xóa món để tạo chỗ. Giá, công thức và bảng thưởng giữ nguyên.

Phạm vi: `npcsukien.js`, `npccongtrang.js`, `npchuyentinh.js`, `npcvang.js`, `thuongcap.js`, `tui.js`. Các writer còn dùng `themMon` ở nơi khác cần audit tiếp.

## E45/P1 — giao dịch cũ ghi đè nhân vật thay thế

Wrapper ghi cũ chỉ so phiên bản theo tài khoản/ô. Nếu nhân vật bị xóa và tạo lại trong lúc yêu cầu đang chạy, phiên bản có thể trùng; dữ liệu nhân vật cũ được ghi vào hàng mới. Nếu phiên bản khác và wrapper thử lại, ý định cũ cũng có thể chuyển sang nhân vật mới.

Tái hiện cả hai trường hợp ở đủ năm handler. Sửa: đọc `id,data,ver`, ghim CID qua các lần thử lại và ghi có điều kiện đồng thời tài khoản, ô, CID, phiên bản. Guard và thay đổi nhân vật nằm trong cùng batch nguyên tử. Nhân vật thay thế được giữ nguyên và API trả 409.

Số ô, số lượng và mốc cấp liên quan được kiểm trước ép kiểu; giá trị phân số hoặc vượt miền không được cuộn về một giao dịch hợp lệ bằng toán tử bit.

## Đối chiếu server1

Không sửa server1. Đọc trực tiếp:

- `server clone/server1/script/global/npcghephuyentin.lua:5–14,49–61`: xác suất 100% cấp 2–9, 35% cấp 10, giới hạn 500, thất bại mất một viên. Giữ các quy tắc này; kiểm biên 0.34 thành công, 0.35/0.99 thất bại với RNG [0,1).
- `script/global/npctinsu.lua:99–106,196–207`: kiểm chỗ trước khấu điểm/cấp vật phẩm.
- `script/sukien_nam/thang11/npc_thang11.lua:64–80,100–115`: kiểm chỗ trước `Pay`/`AddItem` và nấu rượu.

Lưới 6×10 và chồng 99 là hợp đồng hiện tại của web. Việc tính đủ chỗ theo lưới sau khấu trừ nguyên liệu là cách triển khai của web, chưa phải chứng nhận khớp mọi quy tắc chồng/ô native.

## Kiểm chứng

- `node --import ./register.mjs npc-asset-conservation.mjs`: 35/35, từ 9 PASS / 26 RED trước sửa. Có kiểm số lượng, tọa độ không chồng lấn, UID, thuộc tính, túi đầy, nguyên liệu/tiền/cờ không đổi khi bị từ chối, thay CID trùng phiên bản và qua retry, lỗi lưu và yêu cầu đồng thời.
- `node --import ./register.mjs npc-assets-runtime.mjs`: 13/13 qua production Worker, HTTP xác thực và workerd/D1 cục bộ. Năm tuyến cần đăng nhập; trigger chặn ghi trả 500 và giữ nguyên tài sản; hai lượt mua đồng thời trừ đủ hai lần và nhận đúng 150 món; thưởng cấp nhận một lần; ghép cấp 10 khấu đúng theo kết quả thực; trang bị vàng đủ dòng; mốc Cột Cờ cấp EXP/xu/cờ một lần.
- `inventory-runtime.mjs`: 12/12 workerd/D1. Các bộ hồi quy: inventory-conservation 26, trade-assets 13, npchang 13, chuanhoa 58, kho 17, phucduyen 9, activity-atomic 16, room-reward-atomic 14, drink-conservation 15 — đạt.
- Log tên `current-npc-*` cùng thư mục. `fixture NPC save aborted` là lỗi được chủ động tiêm để kiểm rollback, không phải lỗi chạy ngoài dự kiến.
- Fixture ép lịch sự kiện tháng 11 qua `SKN_THANG_TEST`; không bật `TEST_MODE`, không sửa bảng thưởng, không tự chữa SQL. Không chạy trình duyệt hoặc dịch vụ production trong phase này.
- Rà soát độc lập sáu file nguồn và test bổ sung không tìm thấy lỗi actionable; reviewer chạy lại35/35 và13/13 thành công. `git diff --check` sạch.

## Chưa đóng

E09 vẫn OPEN và chặn phát hành: probe tài chính mới nhận **195 EXP + 118 lượng** từ kill map19/template11, nhân vật cấp30, không actor và không hit. RNG được giữ ở biên 0 để kết quả tài chính tái hiện ổn định; không chỉnh bảng thưởng. Ca map319/template588 cấp200 không tái hiện trong fixture này và không được tính là chứng cứ bypass. Exit 0 của probe là tái hiện trạng thái OPEN, không phải chứng nhận an toàn.

Chưa có request-level idempotency cho mọi lượt mua/chế tạo NPC khi mất phản hồi: gửi lại hiện là một giao dịch mới nếu còn đủ tài sản. Chưa audit xong actor/HP/sát thương/AI, các writer cấp thưởng khác, parity toàn bộ balance hoặc full-game E2E. Mục tiêu tổng thể tiếp tục hoạt động.
