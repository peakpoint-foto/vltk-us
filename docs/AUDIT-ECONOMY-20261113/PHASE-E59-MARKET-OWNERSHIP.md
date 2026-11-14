# E59 — Bảo toàn món và tiền ở chợ khi có xung đột

2026-11-14. Branch `audit/online-economy-replay`, base GREEN516e059. Chỉ local; chưa deploy production. Goal giữ nguyên, phase trước là tiến triển đã kiểm chứng qua E58.

## Lỗi và kết quả

- Ghi nhân vật khi đăng bán/thu hồi/mua trước đây chỉ theo user/slot/version. CID thay thế cùng version có thể bị JSON cũ ghi đè; khác version có thể bị yêu cầu cũ tự chạy lại trên nhân vật mới. Nay giữ CID xuyên retry và ghi theo user/slot/CID/version trong batch nguyên tử.
- Mã túi là cục bộ và có thể dùng lại. Yêu cầu đăng bán tự thử lại có thể chọn món khác cùng UID hoặc chọn stack đã đổi số lượng. Nay giữ identity của stack đã chọn (`u,n,itemData`) trong requestMemo; thay đổi thì409, giữ nguyên món mới. Vẫn cho phép di chuyển ô túi hoặc concurrent gold không liên quan.
- UID4294967297 bị `|0` cắt thành1: request chọn potion mã lớn có thể đăng bán áo quý mã1. Mã tin mua/thu hồi cũng bị cắt tương tự. Đã bỏ cắt32bit; chấp nhận nguyên đầy đủ trong miền safe integer dương. Ô nhân vật phải0..2, số lượng1..99, giá1..1tỷ đều nguyên; đầu vào sai trả400 thay vì tự kẹp/cắt thành lựa chọn khác. Giữ tương thích chuyển chuỗi số hợp lệ bằng Number và giá alias `g`, bỏ trống số lượng vẫn mặc định1.
- Frontend `chotroi.js:165-166` và direct-trade đã cấm `het`/`kbh`, nhưng chợ API chưa cấm. Nay chặn cả đăng mới và mua tin cũ chứa các cờ này. Chủ vẫn thu hồi được tin cũ cùng toàn bộ cờ, không xoá hoặc mở khoá vật phẩm.

Mọi thao tác vẫn ghi listing/nhân vật/tiền người bán trong một transaction. Tiền bán vẫn cộng bằng SQL trên nhân vật ô thấp nhất hiện có của tài khoản bán, giữ nguyên chính sách hiện hữu; không ghim người bán về một nhân vật mới tự suy đoán. Không có người nhận hoặc lỗi ghi thì hoàn tác buyer/escrow. Thuế và bảng giá không đổi. Không sửa source native hoặc frontend trong phase này.

## Bằng chứng

- RED8775796:7PASS/8FAIL cho CID/selected-stack (checkpoint trước ee1d6f7 được cải thiện để replacement vẫn đủ điều kiện đăng bán).
- RED49450e6:19PASS/7FAIL khi thêm high UID/listing ID/absent alias và malformed-number tests trên pending CID fix.
- RED7534807:29PASS/4FAIL khi thêm cấm chuyển het/kbh trên pending numeric fix.
- GREEN `backend/test/market-owner.mjs`:33/33, handler thật với SQLite/schema khai báo. Có cùng/khác version ×3thao tác, cùng UID khác thuộc tính/count, concurrent gold, placement-only retry, high IDs, malformed inputs, đầy túi, seller biến mất trước commit, lỗi INSERT/credit/hero, mua/thu hồi song song, owner recovery.
- `backend/test/market-runtime.mjs`:14/14 qua full production Worker, cookie đăng nhập của3tài khoản, local workerd/D1. Hai buyer khác tài khoản tranh một listing chỉ1thành công; restart runtime thật rồi gửi lại purchase không trừ/cấp thêm. Kiểm UID lớn, listing ID lớn, invalid numbers, restrictions và lỗi storage. Lỗi500 từ trigger failure là fault injection chủ ý, có kiểm rollback; không phải lỗi test bị bỏ qua. Runtime và thư mục tạm được dọn trong finally.
- Metadata transfer so sánh toàn bộ item ngoại trừ UID và vị trí ô cục bộ, gồm số lượng, dòng thuộc tính, m90 và expiry; không chỉ so một dòng xanh.
- Hai reviewer độc lập tự chạy33strict+14HTTP/D1 trên bản cuối và duyệt; không còn finding trong scope. Review source phát hiện lỗi cắt UID/ID đã đưa vào sửa; review tests yêu cầu so toàn metadata đã bổ sung. Durable replay đăng bán vẫn ngoài chứng nhận phase.
- Hồi quy249 kiểm tra của E58 +13trade-assets +1trade-net +1trade-ui =264. Cộng33mới là297strict/controller; thêm14runtime =311 kiểm tra đạt. Logs `current-e59-green/regression/runtime.log`.
- Probe lịch sử chạy lại: E01–E08 và inventory-full gift vẫn giữ kết quả sửa; E09 vẫn cấp195EXP không hit cho nhân vật cấp30. `current-e59-probe.log` là characterization, dòng REPRODUCED E09 không phải chứng nhận đã sửa.

## Chuẩn server1 và phạm vi chưa đạt

Phase này không thêm hoặc đổi balance từ nguồn khác. Tiếp tục dùng catalog server1 đã dẫn ở các phase đầu cho item; không coi chính sách chợ web (thuế/chọn ô thấp nhất) đã được chứng minh tương đương native. No-trade flags dựa trên chính sách web đã có ở client và direct-trade; chưa có đối chiếu toàn bộ binary native market/insurance. Không tự khôi phục restriction hoặc dòng xanh bị mất từ listing legacy không có snapshot `item`.

CID/selected-stack pin áp dụng trong một request HTTP, không thay thế durable intent xuyên nhiều request. Listing/withdraw/mua theo id chỉ có tính single-use với listing còn tồn tại; đăng lại khi mất phản hồi vẫn cần audit outbox/receipt và UI. Full browser market flow chưa được chứng minh trong E59. Static đọc client còn cho thấy chotroi gửi purchase/withdraw `{u,...}` còn endpoint hiện dùng `id` và trả list phẳng; cần kiểm và sửa hợp đồng UI/server ở phase tiếp theo, không coi các HTTP tests là bằng chứng UI đã chơi được.

E09 actor/attack/death/reward authority, full native combat/loot/AI/callbacks và positive browser gameplay vẫn mở. Preview chưa bật; không đánh dấu goal hoàn tất.
