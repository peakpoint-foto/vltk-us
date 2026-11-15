# Bàn giao điểm hồi sinh tại rương thành — 14/11/2026

Bản phát hành: commit **9d5933a**, nhánh **phase/server1-map-npc-drop**, staging **e381c23c-044e-4d65-adee-b38584b387a2**. URL: https://vltk-web-staging.khoa-vnd92.workers.dev/play. RED ad7bb2a chứng minh API mở kho chưa có (501) và thiếu chọn điểm hồi sinh theo ID. Production chưa cập nhật; không sửa tài khoản thật hoặc dữ liệu server1.

## Kết quả

Mở một trong32rương thành đã công bố sẽ ghi đúng cặp bản đồ/ID hồi sinh của rương vào nhân vật trên máy chủ. Khi trọng thương và bấm Về thành dưỡng sức, nhân vật về thành đã đăng ký và đúng điểm đó, thay vì luôn về Ba Lăng hoặc chọn ngẫu nhiên tất cả điểm trong thành. Điểm0 hợp lệ, không bị coi là thiếu dữ liệu. Điểm đã đăng ký ưu tiên hơn thành mua/bán của Trợ Thủ khi chết.

| Thành/thôn | Map | Rương | ID hồi sinh |
| --- | ---: | ---: | --- |
| Phượng Tường | 1 | 5 | 0,1,2,3,4 |
| Thành Đô | 11 | 5 | 5,6,7,8,9 |
| Biện Kinh | 37 | 4 | 23,24,25,26 |
| Ba Lăng | 53 | 1 | 19 |
| Tương Dương | 78 | 5 | 29,30,31,32,33 |
| Dương Châu | 80 | 5 | 34,35,36,37,38 |
| Chu Tiên | 100 | 2 | 45,46 |
| Đại Lý | 162 | 2 | 63,64 |
| Lâm An | 176 | 3 | 67,68,69 |

Rương Tống Kim/Phong Hỏa giữ luồng kho riêng; không bị API thành từ chối vì thiếu script, và không ghi điểm thành trong chiến trường. Các nhánh hồi sinh riêng của thuyền, Vượt Ải, Viêm Đế, Phong Hỏa và Tống Kim vẫn được xử lý trước nhánh hồi sinh thành. Không thay hình học, số quái, bảng rơi hoặc chuỗi nhiệm vụ.

## Nguồn và cách đối chiếu

Chạy main Lua thật của từng rương trong assets/data/vat-ban-do.json: thứ tự chính xác OpenBox() rồi SetRevPos(id), đúng một tham số. Đối chiếu ID và tọa độ với settings/revivepos.ini của server1 và dữ liệu client revive.json. Cặp map/id phải được giữ cùng nhau: ID không phải khóa toàn cục; trong INI có ID trùng ở map khác.

ELF server1 jx_linux_y SHA256 0d819ed0b8f96a7e471ce1ef6d05a4513d7b2a31145abced76443105d230d900: registry SetRevPos tại0x82b28b0 trỏ LuaSetPlayerRevivalPos0x812b660. Khi có một tham số, wrapper gọi KPlayer::SetRevivalPos(-1,id); nhánh map âm lấy subworld hiện tại của NPC người chơi. KSubWorldSet::GetRevivalPosFromId0x8110c60 tra mapsection+ID. Setter ghi cả vị trí login/death, đã đối chiếu thêm hai getter. Disassembly lưu ở docs/CHUAN-HOA/native-storage-revival-engine.txt.

Công cụ tools/chuan-hoa/city-revival.mjs --sinh tạo backend/src/city-storage.json gồm32điểm web, script chính xác, cặp hồi sinh và bán kính220. --kiem xác minh lại Lua/INI/client và file đã công bố. Công cụ kiểm đủ số rương từng map và không chấp nhận script có thứ tự/hàm/tham số khác. Tọa độ rương là vị trí web đã được phase trước kiểm tiếp cận; điểm hồi sinh vẫn là điểm INI nguồn.

## Luồng thực thi và dữ liệu

Client gọi POST/api/mo-kho với ô nhân vật và script của rương. Máy chủ chọn map từ srv.vt đã ghi nhận qua nhịp, tra đúng script và khoảng cách đẳng cự220 (trụcY nhân2). Không tin map/ID/tọa độ đích gửi kèm và không dùng viTri làm vị trí dự phòng. Chưa có srv.vt hợp lệ thì không đăng ký: người chơi cần đợi nhịp vị trí đầu tiên rồi mở lại. Chết hoặc HP máy chủ đang0 cũng bị từ chối.

API đọc id/data/ver, giữ ý định nhân vật qua lần thử, cập nhật revival:{map,id} bằng CAS và chặn lô khi ghi thất bại. Không trừ tiền hay sửa túi/rương. PUT/api/nv không thể giả revival; tạo nhân vật thường không nhận trường này từ client. Không thêm bảng hoặc migration D1, chỉ thêm trường máy chủ giữ trong JSON nhân vật.

Client chỉ áp phản hồi của đúng nhân vật/yêu cầu hiện tại. Chỉ bật kho khi máy chủ chấp nhận, vẫn cùng World, còn sống và còn trong tầm220. Yêu cầu cũ không ngăn nhân vật khác mở kho; phản hồi cũ không mở cửa sổ trên map mới. Chế độ cầu nối máy chủ PC và kho chiến trường giữ đường mở hiện có.

src/game/revival.js nhận diện thành/thôn đang có trong web, ID nguồn hợp lệ và chọn đúng điểm đó trước khi đưa vào ô đi được gần nhất. Thành mặc định dùng cho hướng dẫn NPC/nhiệm vụ không bị đổi theo điểm hồi sinh: tránh báo sai rằng Dã Tẩu có ở thành bất kỳ. Nhập môn ghi cùng trường revival theo SetRevPos hai tham số của nguồn, bên cạnh factionRevPos cũ; mở rương sau đó thay điểm chung, không thay metadata phái.

