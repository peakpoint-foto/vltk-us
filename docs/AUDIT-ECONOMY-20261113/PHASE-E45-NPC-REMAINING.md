# E45 — bảo toàn đồ/thưởng Sát Thủ và Kim Hoàng qua xung đột lưu

Nhánh `audit/online-economy-replay`, baseline `1931e99`, checkpoint RED `4b3c8fc`. Không thay giá, công thức, bảng rơi hoặc server1. Không deploy. E09 và replay qua HTTP mới vẫn OPEN.

## Lỗi đã tái hiện và sửa trong phase này

- Kim Hoàng cộng10mảnh vào chồng98 thành108; đồ mới có thể thừa hưởng metadata của chồng cũ. Chuyển sang receiver giữ đầy đủ món, tách chồng99 và đặt đủ lưới trước khi lưu. Không thể đặt đủ thì không mất món vàng hoặc tiền.
- Thưởng Sát Thủ có thể append ngoài lưới rồi xóa nhiệm vụ/+2Năng Động. Nay chỉ xóa nhiệm vụ/cộng điểm khi toàn bộ phần thưởng nhận được và ghi thành công. Đồ có dòng đã tung giữ `d`/`m`; món thường không kế thừa metadata của đồ sẵn có.
- Cả hai handler chỉ ghim version/slot qua envNT. Thay CID cùng version hoặc qua retry có thể ghi đè nhân vật mới. Nay đọc CID+data+ver, dùng `activityOwner` xuyên retry và batch `activityWrite` kiểm CID+version trước commit.
- Một request Sát Thủ có thể làm tiếp nhiệm vụ khác sau CAS conflict. Nay pin snapshot nhiệm vụ theo request; đổi nhiệm vụ thì409 và giữ nguyên trạng thái mới.
- Review độc lập tái hiện hai upgrade cùng UID cao nhất: output đầu tái dùng UID, retry nâng tiếp output mới và tiêu thêm nguyên liệu. Đã pin UID/số lượng/metadata của input trong requestMemo cho nâng, chế Càn Khôn/Vô Song và phân tách. Đổi món qua retry trả409. Thay vị trí đơn thuần không đổi fingerprint.
- Slot/UID bị ép32bit làm số lẻ/overflow chọn nhầm. Nay kiểm số nguyên hợp lệ, giữ chính xác UID trong miền safe integer, gồm UID lớn hơn2^32; số hợp lệ nhưng không có món trả409, không alias sang UID cũ.

## Đối chiếu native và giới hạn

`server1/script/global/npctachdo.lua` giữ luật ID1..10000, loại168..185, prefix cấm và trả1/10 theo tên, kiểm chỗ trước RemoveItemByIndex/AddItem. Web vẫn dùng Tiền Đồng=`hero.xu` và mảnh theo mapping hiện hữu; không tự đổi công thức, giá hoặc tiền tệ. Web dùng túi có chồng99 và receiver kiểm lưới thực, không tuyên bố mọi quy tắc ô native giống hệt web.

Task reward tables/8lượt và trang bị giữ nguyên nguồn hiện tại. Phase này kiểm việc chuyển tài sản/cờ, không chứng minh xác nhận boss đã chết: cờ `satThu.xong` vẫn thuộc vấn đề nguồn kill E09.

## Bằng chứng

- `npc-remaining-conservation.mjs`: trước sửa11PASS/19FAIL; hiện35/35. Có chồng/metadata/lưới, full task preservation, positive nâng/CK/VS, chính xác nguyên liệu10/5/1,1/10output, CID matching-version/retry của5loại mutation, write failure, task rotation, concurrency, UID lẻ/alias/lớn, same-UID output/metadata replacement. Review thêm3RED trước sửa input pin; log `current-remaining-npc-incarnation-red.log`.
- `npc-assets-runtime.mjs`:21/21 qua production Worker/auth và workerd/D1 cô lập. Bảy route cần đăng nhập; D1 trigger lỗi giữ tài sản/cờ; phân tách108mảnh thành stack hợp lệ, coin race chỉ cấp10một lần, nâng giữ nguyên liệu/thuộc tính, full Sát Thủ giữ nhiệm vụ, accept/cancel hoạt động.
- Hồi quy: NPC35, inventory26, drink15, npchang13, activity16, room-reward14 đạt. Logs `current-e45-*`. Không cộng số lần chạy lại thành ca mới.
- Reviewer JS chạy độc lập35strict+21runtime, không còn finding actionable trong scope sau sửa input pin. `git diff --check` sạch.

## Việc tiếp tục, không coi là đã sửa

`nhan` hiện kiêm nhận mới và nộp Sát Thủ. Worker thật cho thấy nếu request thứ hai bắt đầu đọc sau completion, nó có thể nhận nhiệm vụ mới với200. Runtime kiểm chỉ một reward/+2điểm và giữ đúng túi, đồng thời ghi rõ hành vi này; không dùng kỳ vọng[200,409] của test overlap làm chứng nhận replay an toàn. RequestMemo chỉ bảo vệ các retry trong cùng request, không phải receipt bền qua mất ACK, reload hoặc request mới.

Cần protocol expected CID/task generation/item incarnation, danh tính operation và phản hồi đã commit cho mutation NPC. Kim Hoàng request mới dùng lại UID có thể gặp output của thao tác trước; fingerprint trong requestMemo không giải quyết trường hợp này. Kết quả random/capacity/retry và nhận thưởng sau mất ACK cũng còn cần audit riêng. Giữ các mục này mở để không đánh đồng CAS protection với idempotency toàn tuyến.

Probe E09 sau phase vẫn OPEN: map19/template11/cấp30, không actor/hit evidence nhận195EXP+118lượng; map319/template588/cấp200 không tái hiện. Tiếp tục authoritative combat/death/reward và nguồn HP thiếu đã ghi ở B2. Chưa chứng nhận chơi online hoàn chỉnh.
