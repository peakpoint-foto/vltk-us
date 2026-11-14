# E53 — Giao dịch sự kiện giữ đúng kỳ và ACK

Baseline165ab00; RED58648bf có1ca đạt/7ca lỗi qua handler/schema thật. Scope helper và client cũng có RED riêng. Nhánh audit/online-economy-replay, chưa deploy.

## Lỗi và bản sửa

Mua Hoàng Linh Chi/Hổ Cốt và nấu hai loại rượu có thể trừ tiền/nguyên liệu thêm lần nữa khi gửi lại cùng yêu cầu. Handler cũ kiểm sự kiện còn mở trước khi có khả năng đối soát, nên sau đóng tháng không trả được kết quả đã commit. Quote cần thêm kỳ năm-tháng để request chưa thực hiện từ năm trước không tự thành hợp lệ vào tháng11 năm sau.

Family cố định su-kien:thang11 dùng receipt/CID/version chung với các NPC trước. Mọi mutation ghi receipt cùng tài sản trong một CAS/batch; replay kiểm lại CID/version, trả ACK cũ và canonical hero. Recipe lookup chỉ nhận own properties. Slot nhận raw integer0..2.

Helper operation có optional scope được ký HMAC. Các family hiện hữu không truyền scope vẫn giữ hợp đồng cũ. Event issuer dùng YYYY-MM theo năm giờVN và tháng đang mở từ cùng mốc thời gian server. Chỉ check scope cho operation chưa commit; receipt đã commit được xét trước scope/calendar để phục hồi ACK khi sự kiện đóng. Quote chưa dùng khác năm/tháng bị từ chối. Guard lịch sự kiện vẫn chặn mutation mới ngoài tháng, giữ mã het-su-kien khi đã đóng.

Menu đóng hoặc tháng chưa có chức năng web trả canonical hero nhưng không cấp quote mutation. Không phát triển thêm tháng9/10/12 hoặc công dụng/nộp rượu; luồng hiện tại chỉ mua và nấu. Không đổi lịch, giá, recipe hoặc drop rate.

Net.npcSuKien dùng outbox sessionStorage cho mua/nau, exact replay trước menu, chỉ ACK khớp mới xóa. Controller giữ quote và owner hero/world/slot cho menu/response lẫn hộp chọn số lượng. Callback cũ không mở modal cho nhân vật mới; số lượng trả về sau đổi world không gửi mutation. Native gateway giữ packet hiện hữu. main.js/net.js được sửa theo byte, giữ CRLF.

## Kiểm chứng

- Event8/8: hai loại mua, hai recipe nấu, identity/CID/recipe giả, storage failure, boundary VN30/11 lúc16:59:59Z→17:00:00Z và năm2026→2027. Quote pending ở boundary được cấp sau commit trước đó, nên không dựa vào revision cũ để che kiểm calendar.
- Helper7/7: scope mismatch chặn quote chưa commit, exact receipt vẫn replay khi scope hiện tại đổi; backward compatibility của family cũ còn đạt.
- Outbox22/22, controller35/35, assets35/35. Concurrent same packet debit một lần; quote mới cho phép mua chủ ý lần tiếp theo. Fixtures không tự xin lại quote để che stale-operation409.
- Runtime44/44 qua production Worker/auth/D1: nấu2TiênLinhTửu mất2mỗi trong4nguyên liệu; cấp quote pending mới; đổi fixture tháng11→12 và workerd disk restart. Request đã commit trả cùng ACK ID và canonical hero, pending chưa commit409, closed menu trả đúng NV.
- Chromium8/8: mua2HổCốt lấy giá/quote thật, route.fetch200commit rồi abort, pending1. Reload exact packet/token, replayedACK, chỉ một lần trừ2TiềnĐồng, đúng2món và canonical DB không đổi, pending0. Month override11 chỉ ở fixture cục bộ. Server handle45076 terminal exit0. Xem current-e53-browser-observed.md.
- Hồi quy gold13/goods11/crystal9 đều đạt sau sửa scope helper. JS reviewer tự chạy event8/helper7/outbox22/controller35/assets35/runtime44 và duyệt. Python reviewer duyệt browser assertions/syntax/cleanup. Logs current-e53-*.

## Handoff

Server/client cần cập nhật đồng bộ, tab cũ thiếu token phải tải lại. Không có migration schema mới. Rollback phải giữ đọc/replay family su-kien:thang11 và scope-compatible code; không xóa npcOps. Window8 và monotonic revision tiếp tục áp dụng; sessionStorage phục hồi trong phiên tab, tài sản/receipt ở server bền độc lập.

Các nguồn dữ liệu web tháng11 và item mapping hiện hữu giữ nguyên; phase này không thay thế audit parity đầy đủ với script native. NPC công trạng và các writer kinh tế khác còn tiếp tục. E09 probe vẫn OPEN tại zone19/template11/cấp30:195EXP+118lượng không actor/hit evidence; case319không tái hiện. Chưa deploy production.