Giới hạn còn giữ rõ: map môn phái chưa công bố không trở thành đích thành; khi điểm phái chưa dùng được, web giữ đích hồi sinh mặc định hiện có. Nhân vật chưa đăng ký rương vẫn có fallback Ba Lăng như trước. Đăng nhập web tiếp tục dùng vị trí đã lưu; chưa tái tạo đầy đủ tùy chọn hồi sinh khi logout của PC. Thổ Địa Phù và lựa chọn thành mua/bán tự động giữ chính sách web hiện có. Đây là hoàn thiện đăng ký/hồi sinh rương thành, chưa phải tuyên bố mọi vòng đời hồi sinh PC đã đồng nhất.

## Kiểm tra

city-revival-api kiểm32rương, đúng cặp nguồn dù body khai đích999, giữ nguyên vàng/túi/srv, biên220/221, khoảng cáchY, sai map/script/slot, srv.vt thắng viTri giả, và không cho PUT vị trí khi chưa có srv.vt để đăng ký từ xa. Kiểm trạng thái chết, giả revival qua PUT và cố ý lỗi ghi nhân vật: trả500, toàn bộ dữ liệu giữ nguyên. Log test-revival-write-failed là ca lỗi có chủ ý.

city-revival-ui kiểm32điểm tới ô đi được gần nguồn, chỉ một điểm với đúng ID, ID0, map phái chưa có, phản hồi khác nhân vật, yêu cầu chồng, rời map, lỗi máy chủ và hai rương chiến trường không script. nhapphai kiểm10phái/2giới và xác nhận trường revival mới.59script backend hiện có trong danh sách tổng đạt, gồm chuanhoa60kiểm nội bộ. Runner vẫn liệt kê46file chưa có và các baseline lịch sử chưa đối chiếu được; không coi toàn repo xanh.

Chromium fullgame tools/kiem/city-revival.mjs ghép API Worker+D1 thật trong bộ thử với game localhost:32lần mở kho qua API,9lượt chết/bấmOK/hồi sinh trên chín map. Tất cả vị trí hiện tại bằng điểm ô đi được kỳ vọng, sai lệch0 trong lượt kiểm. Phượng Tường ID0 bật auto trước chết, vẫn về1 thay vì thành mua/bán mặc định53. arrival vào srv.vt là fixture có kiểm soát để tách kiểm đăng ký khỏi truyền vị trí; không dùng kết quả này chứng minh khả năng chống dịch chuyển của toàn giao thức hay mọi đường đi tự nhiên từ cửa thành. Dữ liệu và ba ảnh: docs/CHUAN-HOA/city-revival-browser.json, city-revival-1.png, city-revival-37.png, city-revival-176.png.

Công cụ ruong-thanh kiểm lại32ảnh vật và mở khung kho/túi ở9map qua nhánh cầu nối cũ. Đã sửa fixture của công cụ để dùng bộ lọc NPC mới. Chạy lại fullgame Dã Tẩu nhận/lưu/tải lại/hủy và Ba Lăng Hươu đốm chết, người chết, hộp trọng thương, clickOK hồi sinh: đều đạt, không pageerror. Reviewer code và quyền ghi độc lập đã duyệt; hai lỗi phát hiện (rương chiến trường và vị trí fallback có thể giả) đã sửa và thêm kiểm hồi quy.

Chạy browser bằng node --import ./backend/test/register.mjs tools/kiem/city-revival.mjs khi server-offline chạy localhost3017; công cụ chặn host ngoài localhost. Dùng fixture KiemThu và D1 bộ nhớ, không chạy lên nhân vật thật.

## Phát hành và khôi phục

Deploy staging thành công,3asset, Worker khởi động8ms. Sau phát hành main423820byte, net18852byte, revival1053byte và maplist180632byte HTTP200/khớp byte local; HEAD/play200, POST/mo-kho chưa đăng nhập401. Chưa đăng nhập tài khoản thật staging trong đợt kiểm; API/giao diện có bằng chứng qua Worker/D1 local. Người đang chơi cần Ctrl+F5 để nạp module mới.

Bản trước là f0e8c5d0-5a55-4dce-8ccc-88c8f459e57e. Nếu cần rút giao diện, ưu tiên một deploy vá khôi phục phần frontend nhưng giữ backend bảo vệ trường revival, API đăng ký và các bản sửa Dã Tẩu an toàn. Worker cũ không bảo vệ trường JSON mới khi PUT; không rollback rồi coi dữ liệu revival trong giai đoạn cũ vẫn có cùng mức tin cậy. Không xóa điểm đã lưu/tài khoản hay bảng nhiệm vụ để khôi phục. Các hướng dẫn rollback nguyên phiên bản ở phase lịch sử cần xem cùng giới hạn hiện tại.

## Công việc tiếp theo

Goal còn tiếp tục, chưa hoàn tất tổng thể. Phần hệ của trang bị rơi hiện vẫn có nhánh dùng hệ template thay cho hệ quái thực tế; bãi chung hiện giữ danh tính/cấp/hệ/máu quái trên máy chủ nhưng chỉ chia EXP. Ưu tiên tiếp theo là nối drop với quái do máy chủ nắm và đúng bảng nguồn, không dùng trực tiếp hệ client tự khai để chọn hệ đồ. Các dịch vụ thành khác tiếp tục được kiểm theo chức năng thực thi; không mở lại tuyến nhiệm vụ đã kết thúc.
