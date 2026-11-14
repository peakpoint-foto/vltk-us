# E54 — Tín Sứ: chống trừ điểm và tiêu vật phẩm lặp

Baseline1d4cfae; RED2ff59e8 tái hiện 6 lỗi/7 ca qua handler và schema thật. Nhánh audit/online-economy-replay. Chưa deploy production. Ba chỉ đạo nhầm session về ưu tiên bản đồ/NPC hỗ trợ và kết thúc chuỗi nhiệm vụ đã bị người dùng hủy; tiếp tục goal audit kinh tế đầy đủ.

## Lỗi và bản sửa

Ba mutation Tín Sứ mua, đổi vật phẩm lấy điểm và ghép Bàn Cổ có thể thực hiện lại khi gửi trùng yêu cầu. Đặc biệt doi-vat với n thiếu/0 mang nghĩa đổi tất cả: gửi lại yêu cầu cũ có thể tiêu cả vật phẩm cùng loại vừa nhận sau giao dịch đầu.

Family cong-trang:tin-su cấp quote ký HMAC từ menu thật, ràng buộc CID/revision/fingerprint hành trang. Receipt và tài sản lưu cùng CAS/batch. Replay trả ACK cũ và hero hiện tại, sau khi kiểm lại CID/version; không chạy lại phép đổi tất cả. Lỗi lưu không tiêu quote hoặc tài sản. Quote đã dùng không được đổi ý định; quote mới cho phép giao dịch chủ ý tiếp theo. Lookup vật phẩm chỉ nhận own properties; slot nhận integer0..2.

Client lưu exact request trước khi gửi trong sessionStorage, phục hồi trước menu sau mất phản hồi/tải lại, chỉ xóa khi ACK khớp. Menu và response giữ owner hero/world/slot, không áp dụng callback cũ cho nhân vật khác. Native gateway giữ hợp đồng packet hiện hữu. Cột Cờ chia sẻ endpoint nhưng giữ luồng cũ trong phase này; chưa tuyên bố đã xử lý replay quiz hoặc thưởng Cột Cờ.

Giữ giá và recipe hiện hữu: mỗi vật phẩm nhận400 điểm; các món bán400/600/6000/10000 điểm, mỗi lần1 hoặc2; Bàn Cổ dùng20 Nhất Thạch và10 Liên Hoa. Không thay balance, vị trí NPC hoặc chuỗi nhiệm vụ. Phase này chứng minh an toàn giao dịch, chưa thay thế đối chiếu toàn bộ dữ liệu/recipe với script server1.

## Kiểm chứng

- Tín Sứ7/7: replay cả3 mutation, đổi tất cả không tiêu hàng mới, menu/CID/token/changed intent, save failure rồi retry, concurrent same request trừ một lần và quote mới cho lần kế.
- Outbox26/26; controller40/40; asset conservation35/35; helper operation7/7. Native bypass và Cột Cờ tương thích được kiểm riêng.
- Runtime45/45 qua production Worker/auth/D1 cục bộ. Đổi tất cả2 ms:26 nhận800 điểm; thêm3 món cùng loại nhưng giữ receipt; khởi động lại workerd trên storage cũ. Exact request trả cùng ACK ID/replayed và canonical hero, giữ3 món mới cùng100800 điểm.
- Chromium9/9: lấy giá và quote menu Tín Sứ thật; fetch commit200 rồi abort response; pending1. Reload gửi lại exact packet/token, replayed ACK, chỉ một lần trừ điểm và thêm1 ms:9104, gold/xu không đổi, DB/canonical hero giữ nguyên, pending0. Fixture đã dừng, server handle45327 exit0. Xem current-e54-browser-observed.md.
- Hồi quy event8, goods11, crystal9, gold13 đều đạt. JS reviewer tự chạy strict7/outbox26/controller40/assets35 và runtime45, không finding; Python reviewer duyệt assertions/syntax/cleanup, không finding. Logs current-e54-*.

## Handoff và phần còn mở

Không có schema migration. Server/client cần cập nhật đồng bộ; tab cũ thiếu quote phải tải lại. Không rollback về worker chưa nhận family cong-trang:tin-su hoặc xóa srv.npcOps. Giữ window8/monotonic revision hiện hữu. SessionStorage chỉ phục hồi trong phiên tab; receipt/tài sản ở server bền độc lập. Chưa deploy hoặc push remote.

Cột Cờ quiz chưa có identity theo câu hỏi; cần tiếp tục probe replay, malformed answer và điều kiện ngày/giờ trước khi sửa. Các writer kinh tế khác vẫn trong goal. E09 probe chạy lại vẫn OPEN tại zone19/template11/cấp30: không actor/hit evidence vẫn nhận195EXP+118 lượng; zone319/template588/cấp200 không tái hiện. Không coi native hit math hoặc preview world là đã đóng E09.
