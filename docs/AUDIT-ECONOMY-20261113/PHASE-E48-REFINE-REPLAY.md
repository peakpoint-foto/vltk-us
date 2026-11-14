# E48 — ACK bền và phục hồi tẩy luyện khi mất phản hồi

Nhánh audit/online-economy-replay, baseline19d3c14, checkpoint RED9922afa. Bản sửa được kiểm local với production handlers, Worker và browser modules. E09 cùng phạm vi audit online/kinh tế còn mở.

## Thay đổi

Tẩy luyện dùng chung hợp đồng operation của E46. Menu cấp quote HMAC theo CID, family tay-luyen, revision NPC và fingerprint túi/trạng thái tẩy luyện. Dòng giữ khóa được đưa vào canonical intent dưới dạng array có giới hạn. Server kiểm quote trước khi tiêu tài sản. Receipt giữ kết quả roll, cấp HT, phí và ACK trong cùng character CAS/batch với xu, nguyên liệu và counter.

Replay trả đúng outcome đã commit và nhân vật canonical hiện tại, kiểm lại CID/version trước phản hồi. Thay lựa chọn khóa/HT sau commit hoặc giả token/CID trả409. Quote giữ nguyên khi storage fail trước commit, nên cùng operation vẫn thử lại được. Receipt tối đa8entry và revision tăng của E46 tiếp tục kiểm việc loại receipt cũ. Các family Kim Hoàng/Sát Thủ/Tẩy Luyện cùng tồn tại trong state này.

Đã tái hiện CAS retry đổi kết quả random khi một writer độc lập chỉ cập nhật vàng. Test ghi lại candidate đầu, đổi RNG từ0.01sang0.99 sau khi writer khác commit vàng, rồi thấy candidate retry khác. Nay kết quả được clone vào requestMemo sau các guard món/counter/crystal và tái sử dụng trong cùng request. Không alias với hero/receipt. Outcome đã commit còn được đọc lại từ receipt qua request mới và restart.

Net.npcTayLuyen dùng outbox sessionStorage đã kiểm ở E46. Packet gồm CID/token và array khóa được lưu trước gửi. Reload mở menu sẽ đối soát packet đang chờ trước khi lấy menu mới. Callback menu và response giữ owner hero/world/slot, ngăn menu cũ hoặc phản hồi muộn tác động nhân vật khác. Nhánh native gateway giữ packet hiện hữu.

## Bằng chứng

- refine-conservation.mjs22/22. RED ban đầu18PASS/3FAIL xác nhận gửi trùng, đổi intent và thiếu kiểm identity. Có lỗi ghi trước commit rồi retry đúng operation. RED bổ sung21PASS/1FAIL xác nhận random reroll qua CAS trước bản cache.
- npc-operation.mjs5/5 kiểm state hash/counter, intent khóa, replay outcome và coexistence với receipt Kim Hoàng. Outbox12/12 và controller14/14 có thêm tuyến tẩy luyện, array khóa, token menu và đổi hero/world/slot.
- npc-assets-runtime.mjs35/35 qua Worker/auth/workerd/D1 thật cục bộ. Refine receipt tồn tại sau dừng/tạo workerd trên cùng đĩa, trả ACK replayed=true, ID cũ, đúng moi/tier/ht/phi/khoa và giữ dữ liệu tài sản. Các ca E47 về locked line, phí/HT/đá, numeric và storage failure vẫn đạt.
- npc-replay-browser.py4/4 dùng Chromium và production Net/outbox/Worker/auth/D1. Ca mới lấy quote thật, giữ dòng1, tiêu1HT10/1đá và đúng phí. route.fetch nhận200/ACK commit trước route.abort. Sau reload, bắt exact packet/token, bắt replayed=true, kiểm pending1→0, outcome/canonical DB giữ nguyên và tong=1.
- Hồi quy NPC38, inventory26, drink replay12, activity16 đạt. Logs current-e48-* giữ bằng chứng. E09 probe vẫn OPEN ở map19/template11/cấp30 với195EXP+118lượng, case319không tái hiện.
- JS reviewer duyệt source và chạy độc lập21strict/5helper/12outbox/14controller/35runtime, sau đó duyệt cache và chạy22strict. Python reviewer duyệt ca browser bổ sung. Kiểm diff với core.whitespace=cr-at-eol đạt, giữ byte CRLF sẵn có của main.js/net.js theo chính sách * -text.

## Phát hành và tiếp tục

Thay đổi cần server/client cùng hợp đồng quote/outbox. Client cũ gửi thiếu token được từ chối và cần mở lại phiên client. Giữ đủ kho media trong worktree khi build theo HANDOFF-DEPLOY.md. Bản sửa E48 hiện ở local.

sessionStorage phục hồi trong phiên tab. Xác thực khoảng cách/vị trí NPC, parity toàn bộ roll/item transaction và các writer NPC khác vẫn tiếp tục. E09 cần action/HP/death/reward có thẩm quyền cùng client migration và positive gameplay, theo kế hoạch PvE. Trạng thái world chung và receipt NPC đã kiểm là các phần của mục tiêu tổng thể.
