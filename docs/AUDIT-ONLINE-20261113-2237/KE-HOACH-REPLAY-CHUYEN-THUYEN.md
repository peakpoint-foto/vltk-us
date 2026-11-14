# F26 — nối replay chuyến thuyền, chưa chốt phase

Sau bba9d4f. Giữ đầy đủ client/server/guard/AI/tải/vận hành trong goal; không deploy staging. Trước sửa: PLD có CAS và UUID pin trong một request nhưng bỏ qua packet intent/trip xuyên HTTP. Retry boarding trả409 thay vì ACK; cancelA sau khi đã có tripB có thể hủy tripB.

## Contract cần nối

- Dùng cùng srv.travel ledger/registered stream/seq/transferEpoch với publictravel, namespace fingerprint ferry/viec/ben/trip/from/epoch. Queue client thêm kind=ferry và POSTtravel delegate cùng handler PLD; không cho raw /pld mutation thiếu intent trở thành đường bypass.
- Mutating di/ve/cap/huy/chet/recover yêu cầu snapshot trip token khớp. Chuyến mới UUID; legacy chưa có UUID lấy token ổn định từ hash snapshot ticket. Cũ còn last receipt thì ACK/current canonical position, không chạy lại hành động; seq cũ hoặc lệnh mới nhắm trip cũ phải từ chối dù client gửi epoch mới.
- Item/fare/ticket/viTri/srv.vt/epoch/receipt chỉ một CAS UID/slot/CID/ver. Early cap hoàn tất một no-op intent (receipt, không tăng epoch/refill credit), báo moved=false để giữ world; không bỏ trống seq rồi cho client phát seq tiếp.
- mo/lich là read-only. Paid legacy ở đúng bến trả hint recover+trip token, sau đó client gửi hành động có intent. Boat orphan cần đường thoát server quyết định, không heal/thưởng; không teleport trong query không có intent.
- Response thành công/từ chối phải coherent nv/drinks/character/canonicaldi/ACK, schedule của chuyến hiện tại. Main callbacks menu chụp trip token từ response, timer dùng token lịch; không lấy lệnh hủy cũ ghép với trip mới.
- Client public queue/unknown pause/reload recovery được tái dùng cho ferry; startup phải dựng đúng saved boat/north, không fallback thành vì cờ pld cũ thiếu sau cap. Load boat lấy lại lịch; các bản ghi orphan/legacy phải có recovery có intent. Chưa bật rawzoneguard cho tới khi revive/private matrix hoàn tất.

## Kiểm chứng bắt buộc

RED plD replay xuyên HTTP: duplicate boarding, cancelA→tripB, nonce khác còn last receipt, mature/earlycap, northreturn, unsigned mutation, legacyquery/recover, rollback. Sau đó giữ toàn PLD geometry/owner/dead/CAS groups bằng fixture có server-issued intent, không tắt các invariant cũ để làm xanh. Native Worker/D1 nhiều request/concurrent/restart và actual Main lostresponse/reload/boat schedule/cancel-old-trip; review JS/SQL/Python thích hợp, hand-off/hash rồi checkpoint. Toàn F26 vẫn cần revive/caller matrix/guard/100load và các gate tổng.
