# Bàn giao Dã Tẩu và NPC có chức năng — 14/11/2026

Bản đã phát hành: commit **d9fcd33**, nhánh **phase/server1-map-npc-drop**, staging **f0e8c5d0-5a55-4dce-8ccc-88c8f459e57e**. URL: https://vltk-web-staging.khoa-vnd92.workers.dev/play. RED f5504dc ghi nhận thiếu bộ lọc/adapter và hợp đồng nhận nhiệm vụ. Production chưa cập nhật. Worktree: E:/ALL JX/NEWEST/.codex-worktrees/server1-map-npc-drop.

## Hành vi đã sửa

Dã Tẩu ở Ba Lăng53 và Biện Kinh37 có handler seasonnpc.lua, nhưng cloud trả ds/goiY trong khi client chỉ mở say/talk. Staging cũng chưa có da_tau/da_tau_thuong: truy vấn sqlite_master trước sửa trả rỗng. Đã thêm adapter mở khung chọn native, nhận nhiệm vụ, xem món/hệ cần giao, giao vật phẩm và hủy. Nhiệm vụ lưu trên D1; lần vào game đọc lại yên lặng để khôi phục bảng nhiệm vụ. Phản hồi/callback giữ đúng nhân vật và thứ tự yêu cầu, không áp hội thoại cũ sang ô nhân vật khác.

Chỉ mở **nhóm1 mua/giao vật phẩm**, gồm35mẫu đã có trong nguồn. Manifest backend/src/da-tau-delivery.json giữ k+s của assets/data/da-tau.json; Lua server1 script/task/newtask/tasklink/tasklink_head.lua đoạn296–309 kiểm GoodsFive cùng danh tính món. Gợi ý và nhật ký hiện rõ hệ; giao sai món hoặc sai hệ bị từ chối. Các nhóm2–6 chưa có bộ kiểm hoàn thành đủ trên web nên không đưa vào gợi ý/nhận mới. Không phát triển thêm tuyến cốt truyện.

Giữ khoảng link theo cấp, trọng số nhóm1, một nhiệm vụ đang nhận và trần50lượt nhận/ngày UTC của web hiện tại. Nhiệm vụ đã hủy có trạng thái3, vẫn tính giới hạn và không nhận lại cùng id trong ngày. Đây là giới hạn trên; không bảo đảm có50mẫu giao được. Nhóm1 không có trọng số ở link15–20: cấp100 trở lên hiện không có gợi ý nhóm này, menu báo rõ. Chưa tái tạo đầy đủ vòng nhiệm vụ PC cho mọi cấp; không tự đặt link thấp để lấp khoảng trống.

Mã/tên/link lấy từ danh mục máy chủ, không tin tên hay cấp link tự khai. Tự nhận qua /api/tu-lam dùng cùng receiver để giữ điều kiện nhóm1, một nhiệm vụ và giới hạn ngày. Giao nhiệm vụ phải có món thật trong túi. Trừ món, chuyển trạng thái, cập nhật nhân vật và ghi sổ thưởng trong một giao dịch có khóa phiên bản; lỗi ở bất kỳ bước nào hoàn tác cả lô. Đúng một lượt thắng khi gửi trả song song. Thưởng dùng khóa ms cho vật/mốc và qk cho vòng, cấp UID/ô túi bằng nhanMon để không trùng trang bị/rương. Túi thiếu chỗ không mất món giao. Bảng thưởng cũ và công thức EXP/tiền web được giữ; chưa khẳng định tỉ lệ/thưởng Dã Tẩu trùng hoàn toàn PC.

## NPC toàn bộ map

Bộ lọc src/game/npc-functions.js chạy khi dựng zoneNpcs. Giữ tiếp dẫn môn phái, cửa hàng, dịch chuyển, rương, dịch vụ/sự kiện đã nối handler và các NPC thuộc chuỗi đang có. Đồ thị hội thoại chỉ được tính có chức năng khi từ entry đi tới Sale hoặc hàm thực thi đã hỗ trợ; lời chào, nhánh không tới được, hàm chưa nối và vòng thoại không có tác dụng đều bị ẩn. Các NPC sự kiện chỉ có câu chào cũng không được coi là dịch vụ.

Sau khi áp các bổ sung runtime như Lễ quan: **179 điểm NPC giữ /106điểm ẩn trên14mã map có dữ liệu NPC**. Phép đếm bản JSON chưa áp runtime là177/108, không dùng số đó cho kết quả cuối. Chi tiết từng tên bị ẩn: docs/CHUAN-HOA/npc-function-audit.json.

| Map | Giữ | Ẩn |
| --- | ---: | ---: |
| 37 | 41 | 48 |
| 53 | 33 | 46 |
| 242 | 2 | 0 |
| 325 | 6 | 0 |
| 336 | 6 | 0 |
| 337 | 1 | 0 |
| 1 | 12 | 4 |
| 11 | 10 | 2 |
| 78 | 23 | 5 |
| 80 | 9 | 1 |
| 100 | 8 | 0 |
| 162 | 9 | 0 |
| 176 | 18 | 0 |
| 464 | 1 | 0 |
| Tổng | 179 | 106 |

