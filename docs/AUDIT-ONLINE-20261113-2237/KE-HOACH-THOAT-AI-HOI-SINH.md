# F26 — Vượt Ải và Viêm Đế, sau 444bf10

Turn trước là tiến triển: đã commit server/client revive public/ferry/PH, chứng cứ native restart và ba browser mode. Goal đầy đủ không đổi; staging luồng khác phụ trách. Mọi báo cáo phase phải kèm ảnh minh chứng.

## Kết quả kiểm source

VA hiện ghi nhân vật rồi ghi lịch sử thành hai bước, chưa có run UUID; completion/death đều trả thưởng từ D1 D.ket. VD có run UUID và history cùng CAS; exit sống hỏi DO bằng UID/slot/CID/run, death bỏ phần thưởng và không cần phòng còn hoạt động. Cả hai API death chỉ transfer, chưa hồi HP. Main gọi thẳng API cũ; sau khi chặn HPdương tự hồi sinh, các đường này cần nối giao dịch revive thực, không được bỏ để đóng guard.

## Thứ tự thực hiện

1. RED `activity-travel.mjs`: info/run, VA death+healthy exit/reward, VD death khi phòng unavailable+healthy exit/partial reward, missing/malformed result, rollback history, replay qua alias, oldrunA/newB và unsigned/health-mode rejection.
2. Module mô tả/settle activity dùng state của hàng D1 hiện tại. NewVA cấp UUID; legacy run có token băm ổn định theo CID và record, không tin run do client tự tạo. Info chỉ đọc, mutation dùng shared registered stream/seq/CID/source epoch +run +death token khi revive. Public/ferry/PH fingerprint cũ phải giữ tương thích packet pending đã lưu.
3. `activity-exit` dành cho người sống, giữ nguyên HP/buff; `revive` dành cho corpse, heal theo server policy. VA giữ completion reward hiện có; VD death không thưởng, exit sống hỏi kết quả DO đúng owner/CID/run và fail closed khi chưa lấy được. Close run, count/history, resource/reward, vị trí/epoch/health và receipt trong một batch/CAS. Alias `/vuot-ai`, `/viem-de` phải đi cùng ledger, không còn bypass death/exit cũ.
4. Nối queue/Main/ViemDe cho manual death, timeout/auto exit và replay khi reload; kiểm deferred response ordering. Giữ mọi luồng hợp lệ và ảnh UI thật, không dựng UI chỉ để chụp.
5. Strict, native D1/restart/concurrency/multiaccount/rollback/DO ownership và browser actual API entry/lostACK/reload. Review JS/SQL trước commit; hand-off gồm hash, ảnh, giới hạn và rollback. Không deploy staging.

## Giới hạn không được đánh tráo

D1 marker chết hiện vẫn xuất phát từ báo máu đã kẹp của client; chưa chứng minh server combat/death cause. VA xongDot và accepted-kill progression là phần quyền tiến độ cần kiểm tiếp, không được gọi D.ket là bằng chứng hoàn tất chiến đấu thật chỉ vì nó nằm trong D1. TK còn local respawn/room generation; rawzoneguard, 100người/60vòng1Hz, AI/range/skill, Assets-edge/vận hành vẫn mở. Nếu checkpoint của VA/VD hoàn tất cũng không đóng F26 hoặc goal tổng.

Checkpoint exit/revive đã kiểm chứng tại KHAC-PHUC-THOAT-AI-HOI-SINH.md: strict11, native5fullHTTP/DOadmission/restart và hai browser mode, cùng resource/transaction hồi quy. Cuộc đua old-world pulse được tái hiện và chặn cho VA/VD còn run; chưa được coi rawguard toàn game. Entry sharedintent/barrier, signedorphanrecovery và các gate trên là việc kế tiếp. Báo cáo có ảnh trước/sau cùng tài liệu.
