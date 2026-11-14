# E58 — Giữ đúng nhân vật khi nhận thưởng online/đăng nhập

Ngày: 2026-11-14. Branch: `audit/online-economy-replay`. Base GREEN: `43468b8`; RED: `34ef700`. Chỉ kiểm thử và commit local; chưa deploy production. Ba chỉ đạo nhầm về bản đồ/NPC/nhiệm vụ đã huỷ; goal audit kinh tế và logic online tiếp tục giữ nguyên.

## Lỗi xác nhận và bản sửa

`thuongOnline` và `thuongDn` đọc JSON rồi ghi theo user/slot và version. CID chưa nằm trong điều kiện ghi và chưa được giữ xuyên các lần tự thử lại. Xoá nhân vật, tạo nhân vật mới cùng ô khi yêu cầu nhận thưởng đang chạy có thể khiến bản JSON cũ ghi đè nhân vật mới (nếu version trùng), hoặc yêu cầu cũ chạy lại trên nhân vật thay thế (nếu version khác). Ảnh hưởng cả EXP online, nhận xu đăng nhập và trả phí bắt đầu lại chuỗi.

Hai handler nay đọc `id,data,ver` từ DB gốc, dùng `activityOwner` giữ CID trong request, và `activityWrite` ghi có điều kiện user/slot/CID/version. Không khớp thì toàn bộ lô hoàn tác; nếu vẫn đúng CID thì thử lại bằng dữ liệu mới; nếu CID đổi thì trả409, yêu cầu người chơi mở lại nhận thưởng. Xu/phí và marker `thuong_dn` vẫn cùng một transaction, mỗi bước có kiểm tra số dòng ghi. Không sửa DB chung hoặc writer khác.

## Chuẩn server1 và giới hạn

Không thay bảng thưởng, phí, mốc thời gian, giao thức client hoặc schema. Đối chiếu read-only `server1/script/bonus_onlinetime`: head.lua:32 có cấp150, func_onlineaward.lua:80 có giới hạn6lần/ngày, :113/:124 trừ1giờ. Giữ nguyên khác biệt được ghi trong code: web thưởng EXP, script native có bảng vật phẩm; bảng42ngày và phí đăng nhập trong `dangnhap.js` vẫn là lựa chọn web chưa được chứng minh ngang native. E58 sửa quyền sở hữu và tính nguyên tử, không chứng nhận cân bằng thưởng native.

SHA256 nguồn native:

- `func_onlineaward.lua`: `31c091a4161153bd34bbd0e38d5ba9c4deb52e2bafb199ed5e7a35887a770deb`.
- `head.lua`: `5307ebe1d713ab77c806ce11b325bc0f560c355b03049d1148c338cced434b98`.

## Bằng chứng kiểm thử

- RED chạy handler thật với SQLite/schema khai báo:4PASS/6FAIL. Sáu lỗi tương ứng3thao tác × CID thay thế cùng/khác version. Không mock kết quả handler hoặc tự sửa SQL.
- GREEN `login-online-owner.mjs`:14/14. Bao gồm6race CID, giữ concurrent gold qua retry cùng CID,2claim đăng nhập/online song song, rollback marker INSERT/UPDATE, rollback ghi EXP online, phí chỉ trừ một lần và giữ cờ đã nhận hôm nay.
- Hồi quy: activity16, remaining NPC38, NPC assets35, inventory26, room14, durable intent31, controller48, SatThu8, KimHoang12, operation7 =235. Cộng14 mới thành249 strict/controller; thêm48 workerd/D1 =297 kiểm tra đạt. Logs `current-e58-red/green/regression/runtime.log`.
- Không có thay đổi client; không chạy lại browser cho phase này. Các kết quả Chromium10/10 của E57 là bằng chứng lịch sử, không tính là lượt chạy E58.
- Hai reviewer độc lập duyệt, không còn finding trong scope CID/CAS: source reviewer tự chạy14ownership+16activity; test reviewer chạy14ownership và xác nhận race thực xảy ra sau đọc, trước ghi. Phạm vi duyệt không bao gồm durable replay xuyên HTTP.
- E09 probe chạy lại vẫn OPEN: zone19/template11/cấp30, không spawned actor/hit vẫn195EXP+118gold. Zone319/template588/cấp200 không tái hiện. Exit0 của probe không có nghĩa đã sửa. Xem `current-e58-e09.log`.

## Hand-off và việc còn lại

Không cần migration hoặc cấu hình mới. Cần triển khai chung với cơ chế retry/guard hiện hữu khi có chỉ đạo deploy sau này. Thông báo409 khi đổi CID là kết quả chủ ý; không tự chuyển phần thưởng/phí sang nhân vật mới.

CID được giữ trong một request HTTP; chưa bổ sung expected CID từ client hoặc durable intent cho hai endpoint này. Một HTTP mới sau khi đổi nhân vật chưa đọc server có thể chọn nhân vật mới theo slot. Thưởng online còn nhiều giờ tích luỹ có thể nhận tiếp bằng request mới; E58 không bổ sung biên nhận chống phát lại xuyên HTTP. Hai điểm này cần audit riêng, không coi kiểm thử một giờ là chứng minh chống mọi lost-ACK.

E09 authority/combat/death/reward và kiểm thử chơi thật toàn tuyến còn mở, preview vẫn tắt. Không tuyên bố goal hoàn tất; tiếp tục audit writer còn lại, ưu tiên mất/nhân bản tài sản.
