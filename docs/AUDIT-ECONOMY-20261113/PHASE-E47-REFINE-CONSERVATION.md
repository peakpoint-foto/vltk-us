# E47 — bảo toàn nhân vật và nguyên liệu tẩy luyện

Nhánh audit/online-economy-replay, baseline ea1038a. Bản sửa local chuyển writer tẩy luyện sang CID/version guard và ghim ý định qua CAS retry. Các ca đã đạt gồm chọn đúng món, đúng cấp Huyền Tinh, giữ dòng và trừ đúng nguyên liệu/tiền. Các giá, xác suất và công thức tẩy luyện hiện hữu được dùng trong test.

## Lỗi đã xác nhận

- Writer đọc/ghi theo slot và version có thể ghi nhân vật cũ lên CID mới cùng slot. Có repro thay CID giữ version0 và thay CID buộc retry. Bản sửa dùng activityOwner xuyên retry và activityWrite trong batch kiểm raw CID/version.
- Slot/UID/HT/dòng giữ bị ép32bit. Số lẻ hoặc cộng2^32 có thể chọn nhầm món/cấp nguyên liệu/dòng, rồi tiêu tiền và đồ. Bản sửa kiểm số nguyên và miền hợp lệ. UID lớn hơn2^32 trong miền safe integer vẫn chọn chính xác. Cấp HT0/thiếu giữ cách chọn tự động hiện hữu.
- Retry có thể dùng món khác metadata tại cùng UID, hoặc dùng số lượt/Khí Vận đã thay đổi để tính giá và kết quả. Bản sửa pin UID/số lượng/itemData cùng tong/kv vào requestMemo. Thay vị trí trong túi đơn thuần giữ nguyên fingerprint. Một update vàng đồng thời vẫn được giữ khi thao tác hợp lệ retry.
- Reviewer tái hiện packet frontend không gửi ht. Ban đầu chọn HT1, writer khác dùng hết HT1, retry tự lấy HT10. Đã pin cả cấp HT được chọn, thay cấp qua retry trả409 và giữ toàn bộ tài sản hiện tại. Test thấy16PASS/1FAIL trước sửa phần này, rồi17PASS.

## Kiểm tra ownership của PUT và điều chỉnh giả thuyết

Đầu phase nghi ngờ tinSu/vinhDu/cotCo/tayLuyen thiếu trong danh sách hopNhat. Test gọi riêng helper rồi gọi NPC cho15FAIL. Sau đó kiểm tuyến HTTP PUT thật xác nhận kiemNhanVat chạy sau helper và khôi phục các trường này từ DB. Endpoint hiện tại đã bảo vệ các trường đó.

Đã xóa fixture helper-only dùng như bằng chứng exploit ở commit9d82158. Giữ lịch sử checkpoint7c671d7 để truy nguyên, đồng thời đưa các assertion vào Worker/D1 runtime đúng tuyến. Có kiểm đổi/xóa/thêm trường và thử đổi điểm giả lấy vật phẩm hoặc reset mốc lấy EXP/xu, tất cả bị giữ theo DB. Code nv.js giữ nguyên.

Lần chạy runtime đầu gặp lỗi nội bộ workerd durableObjectReset trước test quyền sở hữu. Log current-e47-runtime-red.log ghi sự cố đó. Kết quả kiểm PUT thật trước sửa tẩy luyện nằm ở current-e47-runtime-reproduced.log và đạt31ca. Không dùng lỗi runtime đầu làm chứng cứ exploit.

## Đối chiếu server1 và kiểm chứng

Nguồn đọc tại script/global/nobitaxd/vdk/tinhnang/luyendo/npc_tho_luyen_doxanh.lua và vt_green_refine_core.lua. NPC native kiểm số lượng nhập nguyên, GetCoinCost theo số lượt và CommitNewItem nhận transaction vật liệu/tiền. Các dòng64–83/240–258 trong NPC và113–117/643trở đi trong core giúp đối chiếu vòng kiểm rồi commit. Bảng web do-vang.json, tb-index.json và thuật toán roll hiện tại tiếp tục được dùng. Phase này xác minh bảo toàn ở writer web, còn parity toàn bộ roll/native item transaction cần audit tiếp.

- refine-conservation.mjs17/17. Trước sửa2PASS/10FAIL. Có CID matching-version/retry, invalid numeric8packet, positive giá/HT, metadata/counter đổi, update vàng đồng thời, UID lớn, auto HT cấp cao và lỗi lưu.
- npc-assets-runtime.mjs34/34 qua production Worker/auth và workerd/D1 local. Tám route cần đăng nhập, mỗi writer có trigger lỗi giữ tài sản. Refine giữ dòng khóa, trừ đúng phí/1HT/1đá, tăng counter1, UID/grid đúng. Numeric invalid trả400 và giữ dữ liệu. Bảy ca mới kiểm ownership PUT cùng ba đường đổi thưởng thực.
- Hồi quy NPC38, NPC asset35, inventory26, activity16, drink replay12 đạt. Log current-e47-* giữ bằng chứng.
- JS reviewer chạy độc lập17strict+34runtime, duyệt sau sửa auto HT. diff check đạt.

## Tiếp tục

RequestMemo chỉ tồn tại trong một request. Gửi lại request tẩy luyện sau mất phản hồi vẫn cần chuyển sang hợp đồng operation/receipt và client outbox như E46. Chọn vật liệu/cấp đã được pin trong retry của request hiện tại. Xác minh khoảng cách/vị trí NPC, toàn bộ balance roll và các writer kinh tế còn lại vẫn thuộc goal.

E09 tiếp tục OPEN. Probe map19/template11/cấp30 không actor/hit vẫn nhận195EXP+118lượng. Map319/template588/cấp200 không tái hiện. Bản sửa E47 chưa được deploy production.
