# E50 — Giao dịch đồ vàng có receipt và phục hồi mất phản hồi

Baseline3d4c7f7, RED11cfe93 trên audit/online-economy-replay. RED1đạt/11lỗi tái hiện mua/đổi/chế trùng, mất kết quả upgrade khi gửi lại, thiếu identity và RNG đổi qua CAS retry. Bản sửa local, chưa deploy production.

## Hành vi và thay đổi

Bốn NPC của npc-vang dùng family riêng vang:tien-dong/vo-danh/truyen-thuyet/vo-song. Menu cấp quote HMAC với rawCID, family, revision NPC và fingerprint túi, kèm nhân vật canonical. Mọi mutation cần token/CID. Không đổi recipe, phí, khoảng roll hoặc tỉ lệ từ do-vang.json/server1.

Tất cả nhánh thành công đi qua finish: commitNpcOperation giữ summary kết quả và tăng revision trong cùng JSON nhân vật, sau đó activityWrite/chayNT commit receipt với tài sản qua CID/version CAS. Receipt window8 và monotonic revision cùng tồn tại với Kim Hoàng/Sát Thủ/Tẩy Luyện. Token đã nghỉ không mở lại khi receipt bị loại. Đổi intent hoặc đem token sang NPC khác bị từ chối.

Exact replay kiểm lại CID/version trước phản hồi, trả ACK cùng ID và nhân vật canonical hiện tại. Replay được xét trước guard bản đồ để phục hồi sau khi đã rời NPC; không thực hiện mutation mới ngoài Tương Dương. Gửi lại không cấp món, trừ tiền/nguyên liệu hoặc tung roll lần nữa. Trong cùng request retry, các draw RNG đầu tiên được giữ ở requestMemo và phát lại theo đúng thứ tự cấp món; cập nhật vàng độc lập không đổi outcome.

Net.npcVang dùng npcRequest/sessionStorage hiện hữu. Lưu exact packet trước gửi, giữ pending khi mất mạng/500, chỉ xóa khi ACK khớp CID/UUID; mở menu đối soát pending trước rồi lấy menu mới. Queue dùng chung cho route npc-vang, identity kiểm đúng family theo NPC trong pending body. Nhánh native gateway giữ packet cũ.

Controller lưu quote trong callback của menu đã mở và giữ owner hero/world/slot cho menu/response/error. Callback cũ không tác động nhân vật mới; phản hồi muộn không ghi đè hero khác. main.js/net.js được sửa theo byte, giữ CRLF hiện hữu; kiểm whitespace bằng core.whitespace=cr-at-eol.

## Finding bổ sung trong review

Lookup NPC[npcK] trước đây nhận cả tên thừa kế như __proto__/constructor. Khi bổ sung receipt, tên này có thể được cấp quote family lạ, mutation ghi receipt rồi làm mọi menu sau từ chối vì family không hợp lệ. Reviewer tái hiện; regression mới RED12đạt/1lỗi trước sửa. Nay lookup dùng Object.hasOwn. Allowlist family tập trung kiểm tại issue/check/commit và receiptState, không chỉ ở menu. Test helper family lạ cũng RED trước sửa, sau sửa đạt. Không có dữ liệu production của phase này cần phục hồi.

## Kiểm chứng

- npc-vang-replay13/13: shop Tiền Đồng, Vinh Dự, Loa, chế HKMP, nâng Vô Danh/Càn Khôn, menu cả4NPC, identity giả/CID khác/crossNPC, intent đổi/retirement, replay sau đổi map/gold, RNG retry và save failure. Có inherited-name negative cases.
- E49 selection12/12 và NPC assets35/35 vẫn đạt sau cập nhật fixture quote. Fixture conservation mint quote từ helper chỉ để giữ đúng phạm vi test; menu/transport thật có strict, runtime và browser riêng.
- npc-operation6/6, outbox16/16, controller19/19. Bổ sung đủ4family phục hồi lost ACK, giữ highUID và chặn callback/response cũ.
- Runtime41/41 qua Worker/auth/D1 thật cục bộ. Receipt mua đồ vàng và đúng bag attributes còn sau workerd disk restart, replay ACK cũ không trừ Tiền Đồng lần hai; crossNPC sau commit409. Các kiểm capacity/CID/storage failure cũ còn đạt.
- Chromium5/5 qua production Net/Worker/D1. Ca mới route.fetch nhận200/ACK commit rồi route.abort; pending1. Reload gửi exact packet/token, nhận replayed=true, giữ đúng rolled item, đúng một lần trả phí, canonical DB không đổi và pending0. Fixture server tự dừng; handle terminal exit0. Xem current-e50-browser-observed.md.
- JS reviewer tự chạy13replay/6helper/16outbox/19controller/41runtime và duyệt sau sửa finding. Python reviewer duyệt diff browser/syntax/cleanup. Logs current-e50-* giữ kết quả cuối.

## Phát hành và handoff

Server/client cần cập nhật cùng hợp đồng; tab cũ thiếu token nhận409 và phải tải lại client. Không cần migration schema mới: dùng srv.npcOps đã bảo vệ. Không rollback về worker không hiểu family vang:*; nếu cần lùi tính năng, phải giữ phần đọc/replay receipt tương thích. Không xóa npcOps để mở lại menu vì sẽ làm mất bằng chứng đã tiêu operation.

sessionStorage phục hồi trong phiên tab; đóng hẳn phiên tab không bảo đảm giữ pending. Canonical tài sản và receipt server vẫn bền. Khoảng cách/vị trí NPC chi tiết, các writer npc-hang/sự kiện/công trạng chưa có cùng receipt và parity đầy đủ vẫn tiếp tục audit.

E09 vẫn OPEN: probe zone19/template11/cấp30 còn195EXP+118lượng khi không actor/hit evidence; case319không tái hiện. Combat/death/reward authority và client migration là các gate riêng chưa hoàn tất. Không deploy production trong phase này.
