# E51 — Mua bán, ghép và đổi điểm có ACK bền

Baseline ea49897; RED0704b2e có2ca đạt/9ca lỗi qua handler/schema thật. Nhánh audit/online-economy-replay. Chưa deploy production.

## Lỗi và bản sửa

Yêu cầu lặp trong npc-hang trước đây có thể mua/bán/ghép thêm lần nữa hoặc trừ Tống Kim/Phúc Duyên lần hai. Slot ép bằng |0 có thể biến4294967296 thành0; số dư Tống Kim3.000.000.000 cũng bị cắt signed32 khiến không dùng được số dư đang lưu.

Bốn family hang:thao-duoc/tuy-tien/duoc-su/nong-dan dùng menu quote HMAC theo rawCID/family/revision/fingerprint túi và receipt E46/E50. Slot chỉ nhận integer0..2 nguyên gốc. Số dư TK phải là safe integer không âm, không wrap32bit. Lookup NPC dùng own-property và bỏ metadata keys; không cấp family tùy ý từ prototype.

Mua, bán, ghép và đổi Phúc Duyên lưu receipt với hero/items/currency trong cùng character CAS/batch. Đổi Tống Kim thêm UPDATE điểm có điều kiện và chanNT vào chính batch đó. Lỗi ghi hero hoặc điểm làm rollback cả item, receipt và debit; một writer ngoài tiêu điểm trước batch không để lại item hay receipt tiêu dở.

Replay kiểm CID/version hiện tại, trả ACK cũ và canonical hero, không chạy lại debit hoặc cấp món. Được replay sau khi đã rời map, còn mutation mới vẫn cần đúng map NPC. Bounded window8 và revision dùng chung với các family trước tiếp tục chặn token đã nghỉ. Không thay giá, công thức hoặc cấu hình NPC hiện hữu.

Net.npcHang dùng outbox sessionStorage: lưu packet trước gửi, exact replay trước menu mới, ACK khớp mới xóa. Menu callback giữ quote và owner hero/world/slot; phản hồi muộn không tác động nhân vật khác. Legacy web npcHangAct không có quote chỉ mở menu mới, không tự thực hiện giao dịch. Native gateway giữ packet hiện hữu. main.js/net.js giữ CRLF theo byte.

## Kiểm chứng

- Goods replay11/11: mua/bán/ghép, TK/PD, tất cả menu, inherited names, raw slot/identity/CID/crossNPC, TK failure injection, external point spender, số dư lớn và replay sau map/gold change. New packet fixture chỉ dùng quote thật từ menu, không còn fallback placeholder của RED.
- Outbox20/20 và controller24/24; bổ sung4family và quote/late-owner guards.
- Inventory26/26 và workerd inventory12/12. Test concurrency theo hợp đồng mới: cùng packet trả2ACK nhưng debit/item chỉ1; lấy quote mới mới có lần đổi chủ ý tiếp theo. Không tự xin quote mới để che lỗi409 của một yêu cầu cũ.
- NPC runtime42/42: TK2000→1500 và một item, receipt+hero+TK balance giữ nguyên sau workerd disk restart và exact replay cùng ACK ID.
- Chromium6/6 qua production Net/Worker/auth/D1. Ca mới lấy quote/cost thật; route.fetch200/ACK commit rồi abort; pending1. Reload exact packet, replayed=true, chỉ một item, TK giảm đúng500, menu/DB cùng1500, pending0. Server fixture đã dừng exit0. Xem current-e51-browser-observed.md.
- Hồi quy gold replay13/13 và operation helper6/6 đạt. Legacy npchang13ca cũng chạy qua, nhưng dùng TEST_MODE/d1shim nên chỉ là compatibility check, không thay thế strict/runtime chứng minh tài sản.
- JS reviewer tự chạy goods11/outbox20/controller24/inventory26/inventory-runtime12/NPC-runtime42, duyệt. Python reviewer duyệt browser diff/syntax/cleanup. Logs current-e51-*.

## Handoff

Giữ cấu hình npc-hang.json và các chú thích nguồn cũ: nguyên liệu rượu bán thêm cùng một số mã món là phần web đã ghi rõ, không tuyên bố các phần đó mới được chứng minh giống native qua phase receipt. Server/client cần cập nhật cùng hợp đồng token; tab cũ cần tải lại. Không có migration schema mới. Không rollback về worker không hiểu family hang:* hoặc xóa npcOps; cần bản giữ khả năng đọc/replay receipt tương thích.

sessionStorage phục hồi trong phiên tab; server giữ canonical tài sản/receipt độc lập. Checkpoint không đóng các writer kinh tế khác hoặc E09. Probe E09 vẫn tái hiện195EXP+118lượng tại zone19/template11/cấp30 mà không actor/hit evidence. Tiếp tục audit các NPC còn lại và combat/death/reward authority; chưa deploy.
