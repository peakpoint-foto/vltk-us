# Kiểm ô sinh quái chung

Mục tiêu: đề xuất QC chỉ được nhận trên ô mà GameMap của client coi là đi được, vẫn giữ server làm bên chấp nhận cuối cùng. Không chuyển AI hoặc vị trí nhân vật trong phase này.

- [ ] RED: bãi 319 có vật cản tại (132,6) và ô trống thuộc vùng bị loại tại (180,6); cả hai đang lọt kiểm biên ảnh. Thử cả thường/thủ lĩnh và bảo toàn ID/credit.
- [ ] Generator dùng GameMap constructor của nguồn đã lưu, cùng thứ tự ghép base/full; đóng gói bitset ô đi được cho 45 profile, hash thêm nguồn thuật toán. Không đưa tìm đường hoặc flood-fill vào xử lý request.
- [ ] Helper server kiểm tọa độ và tra bitset, giải mã có cache theo profile; không tin vật cản/vùng client gửi. Giữ giới hạn biên ảnh và các quyền hiện có.
- [ ] Kiểm bit từng ô trên 45 profile với GameMap, thử đường WebSocket thật và hồi quy lưu bền/thưởng. Các fixture cũ chỉ đổi nếu nằm trên ô không hợp lệ.
- [ ] Review code/JavaScript, export index không chứa sửa của chat khác, kiểm lại và commit trên nhánh audit riêng.

Giới hạn: khu an toàn, vùng spawn dành riêng, tầm đánh, đường đi sau sinh, vị trí nhân vật, điều kiện chuyển bãi, dữ liệu quái cũ và gate production vẫn mở. Không xóa quái/receipt cũ hoặc bật online.
