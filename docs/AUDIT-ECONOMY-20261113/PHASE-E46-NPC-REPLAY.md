# E46 — gửi trùng thao tác Kim Hoàng và Sát Thủ

Nhánh audit/online-economy-replay. Baseline9dbeac9, checkpoint ba lỗi thực tế79d45ab, checkpoint hợp đồng operation dcb4dcd. Bản sửa hiện được kiểm trong worktree và môi trường cô lập. Bản production ghi trong HANDOFF-DEPLOY.md vẫn là bản triển khai của phase trước.

## Kết quả

Menu cấp một token HMAC dùng SESSION_KEY, gắn raw CID, loại NPC, UUID của thao tác, số revision NPC và hash dữ liệu túi. Sát Thủ còn gắn nhiệm vụ/cấp. Hash giữ UID, số lượng và metadata món, bỏ tọa độ trong túi. Revision riêng tăng khi thao tác NPC commit. Nhịp online đổi vị trí/HP hoặc version hàng nhân vật vẫn cho phép dùng menu còn phù hợp.

Mutation yêu cầu CID và token đã cấp. Server kiểm chữ ký, intent, revision và trạng thái được chọn. Toàn bộ tài sản/nhiệm vụ cùng receipt được lưu qua batch CID/version guard hiện hữu. Chỉ sau commit mới trả ACK. Receipt giữ outcome gọn, tối đa8entry cùng revision tăng. Replay trả ACK của thao tác đã lưu và nhân vật canonical hiện tại. Token đã bị loại khỏi cửa sổ receipt có revision cũ nên bị từ chối, không đăng ký lại. Replay không điều hướng tới bãi của một nhiệm vụ cũ.

Ba lỗi đã tái hiện ở RED nay đều qua kiểm tra mặc định. Gửi lại upgrade không nâng tiếp output mang UID tái sử dụng. Gửi lại nộp Sát Thủ không nhận nhiệm vụ mới. Lệnh hủy đã commit gửi lại sau khi nhận nhiệm vụ khác giữ nguyên nhiệm vụ mới. Dùng cùng token cho intent khác trả409.

## Client và phục hồi

Callback menu giữ token của menu đã hiển thị. Callback/response kiểm hero, world và slot đã khởi tạo request để tránh áp dụng kết quả của nhân vật A sang nhân vật B. Phát hiện này được tái hiện bằng production functions trong VM và sửa trước chốt phase.

Net.satThu và Net.npcKimHoang dùng sessionStorage để giữ nguyên packet trước khi gửi. Queue theo tài khoản/slot/NPC điều phối các request trong một tab. Khi mở lại menu hoặc reload, packet cũ được gửi đối soát trước khi lấy menu mới. Chỉ ACK đúng CID/UUID mới xóa intent. Lỗi mạng/500 giữ pending. Lỗi400/409 xác định bị từ chối được báo cho caller và bỏ pending để có thể mở menu mới. Không ghi được pending thì dừng trước gửi. Không xóa được sau ACK thì lần mở tiếp theo đối soát lại bằng receipt.

Queue kiểm cả object phiên và tên tài khoản trước khi chạy, trước send và sau await. Đổi tài khoản giữ intent của tài khoản cũ. Review đã tái hiện trường hợp cùng Net đổi account trước microtask hoặc trong khi request đang chờ. Ba regression tương ứng đã thấy RED rồi GREEN. Nhánh gateway native giữ packet hiện hữu.

## Kiểm chứng và giới hạn

- npc-remaining-conservation.mjs hiện38/38, gồm35ca E45 và3ca replay đã đưa vào lệnh chạy mặc định. Fixture dùng quote thật từ helper, handler và schema SQLite hiện hữu.
- npc-operation.mjs4/4 kiểm chữ ký/CID/NPC/hash, receipt và canonical snapshot, giới hạn8/retirement, dữ liệu lỗi. Vị trí/HP và row version thay đổi đơn thuần không làm vô hiệu menu.
- npc-request.mjs11/11 kiểm ghi intent trước gửi, đúng ACK, quota, mất phản hồi/reload, native packet, account isolation và đổi phiên cùng Net trước/during send.
- npc-client-owner.mjs9/9 trích production functions, kiểm đổi hero/world/slot, callback menu cũ và token đã capture. Đây là kiểm controller, không bao phủ render toàn game.
- npc-assets-runtime.mjs24/24 qua Worker/auth/workerd/D1 thật cục bộ. Có dừng/tạo workerd trên cùng đĩa, replay giữ đúng item/materials/receipt, intent khác bị từ chối và replay task không nhận mới.
- npc-replay-browser.py3/3 dùng Chromium, production Net/outbox/Worker/auth/D1. route.fetch nhận200 cùng ACK đã commit trước route.abort. Sau reload, bắt request gửi lại và so exact body/CID/token, bắt ACK replayed=true, kiểm storage1→0 và dữ liệu không đổi. Ca mất request trước Worker chứng minh intent chưa commit vẫn được giao đúng một lần sau reload.
- Browser fixture chỉ ở loopback8797. Kiểm cleanup có timeout và xác nhận listener đã đóng. Review Python sửa khoảng trống bằng chứng replay và cleanup trước khi duyệt. Browser uống thuốc5ca vẫn đạt sau khi thêm import Net mới.
- Hồi quy NPC35, inventory26, activity16, drink replay12, shared-world16 đạt. JS reviewer duyệt sau sửa owner/account race. Python reviewer duyệt fixture cuối.

Lệnh kiểm từ gốc worktree dùng node --import ./backend/test/register.mjs cho các test backend. Hai test client chạy trực tiếp bằng node. Browser chạy từ backend/test với with_server.py, server node --import ./register.mjs npc-replay-browser-server.mjs, port8797, client python npc-replay-browser.py. Log current-e46-* giữ kết quả.

Client/server cần phát hành cùng hợp đồng mới. Tab cũ gửi mutation thiếu token nhận409 và cần mở lại client/menu. SESSION_KEY đổi làm token cũ hết hiệu lực, sau đó menu mới trả snapshot canonical. Các thao tác túi/nhiệm vụ khác có thể làm menu cũ cần mở lại. sessionStorage giới hạn phục hồi trong cùng phiên tab, không hứa chuyển pending giữa thiết bị hoặc phiên trình duyệt mới.

## Tiếp tục goal

E09 vẫn OPEN. Probe sau sửa vẫn cho map19/template11/cấp30 không actor/hit evidence nhận195EXP+118lượng. Map319/template588/cấp200 không tái hiện. Protocol NPC bảo vệ việc chuyển thưởng và request replay. Quyền xác nhận boss chết, nguồn EXP/drop, AI/lifecycle, full gameplay và balance vẫn phải tiếp tục theo kế hoạch PvE. Gửi trùng các writer NPC khác cũng cần đối chiếu từng tuyến.
