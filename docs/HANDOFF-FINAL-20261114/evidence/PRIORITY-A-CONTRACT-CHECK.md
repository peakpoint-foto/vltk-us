# Ưu tiên A — lịch hoạt động, hạn mức và catalog

Đối chiếu tĩnh ngày14/11/2026, candidate b473bdd0a18f1336b603174106e2190c41009c32 và checkpoint realm 7529c708a391ee8e88e5169cca9e1d2e81cdd480. Không sửa code hoặc dữ liệu; chưa chạy runtime để nghiệm thu A. Bằng chứng dòng/hash chi tiết: PRIORITY-A-CONTRACT-EVIDENCE.json. File realm được đọc bằng git show từ đúng commit đã pin, không lấy phần WIP hiện tại.

## Khoảng trống đã xác minh

| Mục | Source thực tế | Việc cần chốt |
|---|---|---|
| Đồng hồ và số lượt | API trả luc, homNay:{}; client đọc L.t và L.toi. [backend/src/api/lichhd.js:10](<C:/Users/Admin/.codex/worktrees/jx1-final-integration/WEB VERSION/backend/src/api/lichhd.js:10>); [src/game/huongdan.js:94](<C:/Users/Admin/.codex/worktrees/jx1-final-integration/WEB VERSION/src/game/huongdan.js:94>); [src/game/huongdan.js:150](<C:/Users/Admin/.codex/worktrees/jx1-final-integration/WEB VERSION/src/game/huongdan.js:150>) | Chọn hợp đồng chung và reader quota thật; alias trường đơn thuần vẫn không có số lượt. |
| Mảng giờ | Backend giữ chuỗi gio từDB; client dùng gio[0], gio.every và mảng12mốc. [backend/src/lich.js:27](<C:/Users/Admin/.codex/worktrees/jx1-final-integration/WEB VERSION/backend/src/lich.js:27>); [src/game/huongdan.js:134](<C:/Users/Admin/.codex/worktrees/jx1-final-integration/WEB VERSION/src/game/huongdan.js:134>) | Chuẩn hóa/kiểm mốc giờ một lần, kiểm giờ hỏng và nhiều mốc; không hiển thị ký tự đầu của chuỗi như giờ hoạt động. |
| Trạng thái đang diễn ra | dsLich suy dang từ mỗi mốc cộng10phút. [backend/src/lich.js:23](<C:/Users/Admin/.codex/worktrees/jx1-final-integration/WEB VERSION/backend/src/lich.js:23>) | Đây là cửa sổ lịch dự kiến, chưa chứng minh admission/phòng thật đang mở. Hiển thị và nút vào phải lấy cổng hoạt động thật. |
| Ranh giới ngày | Lịch dùng UTC+7; candidate VA/VD/MinhChủ/DãTẩu/đăngnhập còn ngày UTC; online/SănNhím dùng ngàyVN. [backend/src/api/vuotai.js:27](<C:/Users/Admin/.codex/worktrees/jx1-final-integration/WEB VERSION/backend/src/api/vuotai.js:27>); [backend/src/api/viemde.js:26](<C:/Users/Admin/.codex/worktrees/jx1-final-integration/WEB VERSION/backend/src/api/viemde.js:26>); [backend/src/api/thuongonline.js:25](<C:/Users/Admin/.codex/worktrees/jx1-final-integration/WEB VERSION/backend/src/api/thuongonline.js:25>) | Đồng bộ key/reset với admission thật. Không lấy ngày lịch VN để làm giả reset một quota còn chạy UTC. Việc đổi key lịch sử cần quyết định tương thích dữ liệu. |
| VA legacy và realm | Candidate đếm vuot_ai theo user+slot+ngày, limit4; realm7529 đếm pve_daily theo realm+account+ngàyVN và tăng lúc admission. [backend/src/api/vuotai.js:34](<C:/Users/Admin/.codex/worktrees/jx1-final-integration/WEB VERSION/backend/src/api/vuotai.js:34>) | Không cộng hai nguồn hoặc dùng history kết thúc thay counter admission. Khi nhập realm phải dùng đúng pve_daily và cùng policy với startVaRun/readVaRun. |
| Săn Nhím | readSnQuota hợp nhất receipt published+pending theoID, CID/ngàyVN và trạng thái quarantine/review. [backend/src/phong/sn-quota.js:21](<C:/Users/Admin/.codex/worktrees/jx1-final-integration/WEB VERSION/backend/src/phong/sn-quota.js:21>) | Không chỉ đếm room_rewards hoặc trường hero cũ; cần view từ authority đang giữ pending trong queue. Đối soát/lỗi nguồn không được biến thành0lượt. |
| DãTẩu / SátThủ | DãTẩu trả nhan/tra và giới hạn50; SátThủ có trạng thái nhiệm vụ hiện tại, không thấy hard daily cap trong handler được đọc. [backend/src/api/datau.js:59](<C:/Users/Admin/.codex/worktrees/jx1-final-integration/WEB VERSION/backend/src/api/datau.js:59>); [backend/src/api/satthu.js:30](<C:/Users/Admin/.codex/worktrees/jx1-final-integration/WEB VERSION/backend/src/api/satthu.js:30>) | Phân biệt số đã nhận/số hoàn thành; không bịa cap cho hoạt động không có cap đã xác minh. |
| Ủythác / LaHán | Backend luật chỉ uyThac:{}; Net có devUyThac qua quan-tri/uy-thac. Trong các moduleJS đã rà không có producer quota LaHán/ủy-thác thường để chứng nhận hạn mức. [backend/src/util.js:138](<C:/Users/Admin/.codex/worktrees/jx1-final-integration/WEB VERSION/backend/src/util.js:138>); [src/game/net.js:182](<C:/Users/Admin/.codex/worktrees/jx1-final-integration/WEB VERSION/src/game/net.js:182>) | Chưa chứng minh executor/reader quota cho người chơi; giữ trạng thái chưa có dữ liệu hoặc chưa mở, không dùng công cụadmin làm bằng chứng sản phẩm. |
| Catalog hoạt động / thưởng | tra-cuu.json chỉ banDo/quai/thuoc/vatPham/huongDan, không hd/thuong. UI tìm đúng hai nhóm này và L.tcv để làm mới. [src/game/huongdan.js:111](<C:/Users/Admin/.codex/worktrees/jx1-final-integration/WEB VERSION/src/game/huongdan.js:111>); [src/game/huongdan.js:95](<C:/Users/Admin/.codex/worktrees/jx1-final-integration/WEB VERSION/src/game/huongdan.js:95>) | Tìm/khôi phục nguồn sinh catalog và metadata thật, cập nhật version/ETag cùng lịch; chưa thấy generator tra-cuu trong tracked tools của candidate. |

