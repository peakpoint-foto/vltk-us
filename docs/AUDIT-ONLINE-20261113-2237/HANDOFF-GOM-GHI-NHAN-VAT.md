# Bàn giao phase gom ghi nhân vật — 14/11/2026

## Kết quả và quyền triển khai

Phase này hoàn tất triển khai và kiểm an toàn local. Chat khác phụ trách staging theo lựa chọn của người dùng; chat audit không deploy phase này. Chưa có bằng chứng edge cho helper mới, chưa đủ điều kiện phát hành production. Goal audit tiếp tục active.

Nhánh hiện tại: `audit/sn-mcv-combat-budget`. Mốc trước triển khai: `009dda2`. Commit chứa tài liệu này là mốc bàn giao phase; tra bằng `git log --oneline -- docs/AUDIT-ONLINE-20261113-2237/HANDOFF-GOM-GHI-NHAN-VAT.md`.

## Thay đổi sản phẩm

`backend/src/character-write-batch.js` gom các UPDATE độc lập theo binding DB, tối đa 16 job hoặc 512 KiB JSON UTF-8, cửa sổ 5 ms. Một JSON vượt giới hạn đi riêng. Không có request context thì ghi riêng, không chia sẻ vòng đời giữa request.

Mỗi UPDATE giữ điều kiện user/slot/id/ver, tăng version và cập nhật thời gian. `meta.changes=0` chỉ báo xung đột cho job tương ứng; job hợp lệ khác vẫn thành công. Chấp nhận changes dương do trigger. Nếu native batch ném lỗi hoặc có kết quả success=false thì mọi job nhận lỗi. Thiếu/sai metadata không được xác nhận thành công. Không tự ghi lại khi mất xác nhận: dữ liệu có thể đã commit, phải đọc lại/version CAS ở lần xử lý kế tiếp.

`room-rewards.js` chỉ gọi helper khi không còn SQL bổ sung trong commands. Nhận receipt, cập nhật kho và các thao tác nhiều statement vẫn dùng transaction cũ. Router truyền ctx, nhịp chuyển context vào mutation. Các caller không truyền context vẫn hoạt động bằng lô riêng.

Ở workerd, shared promise hoặc waitUntil đơn thuần không đủ giữ việc ghi của request khác khi chủ request rời kết nối. Mỗi caller hiện có timer xác nhận riêng 30 giây và waitUntil giữ promise; lỗi vẫn trả về caller. Hết thời gian chờ không đồng nghĩa rollback, không được tự phát lại thao tác theo giả định chưa ghi.

## Kiểm chứng an toàn

- Unit helper: gom lô, CAS cạnh tranh, stale xen kẽ, giới hạn số lượng/byte Unicode, JSON lớn, không context, lỗi DB, mất xác nhận sau commit, timeout rồi commit muộn, trigger changes dương, success=false làm cả lô thất bại. Test success=false chạy RED trước sửa.
- workerd/D1 thật local: 5 tình huống cùng lô gồm hủy request thứ nhất, thứ hai, cả hai, một hàng bị đổi version và lỗi SQL trigger. Kiểm response còn kết nối và dữ liệu/version sau khi hủy. Cả 5 đạt.
- `put-position.mjs`: 8 nhóm đạt; `room-reward-atomic.mjs`: 14 ca đạt; `reward-atomic.mjs`: 7 ca đạt; `qc-storage.mjs`: 15 nhóm đạt; `zone-authority.mjs`: 9 nhóm đạt.
- `ws-runtime.mjs` trên snapshot cuối: 15 nhóm workerd/WS/DO đạt, exit 0, đã dispose.
- Review code/JavaScript/SQL đã kiểm CAS, transaction và vòng đời request. Review JavaScript cuối xác nhận không còn blocker, unit đạt.

Chạy unit từ WEB VERSION: `node --import ./backend/test/register.mjs backend/test/character-write-batch.mjs`. Runtime cần AUDIT_TOOL_MODULES trỏ thư mục có miniflare/esbuild; chạy `node backend/test/character-write-cancel-runtime.mjs` và `node backend/test/ws-runtime.mjs`. Không dùng remote binding.

## Tải local và giới hạn

Harness gửi nhịp HTTP và đọc trạng thái QC qua WS mỗi vòng, các người dùng bắt đầu vòng đồng bộ; mỗi mức chạy khoảng 60 giây và yêu cầu ít nhất 60 vòng. Đây là profile local workerd/D1 mô phỏng với fixture, không phải công bố CCU production.

| Mức | Vòng | Thời gian | Nhịp p95 | WS p95 | Kết quả cadence |
| --- | ---: | ---: | ---: | ---: | --- |
| 30 | 60 | 60,009 s | 637,99 ms | 70,13 ms | Đạt |
| 60 | 60 | 60,347 s | 1.232,33 ms | 136,86 ms | Đạt theo số vòng; p95 vượt 1 giây |
| 100 | 43 | 61,124 s | 1.499,84 ms | 165,25 ms | Chưa đạt |