Chỉ ẩn lúc dựng game, không xóa điểm/script khỏi dữ liệu nguồn.32rương chứa đồ được ghép riêng vẫn giữ; mộc nhân và quái không qua bộ lọc này. Các map không có NPC nguồn vẫn không có NPC; NPC sinh riêng trong Tống Kim/Phong Hỏa giữ luồng hoạt động hiện có. Khi bổ sung chức năng mới: nối handler thực thi và thêm nhận diện trong npc-functions.js nếu cần, rồi chạy kiểm tra/audit lại. Không dùng có script hay có lời chào làm điều kiện khôi phục.

## Cơ sở dữ liệu và tái tạo

backend/src/da-tau-schema.js tạo hai bảng nhiệm vụ/sổ thưởng và index owner-day theo cách IF NOT EXISTS, qua DB gốc khi người chơi gọi API. Không xóa/đổi dữ liệu nhân vật thật, không migration server1. Cache khởi tạo xóa khi DDL lỗi để lần sau thử lại. API vẫn cần phiên đăng nhập. Các truy vấn mục tiêu đều gắn user/slot; bảng nhiệm vụ là nguồn trạng thái, dtc phía trình duyệt chỉ là dữ liệu hiển thị.

Tái tạo manifest: node tools/chuan-hoa/da-tau-delivery.mjs; kiểm bằng --kiem. Công cụ đối chiếu đủ35mã/key với danh mục backend hiện có trước khi công bố. Bộ lọc không có bước sửa mapnpcs/npc-them. Tạo lại audit/ảnh bằng node --import ./backend/test/register.mjs tools/kiem/npc-functions.mjs với server-offline ở localhost3017; công cụ từ chối host ngoài localhost. Fixture chỉ dùng KiemThu, không chạy vào tài khoản người dùng.

## Bằng chứng kiểm tra

57script backend đang có trong danh sách tổng đã đạt, gồm chuanhoa60kiểm nội bộ. Danh sách tổng còn46file test thiếu; hai baseline phong/smoke lịch sử chưa đối chiếu thành công. Không tuyên bố toàn bộ runner xanh.

Các kiểm tra mới: npc-functions duyệt14map và đồ thị có vòng/nhánh chết/hàm thiếu; da-tau-ui chạy chính helper main để kiểm đổi nhân vật và callback cũ; da-tau-api kiểm nhận/lưu, tên/link giả, sai hệ, thiếu vật, túi đầy, UID nhiều kho, hủy, ô khác, trần50 gồm lượt hủy và producer tự nhận. Cố ý làm lỗi INSERT sổ thưởng trả500 rồi kiểm món/trạng thái còn nguyên; dòng log test-reward-log-failed là ca fault injection. Hai lần trả song song chỉ một200, lần kia409. Reviewer độc lập duyệt code và phần thưởng, không còn phát hiện cần sửa.

Chromium fullgame: World.clickNpc với vị trí fixture gần NPC, update thật gọi hội thoại; bấm nút native nhận/hủy ở53/37, kiểm D1 và tải lại vào game vẫn có nhiệm vụ mà không tự bật cửa sổ. Hai map runtime không còn NPC ngoài bộ nhận diện chức năng, audit toàn14map; không pageerror. Đây là đến gần có điều khiển và clickNpc của engine, chưa chứng minh đường đi tự nhiên từ mọi cửa thành hay thao tác nhấp ảnh NPC bằng tọa độ chuột. Ảnh: docs/CHUAN-HOA/da-tau-53.png và da-tau-37.png.

Chạy lại fullgame Ba Lăng:16thú+5dummy, Hươu đốm42 cấp4 chếtHP0 sau các hit kiểm soát; người HP0 actdie, hộp trọng thương và clickOK hồi sinh về53HP21; không pageerror. Bản sửa NaN vẫn giữ nguyên.

## Deploy, kiểm tra sau phát hành và khôi phục

Deploy3asset, Worker khởi động10ms. Remote main423466byte, npc-functions2351byte, da-tau-ui1536byte và maplist180632byte HTTP200/khớp byte local; HEAD/play200. POST/da-tau chưa đăng nhập401. Lần kiểm API đầu bị đóng socket, lần gọi mới với kết nối riêng trả401. Chưa dùng tài khoản thật đăng nhập staging trong lượt kiểm; giao diện+API được ghép với Worker/D1 local trong bộ Chromium. Người đang mở game nên Ctrl+F5 để tải main mới.

Phiên bản trước là8e301101-7e15-4ea9-a713-c62f5f402175. **Không rollback nguyên Worker cũ sau khi đã có bảng Dã Tẩu**: handler tra cũ chưa kiểm vật phẩm, trong khi trước đây bảng chưa tồn tại. Nếu cần rút giao diện, dựng một bản deploy mới khôi phục phần frontend trước phase nhưng giữ backend datau/tulam/schema/manifest đã sửa an toàn. Giữ nguyên bảng và lịch sử nhiệm vụ; không xóa task hay sổ thưởng. Các lệnh rollback ở mục phase cũ trong tài liệu tổng chỉ là lịch sử, cần áp giới hạn mới này.

Tiếp tục goal: ưu tiên map luyện gọn, đúng cấp/hệ/quái/droprate và NPC hỗ trợ người chơi. Hệ món rơi cần danh tính quái do máy chủ nắm; chưa truyền thẳng hệ do client tự khai vào bộ sinh đồ. SetRevPos của rương và các dịch vụ thành còn thiếu tiếp tục được rà, không mở rộng chuỗi nhiệm vụ đã kết thúc.
