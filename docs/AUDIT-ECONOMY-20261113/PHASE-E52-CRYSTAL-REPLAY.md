# E52 — Ghép Huyền Tinh giữ nguyên kết quả và nguyên liệu

Baseline6d600b5; RED9c3c57f có1ca đạt/6ca lỗi. Nhánh audit/online-economy-replay, chỉ local, chưa deploy.

## Lỗi và sửa

Gửi lại tatca/cap10 từng tiêu thêm Huyền Tinh; antoan có thể báo thiếu nguyên liệu dù lần trước đã ghép xong nhưng ACK mất. CAS retry sau một cập nhật vàng độc lập có thể roll lại, đổi từ thành công thành thất bại và thay cả loại/số lượng vật phẩm.

Family huyen-tinh được đăng ký trong allowlist operation chung. Menu trả quote HMAC/CID và canonical hero. Cả antoan/tatca/cap10 kiểm identity trước khi tính kết quả, ghi receipt/outcome với bag trong cùng CID/version CAS/batch. Replay đọc summary dong/het/dem và canonical hero hiện tại, kiểm lại CID/version trước phản hồi; không roll hoặc trừ tiếp. Revision và window8 dùng chung với các NPC trước, không xóa bằng chứng khi hết cửa sổ.

Draw RNG được giữ theo operation trong requestMemo và phát lại đúng thứ tự qua CAS retry. Quote bind fingerprint túi, nên đổi nguồn vật liệu làm request cũ thất hiệu lực, không chọn vật liệu thay thế để roll tiếp. Nếu save thất bại trước commit, dữ liệu và quote vẫn thử lại được. Raw slot là integer0..2, không nhận slot dạng string/fraction.

Không đổi htGhepCap/htChayTu, recipe, capacity hoặc xác suất hiện hữu: cấp2..9 thành công100%; cấp10 là35%; thành công mất2, thất bại mất1; tối đa500lần/cấp. Bulk dừng vì hết ô vẫn giữ phần trước đã hoàn thành theo semantics cũ, và receipt bảo vệ cả partial outcome đó.

Net.npcHuyenTinh dùng outbox sessionStorage cho ba action. Menu đối soát exact pending packet trước khi xin quote mới; chỉ ACK CID/UUID khớp mới xóa. huyenTinhMo giữ quote và owner hero/world/slot trong inline callback; response/menu/error cũ không tác động nhân vật mới. Native gateway giữ packet cũ. main.js/net.js giữ CRLF qua byte edits.

## Bằng chứng

- Strict9/9: replay cả3action, quote/identity/CID, RNG .01→.99 qua CAS, save failure/retry, đổi intent/canonical hero, partial bulk và malformed slot. Partial test túi60ô, HT1=3/HT2=98: ghép một lần lênHT2=99 rồi dừng trướcHT3, replay không tiêu thêm.
- Outbox21/21, controller29/29, asset conservation35/35. Test helpers conservation nhận quote để giữ đúng phạm vi, còn quote/transport thật được kiểm ở strict/runtime/browser.
- NPC runtime43/43 qua production Worker/auth/D1. N=3, ok+xit=3, mất chính xác2×ok+xit HT9 và nhận ok HT10. Workerd disk restart trả cùng ACK ID/dong, giữ nguyên bag; không reroll hoặc debit thêm.
- Chromium7/7: ca mới route.fetch200/ACK commit rồi abort, pending1. Reload exact packet/token, ACK replayed=true, dong khớp kết quả đã bắt trước abort, canonical DB không đổi, pending0. Currencies giữ nguyên theo recipe. Server fixture handle11647 terminal exit0. Xem current-e52-browser-observed.md.
- Hồi quy helper6, gold replay13 và goods replay11 đạt. JS reviewer duyệt và tự chạy strict7/outbox21/controller29/asset35/runtime43; hai strict cases partial/slot bổ sung sau review không đổi production source. Python reviewer duyệt browser assertions/syntax/cleanup. Logs current-e52-*.

## Handoff

Server/client cần cập nhật cùng hợp đồng; tab cũ thiếu token nhận409 và cần tải lại. Không có migration schema mới. Rollback phải giữ đọc/replay family huyen-tinh tương thích; không xóa npcOps để mở lại menu. sessionStorage chỉ bảo đảm pending trong phiên tab, còn receipt/tài sản bền ở server.

Khoảng cách NPC, parity đầy đủ với script native và các writer NPC khác vẫn tiếp tục audit. E09 vẫn OPEN: probe zone19/template11/cấp30 còn195EXP+118lượng khi không actor/hit evidence; case319không tái hiện. Chưa deploy production hoặc bật combat preview.
