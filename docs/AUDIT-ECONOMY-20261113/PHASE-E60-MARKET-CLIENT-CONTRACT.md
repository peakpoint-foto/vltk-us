# E60 — Chợ web gửi đúng tin và đúng giá người chơi đã xem

2026-11-14. Branch `audit/online-economy-replay`, base GREENf89bfb6. Chỉ local, chưa deploy production. E59 đã sửa các race tài sản nhưng chưa chứng minh UI chơi được; E60 sửa lệch hợp đồng đã xác nhận giữa client và Worker.

## Kết quả và cách sửa

Client `ChoTroi` cần `row.it` đầy đủ và tổng giá `mua` để phân loại, vẽ ô hàng, mở khung mua; Worker trước đây chỉ trả row SQL phẳng. Client còn gửi UID món trong khi handler mua/thu hồi cần ID tin. Đã thêm `market-view.js` dựng nested item từ snapshot escrow, kèm listingId, giá niêm yết, giá đã có thuế và khóa sạp `user:<id>`. Giữ trường phẳng cũ và tách sapK khỏi khóa loại món k. Trả snapshot sạp của mình và xem sạp khác từ escrow, bố trí ô bằng cùng lưới hiện hữu; không lấy dữ liệu món từ client.

Client mua/thu hồi dùng listingId đã xem, gửi tổng giá đang hiển thị khi mua. Handler từ chối409 nếu tổng đó không khớp giá hiện tại; CAS retry đọc lại và kiểm lại. Khi chủ đổi giá món trên sạp, client gửi ID tin và giá niêm yết cũ; server giữ nguyên escrow và kiểm owner/old price/CID/version trong một batch. Không dùng UID túi để định giá lại nên không chọn nhầm món mới cùng UID. Snapshot mutation mang revision nhân vật sau commit.

Tương thích nguồn native được giữ theo từng item: nếu không có listingId thì dùng UID+sạp key cho mua, UID cho thu hồi/đổi giá; row cũ dùng r.k khi không có sapK. Không ép contract web lên nhánh native và không thực thi server native để kiểm thử.

## Bằng chứng

- RED1ace12f:1PASS/7FAIL trên handler thật + phương thức production ChoTroi. RED0ac66b3:12PASS/1FAIL cho revision trước commit. REDc6b2607:13PASS/2FAIL cho native UID packet compatibility.
- GREEN `market-contract.mjs`:15/15. Bao gồm nested metadata, sạp/seller/grid, production mua/thu hồi, giá cũ, đổi giá giữ escrow, người khác/stale reprice, storage rollback, CID thay thế version0/5, giá đổi trước batch, revision commit và native-shaped packets.
- Hồi quy E59:33market ownership +264 kiểm tra economy/controller/trade trước đó đạt. Cộng15mới là312strict/controller; thêm14workerd/D1 market =326 kiểm tra đạt. `current-e60-green/regression/runtime.log`.
- Chromium6/6 qua `market-browser-server.mjs` + `market-browser.py`: UiWins/ItemDB/ChoTroi thật, cửa sổ trade dùng production GameWindows methods và assets thật; hai cookie contexts, production Worker/auth/D1. Các bước1–5 đi qua HTTP thật: đăng món từ túi, đổi giá escrow, giữ tiền khi giá cũ, xác nhận giá mới nhận đúng dòng xanh/m90, mua lại với mất phản hồi sau commit rồi reload/replay409 không cộng/trừ thêm. Bước6 dùng native-shaped view và packet capture để kiểm board/mua/thu hồi/editor, không phải native backend integration.
- Browser fixture chỉ dựng cửa sổ chợ/trade, không khởi tạo toàn bộ game world. Python cleanup luôn thử shutdown kể cả browser.close lỗi; kiểm response200 và bounded listener release. Root helper exit0 và Get-NetTCPConnection xác nhận8798CLOSED. Không có process fixture bị bỏ lại. `current-e60-browser.log`.
- Hai reviewer độc lập duyệt bản cuối: source reviewer tự chạy15contract+33ownership+14runtime; test reviewer tự chạy15contract và kiểm Python/browser assertions. Finding compatibility native và cleanup đã sửa, không còn finding trong scope. Reviewer không tuyên bố chạy native backend hoặc full game world.
- Probe lịch sử E01–E08 vẫn giữ kết quả sửa; E09 vẫn195EXP không hit cho cấp30. `current-e60-probe.log` không phải chứng nhận đóng E09.

## Chuẩn server1 và giới hạn

Không thay catalog vật phẩm, native source, công thức thuế hoặc balance. ItemDB/UiWins/lưới tiếp tục dùng dữ liệu client và catalog hiện hữu; packet native được giữ bằng regression contract. Chưa chứng minh toàn bộ chợ/insurance/giá native tương đương; không dùng các test UI này để tuyên bố parity native hoặc online hoàn hảo.

Expected price hiện áp dụng khi request gửi gia; client mới luôn gửi giá đã xem, legacy API chưa gửi giá vẫn được giữ tương thích. Thay đổi nội dung item cùng ID/giá từ writer ngoài API chưa có listing revision/fingerprint. Revision sap là revision nhân vật đang thao tác, chưa phải clock toàn tài khoản qua nhiều ô; late-response ordering cần tiếp tục audit cùng client applyServer.

Mua/thu hồi một tin là single-use theo ID; case lost committed purchase đã kiểm. Đăng bán/đổi giá chưa có durable outbox/receipt xuyên HTTP, nên không suy rộng case mua thành bảo vệ mọi yêu cầu sau mất phản hồi. Người chơi reload lấy lại trạng thái, nhưng replay đăng bán mới vẫn cần audit.

API mo/loiRao, trạng thái mở sạp, biển hiệu/NPC trông sạp, discovery qua nhịp và metadata vị trí vẫn chưa được hoàn thiện bởi phase này. Board giữ giới hạn50row hiện hữu; đồ không xếp vừa lưới sạp trả vị trí null nhưng còn trong board/escrow, không bị xoá. Chưa làm phân trang toàn thị trường hoặc đối chiếu sức chứa sạp native.

Tiếp tục goal: bảo toàn tài sản qua durable market intent/client reconciliation; hoàn thiện luồng chợ còn thiếu; E09 actor/attack/death/reward authority và positive full-game browser vẫn OPEN. Preview tắt, không deploy.
