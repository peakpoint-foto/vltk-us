# Bước tiền đề cho sổ máu Tống Kim

Đối chiếu sau signed revive: backend tự tickBotTK nhưng goiPTK vẫn cấp chu cho client đầu tiên; client tiếp tục chạy não bot và gửi vị trí/đòn thay bot. Vị trí ph.vt còn nhận tên bất kỳ từ tkh. Socket đọc lại hàng D1 mỗi tin nhưng chưa giữ trạng thái chết/epoch cho admission; RAM timer có thể làm actor chết trong D1 được đánh lại. Client danhNguoi gửi src trong khi backend kiểm ref, và tkTrungNguoi bỏ mã skill thành chuỗi rỗng. Những đường này phải đóng trước khi ghi sát thương vào D1 để không bền hóa đòn giả/đòn trùng.

Phase này:

1. RED actual TONGKIM + actual socket refresh: actor chết/thiếu snapshot/CID hoặc epoch cũ không sửa HP/status/position/score; mã chiêu thực phải được học, không fallback src không hợp lệ thành đòn thường.
2. Snapshot TK riêng đọc từ hàng nhân vật đã xác thực trong vaoWS/dungBaiWS: CID/ver/epoch/zone/HP/dead và vị trí canonical. Monotonic projection giữ snapshot mới, không dùng presentation presence làm quyền AI. Đòn tkn/tkd cần frame của World hiện tại. D1 snapshot chưa thay transaction cross-store hoặc durable actor ledger.
3. Worker snapshot không cấp chủ bot cho client; không nhận tkh do client điều khiển vị trí. Các bot vẫn dùng đường server hiện có. D1 actor snapshot là nguồn vị trí người, life checks loại mục tiêu đã chết khỏi chọn bot. Không dùng tọa độ spawn làm tầm đánh mới.
4. Client gửi frame và ref từ actual skill ở cả tkn/tkd; không gửi đòn thay bot/NPC trong Worker mode. Gateway Net.server giữ protocol riêng. Kiểm hai kết nối workerd thật và game browser, ảnh cùng build; hồi quy bot/relay/revive.
5. Review, commit explicit file trên nhánh hiện tại và bàn giao có ảnh. Staging final session giữ quyền deploy; goal vẫn active.

Sau phase còn bắt buộc: unified HP/death D1/room, server status/crit/cast/MP/cooldown/range, shared attack budget/receipt/durable scores, signed TK run/entry/exit/traps, AI terrain/clock/durability, client prediction/reconciliation hoàn chỉnh và tải/Assets/edge/vận hành. Không coi loại chủ client là hoàn tất mô hình combat hoặc quyền bot.