Report `presence-load-1ef5ec06-b16f-4dd9-b7a0-d0facdf717df.json` kết thúc failed/exit 1 tại mức 100, đã dispose. Bundle SHA256 `93bac69cb9278978d2b5ef1d0e4739bc48f30f7ef27167b543c654a477587065` đã có context/timer; khác bản cuối ở kiểm success=false bổ sung sau đó. Không thay benchmark để làm gate xanh.

Report profile `presence-load-4e34e5f2-1ed8-477e-8fcc-c0e97a22575b.json` có 30 người/60 vòng, nhịp p95 579,65 ms; bản gom ban đầu trước sửa vòng đời request. Chỉ dùng để phân tích, không làm bằng chứng bản cuối. Baseline trước gom ghi từng không đạt ngay ở 30 người, chi tiết trong KIEM-CHUNG-TAI-HIEN-DIEN.md.

## Hướng tiếp tục và bàn giao staging

1. Profile mức 100 trên bản cuối để xác định phần chờ D1/DO/đọc hoặc ghi; giữ gate tải mở. Không nâng giới hạn lô chỉ để cải thiện một lần đo, không bỏ CAS/receipt transaction.
2. Luồng staging hợp nhất source rồi kiểm reader/writer QC tương thích. Xem BAN-GIAO-XUNG-DOT-STAGING.md về lỗi qc-storage-version khi các bundle bị deploy xen kẽ. Không dùng kết quả edge cũ để xác nhận helper mới.
3. Khi staging thống nhất, chạy lại kiểm contributor/claim/di chuyển bằng qc-staging-contributors.mjs rồi profile phù hợp; ghi rõ version thực tế. Production chưa thay đổi bởi phase này.
4. Soak lease 3 giờ đang chạy riêng, session 54341; chưa được gọi PASS trước khi xong reconnect/revoke và số lease về 0. Bundle soak cũ SHA256 `67a6bb76c8297b241527ef159e8e5ca7bf3b6814f37a3b6bab1fb5e31ec9ff78`, không chứa helper này hoặc sửa unknown-room sau đó.
5. Tiếp tục các gate combat/vị trí/tầm đánh/cổng bản đồ, retention/outage/cost và manifest cuối trong tài liệu gốc. Kết quả phase không đóng toàn goal.

Đã tiếp tục mục 1 sau commit df84b1d: profile riêng 100 và phase giảm ghi dọn đồ đất tại PROFILE-100-VA-KE-HOACH-DON-DO-DAT.md, KHAC-PHUC-TAN-SUAT-DON-DO-DAT.md. Ghi dư thừa giảm nhưng cadence 100 vẫn chưa đạt. Những thay đổi sau mốc phase cần được hợp nhất khi luồng staging dựng bundle.

Checkpoint soak quan sát lúc 11:38 giờ Việt Nam: elapsed 4.140.041 ms, 4.141 pulse và 3 lease còn hạn. Phiên 54341 vẫn chạy; chưa hoàn tất bài 3 giờ. Report đích nằm ở `C:/Users/Admin/AppData/Local/Temp/vltk-budget-stage-0000290a47c5473d9f790222b251937d/docs/AUDIT-ONLINE-20261113-2237/lease-soak-10800000.json`. Không khởi động lại bài chỉ vì chờ quan sát hết hạn.

Các phase tiếp nối đã commit/kiểm local: đọc xác thực phiên/khóa cùng snapshot (KHAC-PHUC-DOC-PHIEN-VA-KHOA.md), rồi F12 làm mới quyền combat của socket và chặn idle read ghi đè (KHAC-PHUC-CHI-SO-COMBAT-CU.md). Luồng staging cần lấy đủ source cuối và chạy lại edge; chưa có bằng chứng deploy cho các phase này.

Checkpoint 11:54 giờ Việt Nam: soak 54341 vẫn live, elapsed 5.160.034 ms, 5.161 pulse và 3 lease còn hạn; chưa xong 3 giờ. F12 GREEN 1561023 đã qua 7 nhóm snapshot/16 nhóm native, profile 100 cuối b89d5585 vẫn failed (36 vòng). Tiếp tục ma trận sâu quyền combat, tải và các gate gốc; chưa thể chốt toàn goal.

Tiếp nối F13: KHAC-PHUC-BAI-QUAI-CHUNG-CHUA-BAT.md thống nhất policy bãi QC đang bật giữa server và svInfo. Bãi chưa bật nhận snapshot rỗng cap=0, không tạo chủ/quái/budget/EXP mới qua lệnh client; thưởng cũ không bị xóa hoặc chặn nhận. Luồng staging lấy source policy mới cùng các guard; không deploy qc-enabled-entry.mjs (chỉ là entry inspector/seed cho kiểm local).

