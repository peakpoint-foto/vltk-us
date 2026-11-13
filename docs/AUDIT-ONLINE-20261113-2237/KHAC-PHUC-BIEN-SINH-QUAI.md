# Biên ảnh cho đề xuất sinh quái chung

Phạm vi: QC mới sinh qua `qcSinh`. Không deploy production; goal và các gate còn lại vẫn mở.

## Lỗi và sửa

Ca RED cho chủ bãi gửi tọa độ `[-1,100]`: máy chủ tạo cả quái thường lẫn thủ lĩnh khi có credit. Kiểm cũ chỉ yêu cầu hữu hạn và trị tuyệt đối không quá một triệu, đồng thời ép chuỗi/null/boolean thành số.

Máy chủ nay chỉ nhận hai số nguyên an toàn, `0 <= x < width`, `0 <= y < height`. Không ép kiểu, chặn biên hay dịch điểm để biến đề xuất sai thành hợp lệ. Kiểm trước cấp ID, thay đổi danh sách hoặc tiêu credit thủ lĩnh; điểm được nhận giữ nguyên giá trị.

Generator lấy kích thước ảnh cho 45 profile từ `assets/web/map/map.json`, ghi đè ảnh bằng `assets/web/map/full/index.json` cùng thứ tự `mergeFullMaps` của client. Cả hai nguồn có SHA256 trong profile. Bãi 319 là 2688 × 2688; các bãi dùng ảnh client đầy đủ có kích thước riêng. Generator báo lỗi nếu thiếu kích thước hợp lệ. Full index đã được đưa vào Git để checkout có đủ đầu vào tái sinh profile.

## Kiểm chứng

- RED: hai nhóm lỗi trong qc-authority, gồm tái hiện điểm âm và thiếu hash/bounds nguồn phụ. Checkpoint `cd75abe`.
- GREEN: qc-authority 9 nhóm; kiểm điểm âm, biên trên, điểm xa, chuỗi, null, boolean, số lẻ; kiểm giữ ID/credit; kiểm điểm trong biên và đối chiếu 45 profile với hai nguồn.
- Hồi quy qc-permission, quaicung 6 ca và qc-storage 14 nhóm đạt.
- Hai reviewer code/JavaScript không có phát hiện cần sửa.
- Kiểm độc lập trên bản export index Git: bốn bộ trên exit 0; runtime WebSocket/DO/D1 thật 14 dòng PASS, exit 0, đã dispose. Các nguồn sửa song song ở nhip.js/npc-luck.js/main.js không đi vào export. Lần chạy đầu export thiếu hai test cũ đang bị ignore; đã đưa chúng vào index, export lại và chạy đủ bốn bộ exit 0.
- Sinh lại profile trên export không đổi byte: SHA256 `77daaa54c46a8e8e5241277ef22cab8d7036705768988c9df4f6513d1a60f936`.

## Chưa đóng

Đây là biên ảnh, chưa xác minh ô đi được, thành phần liên thông, khu an toàn hoặc vùng sinh quái. Tọa độ `[0,0]` trong ảnh vẫn hợp lệ ở lớp này dù có thể bị vật cản. Quái cũ đã lưu không được di chuyển hay xóa bởi thay đổi này. AI/vị trí di chuyển quái, tầm đánh, vị trí nhân vật và điều kiện chuyển bãi vẫn cần quyền quyết định của server. Không dùng kết quả này để đóng F10 hoặc các gate online/retention/cutover.
