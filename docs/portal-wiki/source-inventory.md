# Kiểm kê nguồn wiki

Kiểm kê từng ID trong `evidence/source-inventory.json`: 159 mục legacy, gồm 80 bản đồ, 60 quái, 15 thuốc, 1 vật phẩm, 3 hướng dẫn.

## Nguồn đã xác minh trong đợt đầu

- `assets/data/thuoc.json`: tên thuốc; không sử dụng mọi mô tả hoặc diễn giải thời gian hồi của bản PC.
- `backend/src/thuoc-heal.json`: thông số được `backend/src/drink.js` import.
- `backend/src/drink.js`: máy chủ cộng `pair[0] * pair[1]` vào HP/MP và giới hạn theo chỉ số tối đa; thể lực chưa có authoritative state để tiêu thụ.

15 thuốc HP/MP được đưa vào catalog verified. Thuốc thể lực `potion:16` được ghi vào review. Không thêm giá bán, NPC bán, khả năng hồi sinh hoặc thời gian tác dụng khi chưa đối chiếu consumer tương ứng.

Hash toàn bộ ba file nguồn và thời điểm xác minh ở `tools/wiki/source-manifest.json`. Build yêu cầu đủ cả ba nguồn đúng hash; thay đổi hoặc mất nguồn làm build thất bại. Catalog public loại manifest và danh sách review. Icon đang để rỗng đến khi xác minh asset public; không gán URL chỉ dựa vào tên trong dữ liệu client.

## Phần tiếp tục đối chiếu

144 mục legacy còn lại có trạng thái needs-review theo từng ID. `ten-ban-do.json`, `zone-hop-le.json`, `item-catalog.json`, dữ liệu quái và drops là ứng viên cần truy vết runtime; việc tồn tại file hoặc có tên trong legacy không chứng minh đúng bản đang chạy. Chưa có trang wiki public cho các mục này.

Điều kiện mở rộng mỗi nhóm: xác định consumer thực, chọn trường công khai, đối chiếu ID và quan hệ, khóa hash nguồn, chạy kiểm thử tương thích client và ghi bằng chứng. Không nâng trạng thái hàng loạt để ép đủ số trang.
