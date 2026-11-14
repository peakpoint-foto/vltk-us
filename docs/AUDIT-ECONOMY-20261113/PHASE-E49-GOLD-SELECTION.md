# E49 — Ngăn nâng nhầm trang bị vàng và mất tài sản

Nhánh audit/online-economy-replay, baseline c7084f0. RED31ba540:9ca thực thi qua handler/schema thật đều lỗi. Phase local, chưa deploy production.

## Lỗi đã xác nhận

npcvang.js ép UID bằng Number(body.u)|0. Packet UID4294967297 bị đổi thành1; nếu túi có phôi UID1 thì nâng và tiêu món đó cùng vật liệu/phí dù packet không chọn nó. Nếu món thật có UID4294967297, server lại không tìm được món. Fraction/string UID và recipe ID cũng bị ép sang giá trị khác. Hai luồng bị ảnh hưởng là Truyền Thuyết HKMP→Vô Danh và Vô Song Vô Danh→Càn Khôn/Càn Khôn→Vô Song.

Trong retry do CAS, phôi có thể giữ cùng UID nhưng đã đổi thuộc tính bởi writer khác. Handler cũ đọc lại phôi đó rồi tiêu nó; UID một mình không giữ nguyên lựa chọn ban đầu. Stack trang bị n>1 cũng bị splice toàn stack cho một output.

## Bản sửa

Slot dùng raw integer. UID và catalog ID nâng/chế cần raw positive safe integer; không còn cắt32bit hoặc nhận fraction/string. Tìm phôi theo exact numeric UID. ID nguyên hợp lệ về kiểu nhưng không có trong catalog vẫn bị từ chối409; sai kiểu/miền giá trị trả400. Không mở rộng catalog để đáp ứng packet lạ.

Phôi phải có đúng n=1. requestMemo ghim u/n và toàn bộ itemData đã chuẩn hóa, gồm thuộc tính và metadata, qua những lần thử của cùng request. Nếu phôi thay đổi, trả409 trước khi tiêu tài sản. Reorder túi hoặc cập nhật vàng độc lập không đổi identity phôi và vẫn retry hợp lệ. Pin bỏ qua tọa độ ô vì placement không phải identity vật phẩm.

Giữ nguyên recipe, cách roll và phí trong do-vang.json: HKMP10mảnh+5HT10; Vô Danh50mảnh+100KýThạch; Càn Khôn100.000.000lượng+3LiênHoa+1NhấtThạch; Vô Song200.000.000lượng+1BànCổ. Client hiện lấy UID/ID số trực tiếp từ menu; không cần đổi callbacks cho bản sửa này.

## Kiểm chứng

- 12/12 strict selection: hai NPC chặn UID alias, nhận UID thật trên32bit, reject malformed/stacked, giữ metadata phôi qua CAS, cho retry valid khi gold+77 và reorder. Có thêm catalog ID sai cho cả chế/nâng và bước Càn Khôn→Vô Song.
- 35/35 NPC asset regression: capacity, nguyên liệu, stack, metadata, CID replacement, write failure và concurrency vẫn đạt.
- 39/39 Worker/auth/D1 runtime: bổ sung hai NPC chặn wrong-UID mà giữ nguyên món/vật liệu/vàng; request UID thật4294967297 nâng đúng món với đúng phí và output có roll. Fraction/string bị từ chối. Runtime dùng production Worker/handler, không TEST_MODE hoặc service production.
- JS reviewer tự chạy12selection/39runtime, trước đó35asset regression; duyệt và diff whitespace đạt. Logs current-e49-*; RED log giữ nguyên.

## Handoff và việc còn mở

Pin chỉ giữ lựa chọn trong cùng request/CAS retry. npc-vang chưa có operation receipt/outbox cho lost ACK và chưa ghim expected CID của một tab cũ qua các request. UID output có thể tái sử dụng; không được coi E49 là chống mọi replay. Roll qua retry cũng cần memo hóa khi bổ sung receipt. Các việc này tiếp tục theo hợp đồng E46/E48; không đánh dấu đóng từ bản sửa numeric/selection.

E09 vẫn OPEN: probe map19/template11/cấp30 tiếp tục nhận195EXP+118lượng không có actor/hit evidence; case319không tái hiện. Không deploy hoặc bật combat preview.

Đã đọc thêm nguồn native trước khi ưu tiên sửa E49: CalcDamage tại0x809e790,2693byte, SHA25642aa32f6e00d4efe09ffc696abdc46f750c06ba7152b1f7e9b61fb4447f06caa. DWARF xác nhận tham số nAttacker/nMin/nMax/nType/bIsMelee/pCALCDamage_Param/nRealDamage/nDoHurt/bStateHurt; hàm còn xử lý static/dynamic magic shield, phản đòn, kháng, mana và death contribution. Chưa triển khai công thức rút gọn hoặc tuyên bố đã chứng minh toàn bộ các nhánh. Tiếp tục kiểm những nhánh này trước khi nối B7 vào executor đầy đủ.
