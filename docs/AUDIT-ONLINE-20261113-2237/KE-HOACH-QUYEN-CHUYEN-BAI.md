# F26 — quyền chuyển bãi từ ý định tới world

Tiếp nối3430caf; giữ đầy đủ bước2b/3 trong thiết kế. Không chốt phase chỉ vì có helper hay một handler xanh. Không deploy staging, luồng kia phụ trách. Main hiện có một hunk NPC luck của luồng khác: giữ nguyên, tách adapter ở module mới và chỉ gắn các điểm gọi cần thiết sau khi chốt server contract.

## Luồng cần hoàn tất

1. Lập catalog từ map/metadata/revive/PLD/TK và NPC Xa phu thật, có hash; phân biệt cổng trong/ngoài cùng map với chuyển bản đồ. Server chọn landing đi được, không nhận x/y. Bãi farm theo lo/thieuCap, bờ Bắc chiThuyen không đi thẳng qua Xa phu. TOWN/FARM theo consumer hiện tại, không bịa thêm phí hay điều kiện đã ghé thăm mà client hiện không lưu.
2. Đồng bộ các API chuyển bãi trước chặn pulse. Phong Lăng Độ hiện trả di nhưng chỉ ghi tiền/trip, không viTri/srv.vt; cần CAS UID/slot/id/ver, origin+ben+trip checks và landing cùng mutation. Private/serverTransfer còn lại đã có từF16/F19 nhưng vẫn kiểm matrix caller. Các recovery phải phân biệt paid trip hợp lệ với state lỗi, không cấp điểm/tiền/thưởng từ client.
3. Ý định Xa phu/return/phù có ownerCID và replay cursor server đăng ký; giữ kết quả chưa biết khi mất response, không trừ phù/phí hoặc teleport lặp. Tiền/vật phẩm, return point và vị trí trong cùng CAS. Return point do server chụp, không dùng hero.diemCu client. Cấm sai bãi/private/chiThuyen/thiếu cấp/xaNPC/dead theo luật tương ứng.
4. Adapter client giữ dự đoán nhưng chỉ dựng vị trí/bãi đã được server xác nhận; xử lý initial/samezone reload, Xa phu/phù/return/TK signup/revive và các API phòng đã cấp phép, giữ pending drinks và output canonical. Không bỏ các đường hợp lệ khi bật guard. Giữ hunk NPC/main khác nguyên trạng.
5. Nhip cấm mọi đổi bãi chưa qua server commit, trước source/loot. API/helper đơn lẻ hoặc guard làm hỏng gameplay không được coi hoàn tất. RAW PoC và actual client/World/Net trên native, nhiều tài khoản, tranh CAS/packet replay/restart/rollback; kiểm đúng artifact cuối và tải100 vẫn target60vòng1Hz.
6. Canonical ACKrace đã chứng minh baseline còn mở phải được nối theo CID/version khi trả inventory/health/ACK qua boundary; không đánh tráo counter source với projection. Review code/JS/SQL, hand-off/hash/rollback rồi commit toàn phase khi các luồng đã nối. Mục AI/skill/alive/range/vận hành khác vẫn là scope goal còn lại.

## Bước đầu có bằng chứng

PLD.di/ve/cap/huy/chet trả destination nhưng chưa ghi hai view vị trí. di/ve kiểm gần tọa độ bến nhưng không so zone nên có thể đứng bãi khác cùng tọa độ. Đây là dependency thực của việc khóa raw zone hop, không phải lý do bỏ gate chuyển bãi. Bắt đầu bằng RED và sửa các nhánh này, sau đó tiếp tục catalog/API/client/guard; không ghi F26 hoàn tất từ riêng PLD.