F14 GREEN 529a426 tại KHAC-PHUC-PRESENCE-SAU-COMMIT.md tách nguồn thưởng /nhip và projection /hien-dien, chỉ phát tọa độ/tr đã commit. Có shape name/tr thật cho client, giữ ten/o/s tương thích. Khi dựng staging phải lấy cùng Worker + DO; không trộn hợp đồng cũ. Native hai tài khoản 3 nhóm, WS 16 nhóm và inventory 12 ca đạt; profile 100 cuối b6434399 vẫn failed (34 vòng). Người dùng chọn dự đoán hiển thị rồi chỉnh theo server; toàn thiết kế và các bước ledger/AI/tầm đánh còn mở ở THIET-KE-QUYEN-VI-TRI-VA-TAM-DANH.md.

## Hoàn tác và phối hợp source

Helper không đổi schema hoặc định dạng dữ liệu. Nếu cần bỏ gom, quay về đường UPDATE + chanNT + chayNT trước phase tại room-rewards.js, giữ CAS và transaction receipt. Kiểm lại unit/runtime trước triển khai. Không hoàn tác cả nhánh vì có nhiều phase audit khác và thay đổi của chat khác.

Thay đổi NPC/revive tại nhip.js, npc-luck.js và giao diện main.js thuộc chat khác, không nằm trong commit phase này. Khi dựng artifact phải xác định chính xác snapshot đã hợp nhất. Bản kiểm local phase xuất từ Git index vào `E:/ALL JX/NEWEST/.audit-release/combat-2825d01`, không dùng toàn bộ working tree có thay đổi xen kẽ.

F15 bước 2a tại KHAC-PHUC-SNAPSHOT-ACTOR-COMBAT.md đọc snapshot auth+actor ngay trong hàng đợi, lưu fence incarnation/version/digest bền cùng combat, chặn dữ liệu đã cũ lúc chờ và phiên/lease đã hết hạn. Native queue/restart/rollback, WS 16, SN 4 và MCV 5 nhóm đạt. Profile 100 cuối 3b400cb3 failed 10 vòng; không đóng tải. Bước 2b chuyển bãi, đường đi/cổng, AI, dự đoán client và tầm đánh vẫn mở. Luồng kia triển khai staging; reader cũ không đọc actorView v2, cần cutover cùng thế hệ và rollback tương thích, không xóa receipt/fence.

F16 tại KHAC-PHUC-MOC-CHUYEN-BAI.md đồng bộ viTri/srv.vt tại chín đường chuyển bãi server; chặn tọa độ xa ở pulse đầu và sai mốc khi chuyển cùng bãi. 12 nhóm strict, các hồi quy và native TK 6 đạt. Chưa đóng quyền chuyển bãi/cổng/tầm đánh; phát hiện schema phong_hoa/vuot_ai còn thiếu, cần migration/native riêng. Luồng kia tiếp tục giữ staging.

F17 tại KHAC-PHUC-SCHEMA-PH-VA.md bổ sung bảng/index phong_hoa/vuot_ai còn thiếu và bỏ DDL fixture F16. Schema 4, transfer 12, zone 9 và native PH/VA 4 đạt trên DB khai báo mới. Migration 0017 chỉ thêm, phải kiểm shape/index/duplicate legacy trước cutover; không tự xóa lịch sử. Chưa deploy hoặc đóng quyền hoàn thành/thưởng/chuyển bãi. Goal và các gate cuối tiếp tục mở.

F18 tại KHAC-PHUC-TUYEN-DI-SERVER.md nối tuyến walkable server vào nhịp cùng bãi có profile, dùng metric y×2, không cắt góc và charge đủ đường vòng. Unknown giữ vị trí/không strike; anchor legacy không được chữa bằng client. Geometry 5 nhóm (512 mask), API 5, native geometry 5/presence 3 và các hồi quy đạt. Profile 100 vẫn failed 8 vòng. Chuyển bãi/bootstrap, terrain toàn bản đồ, sửa anchor legacy, AI/tầm đánh và gate cuối tiếp tục mở; chưa deploy.

Bài soak 3 giờ session 54341 đã terminal exit0: đủ 10.800.001 ms, reconnect/revoke active+idle đạt, lease cuối0, đã dispose. Chi tiết và raw report tại KIEM-CHUNG-LEASE-3-GIO.md / lease-soak-10800000-67a6bb76.json. Chỉ xác nhận bundle cũ 67a6bb76; không coi là kiểm HEAD/F12–F18 hoặc khả năng chịu tải. Các checkpoint trước nói đang chạy là lịch sử; goal/gate phát hành vẫn mở.