## Nguồn realm đã pin, chưa có trên candidate

- realm-policy.periodKeyVN dùng UTC+7 và tuần bắt đầu thứHai. Chính sách được server chọn bằng REALM_ID; client không chọn realm bằng query.
- pve-runs có VA4/account/realm/ngàyVN, phí5000; pve_daily tăng cùng batch admission. readVaRun đọc lại chính counter này. Không dùng hero.va.luot của một slot làm tổng toàn tài khoản.
- weeklyStatus đọc số tuần từ nguồn đã lưu, WEEKLY={total:12,perSource:8,perRun:2,...}; không dựng tiến độ tuần từ lịch client.
- Allowed activities của checkpoint này chưa mở viem-de/sat-thu/da-tau/minh-chu/san-nhim/thuong-online/thuong-dn. Lịch có giờ hoặc bảng schema có dòng không đồng nghĩa API tham gia được phép. Không mở hoạt động chỉ để khớp màn hình.
- lichhd của realm7529 cũng còn stub homNay:{}, nên nhập realm không tự sửa ưu tiênA.

## Điều kiện kiểm A sau triển khai

1. Đổi đồng hồ client vẫn thấy thời gian máy chủ đúng; nhiều mốc giờ hợp lệ, giờ hỏng, tắt lịch và lịch rỗng được xử lý rõ.
2. Kiểm quanh00:00VN và00:00UTC; đọc lịch và admission dùng cùng ngày/reset, không cấp lại lượt ngoài chủ ý. Kiểm tuần mới00:00thứHaiVN cho cảCTC/PHLT.
3. Cùng account có hai slot, thayCID, reload và request đồng thời: quota realm không reset theo slot; replay admission không tăng/thu phí lầnhai.
4. VA đang chạy, đã kết thúc, kết thúc lỗi và mấtACK đều hiển thị đúng counter admission; không cộng thêm lịch sử kết thúc vào cùng lượt.
5. VD/hoạt động chưa được realm cho phép phải hiện đúng trạng thái đóng và lý do; không suy canEnter từ dang/bat của lịch.
6. SănNhím pending/published trùngID tính một; quarantine/review giữ trạng thái đối soát; không trả0khi đọc nguồn lỗi.
7. Online dùng thời gian đã lưu trên server và GH; DãTẩu tách nhan/tra; không bịa mẫu0/10choSátThủ/LaHán/ủy-thác.
8. Metadata hd/thuong trỏ đúng hoạt động thật; đổi catalog/GM lịch làm invalidation qua version/ETag;304không mất dữ liệu.
9. Đổi slot/CID/realm lúc request đang chờ không gắn câu trả lời cũ vào nhân vật mới. GET/read lịch không tạo run, trừ phí hoặc phát thưởng; không dùng handler mo khác để đoán quota. Bootstrap schema theo cơ chế chung của dự án.
10. Kiểm browser desktop/mobile trên candidate hai realm; chụp ảnh với quota đọc thực và đối chiếu hành vi API tham gia. Không dùng test nguồn hay ảnh local làm chứng nhận edge.

Ưu tiên chốt: chung authority/read-model với admission -> hợp đồng thời gian/quota/capability -> catalog/version -> UI. Không tạo bộ quota hoặc lịch cấp quyền thứhai trong client. Những kết quả trên là kiểm tĩnh có giới hạn, không phải ưu tiênA đã hoàn tất.
