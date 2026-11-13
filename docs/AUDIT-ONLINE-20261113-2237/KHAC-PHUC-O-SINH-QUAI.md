# Ô đi được khi sinh quái chung

Tiếp nối KHAC-PHUC-BIEN-SINH-QUAI.md. Goal active, không deploy production.

## Lỗi và ranh giới sửa

Kiểm biên ảnh chưa loại điểm có vật cản (132,6) và ô trống thuộc vùng rời đã bị GameMap loại (180,6) ở bãi 319. Test RED tạo được cả quái thường và thủ lĩnh tại đó, tiêu credit thủ lĩnh. Checkpoint `12b4506` ghi ca tái hiện.

Generator dùng chính GameMap constructor từ nguồn đã lưu để tính vùng đi được: lưới vật cản, nối tám hướng với điều kiện hai ô cạnh khi đi chéo, vùng liên thông lớn nhất hoặc các vùng `giu` được cấu hình. Thứ tự ghép ảnh/lưới base và full giống client. Đóng gói kết quả thành bitset cho 45 profile; hash cả hai nguồn bản đồ và nguồn thuật toán `src/game/map.js`. Thiếu lưới hoặc kích thước hợp lệ làm generator báo lỗi.

Server chỉ tra bitset theo tọa độ nguyên và biên ảnh đã kiểm; không chạy flood-fill/tìm đường trên request. Giải mã một lần mỗi profile dùng cache WeakMap. Đề xuất không có geometry, ngoài ảnh, ô chặn hoặc vùng bị loại bị từ chối trước cấp ID/tiêu credit. Client không gửi hoặc ghi đè được bitset của server.

## Kiểm chứng

- qc-spawn-cells: bốn nhóm đạt, đối chiếu toàn bộ 2.459.648 ô của 45 profile với GameMap; thêm biên ô chính xác, thiếu geometry, bảo toàn ID/credit, vẫn nhận thường/thủ lĩnh ở ô hợp lệ.
- qc-authority 9 nhóm, qc-permission, quaicung 6 ca, qc-storage 14 nhóm đạt trên export index Git, không chứa ba file sửa của chat khác.
- Hai reviewer code/JavaScript kiểm độc lập, không có phát hiện cần sửa.
- WebSocket/DO/D1 thật trên export: 14 dòng PASS, exit 0, đã dispose; gói owner chứa điểm ngoài ảnh/ép kiểu/ô chặn/vùng rời không tạo quái, sinh hợp lệ và ngân sách combat vẫn đạt.
- Sinh lại profile trên export giữ nguyên byte, SHA256 `5818f612c480190b2844aa2c1b2c9b4f9976a3b17949a344cb5e2a7231fad14d`.
- Bundle kiểm local từ export: 3.038.424 byte, gzip 456.925 byte, SHA256 `c59a4b8323b960b871f3cc28f4320c1e9ffcb439e01507e52cf7225559ac3e2c`. Đây là phép đo build local, chưa phải artifact phát hành hay xác nhận giới hạn production.

## Gate còn mở

Chỉ kiểm lúc QC mới sinh. Không chuyển AI/di chuyển quái sang server và không sửa/xóa quái cũ đã lưu. Khu an toàn, phạm vi spawn riêng, khoảng cách người/quái, kỹ năng/tầm đánh, vị trí nhân vật và điều kiện chuyển bãi chưa hoàn tất. Profile vẫn 45 bãi, server hiện chỉ bật QC bãi 319. Retention, cutover, tải/outage dài, secrets, manifest/build cuối và gate online giữ mở.