F19 tại KHAC-PHUC-TERRAIN-DU-CLIENT.md mở terrain đủ55bãi client (10.483.712 ô đối chiếu thật), missing terrain cùng bãi giữ unknown. Server transfer và DTO dùng cùng điểm đi được; TK theo hậu doanh phe, VD/PH về Biện Kinh5052,5022. Native55map/TK/PHVA/presence đạt; profile100 cuối eecb2193 failed timeout10s ngay vòng đầu. Chưa deploy; public transition/bootstrap/legacy/cổng/AI/tầm đánh và các gate cuối vẫn mở.

F20 tại KHAC-PHUC-GOM-GHI-HIEN-DIEN.md gom ghi online độc lập, giữ await/ACK theo từng request bằng trạng thái job; sửa throttle lẫn DB, retry sau lỗi và thứ tự timestamp. Unit8, nativecold40/retry16, deadlineNode30giây và hồi quy đạt. Profile100cuối9f54b73e vẫnfailed9vòng/60,6s, đủ100online row, 100cập nhật gom7D1batch. Chưa deploy; tiếp tục đo read/queue/transaction và kiểm vòng đời chờ ghi nhân vật, giữ toàn gate còn mở.

F21 tại KHAC-PHUC-ACK-GHI-NHAN-VAT.md sửa ACK ghi nhân vật: nativeRED40caller làm8UIDcuối timeout, bản plain-state/caller-owned poll đã đạt cold40/CASđộc lập/rollbackretry. NativeHTTP thật quan sát40bodycancellation trướcD1gate, saurelease40write lưu đủ (signalAborts0, không nhận là request.signal proof). DeadlineNode30s chứng minh commit cũ còn được giữ và lateCAS0không đè retry mới. Nativeinventory12/presence3/thuongatomic14 đạt. Profile100cuối696223e2 vẫnfailed11vòng/64,3s; staging luồng kia phụ trách, toàn gate cuối vẫn mở.

F22 tại KHAC-PHUC-NAP-PHONG-HOA.md chỉ nạp trận PH ở nhịp580 và WS580 đã xác thực. StrictRED6lượt đọc thừa, GREEN phòng thường0; nativeHTTP/WS khôi phục Map, PH10/presence3 đạt. Profile100 40a2418a không còn phong_tt nhưng vẫnfailed10vòng/67s; không đóng gate tải hoặc coi là benchmark cải thiện. Tiếp tục đo ground_items/queue, giữ quyền nhặt/transaction. Không deploy; staging luồng kia và goal tổng vẫn mở.

F23 tại KHAC-PHUC-DOC-VAT-PHAM-DAT.md gom snapshot vật phẩm theo owner I/O thực tế/DB/bãi, tách cohort trước SQL và lọc expiry tại ACK. Bản polling gây timeout đã loại sau trace; bản Promise trong cùngDO/Workerctx riêng đạt native100->1query, DOcancel40, deadline30s, inventory12/presence3/ground10. Profile cuối d37869c1 hoàn tất900pulse/900WS,15query,9vòng/63,67s; vẫnFAILED1Hz, không đóng tải/edge. Tiếp tục đo queue/QC/claim, giữ nguyên quyền/transaction. Commit riêng và hand-off có hash/rollback; staging vẫn do luồng kia.

F24 tại KIEM-CHUNG-CPU-VA-HANG-DOI-QC.md thêm profiler native tùy chọn, check hạn10s của discovery/body, lifecycle và recursive summary đạt. Profile81acda8c cùng Workerhash F23 lấy25.872samples,1.000pulse/1.000WS/10vòng65,2s, vẫnFAILED1Hz; phần lớn mẫu chưa gán được source, chưa đủ quy nguyên nhân chính cho capture/save/D1. Không sửa sản phẩm từ suy đoán. Gate tải giữ mở; tiếp tục ledger/chuyển bãi công khai/bootstrap/legacy/cổng theo thiết kế, rồi AI/dự đoán/tầm đánh. Staging luồng kia.

F25 tại KHAC-PHUC-KHOI-TAO-VI-TRI.md cấp spawn server53 từ revive/map, khởi tạo/sửa anchor cùng giao dịch mở cursor trước client dựng world; giữ clock hợp lệ, chặn raw missing/partial mismatch và malformed-clock free anchor. Strict/CAS/consumer/native bootstrap/inventory12/presence3/geometry55/restartdrink5 đạt. Bundlecuối3e634817; profile e427b649 vẫnfailed11vòng/65,63s. ACKrace cũ đã đối chứng baseline còn mở; publictravel/XaPhu/phù/return/cổng, AI/tầm đánh và gate vận hành/edge chưa đóng. Không deploy, staging luồng kia.
