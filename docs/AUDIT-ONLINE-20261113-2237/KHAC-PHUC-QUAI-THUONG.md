# Kiểm quyền dữ liệu quái và thưởng

Tiếp nối KHAC-PHUC-MA-TRAN-QUYEN.md. Goal vẫn active; không deploy production.

## F07 — Chủ bãi tự khai thuộc tính và hệ số thưởng

Trước sửa, dù đã có kiểm chủ bãi, qcSinh vẫn nhận tpl/lvl/HP/boss/ta do client khai. Test RED tạo được template999999 và quái có cờ boss/elite ngay khi chưa có kill nào. Đây là đường tăng thưởng/giảm độ khó do client kiểm soát, không chỉ sai lệch hiển thị.

Đã thêm backend/src/quai-chung-config.json được sinh từ map nguồn trong repo bằng tools/sinh-quai-chung.mjs,45 profile có hash SHA256 nguồn. Server quyết định template hợp lệ, cấp trung điểm của dải map, hệ ngẫu nhiên0..4 và HP chính xác từ mobhp; bỏ cấp/HP client khai. Bãi319 hiện cấp75, thay vì tin cấp60 hay1 do client gửi.

Quái thường bị giới hạn cap8 hiện server yêu cầu client duy trì; cap tổng60 vẫn làm lớp chặn phụ. Thủ lĩnh cần250 lần hạ quái không phải thủ lĩnh do server đếm, chỉ có một thủ lĩnh cùng lúc và tiêu credit một lần. Tinh anh hiện chưa được cấu hình trong luật server nên request tự bật ta bị từ chối. Tọa độ phải hữu hạn và trong biên1e6; đây là kiểm định dạng/biên, chưa phải xác nhận phạm vi spawn trên bản đồ.

Các test cũ dùng bãi61/62 không có profile đã chuyển sang bãi319 hợp lệ, HP assertion lấy bảng server theo hệ. Không thêm fixture cho phép dữ liệu client trở lại làm nguồn quyền quyết định.

## F08 — Trùng mã đòn nhân đôi thưởng

PoC local trước sửa: qcd chứa hai entry cùng mobID, đòn server đủ hạ mob; reward14054 so với7027 của một entry. Vòng lặp cũ đưa cùng object vào danh sách chết hai lần rồi thuong hai lần.

Đã dedupe ID trong gói và bỏ quái HP<=0. Mỗi quái chỉ bị xóa/thuong/tăng credit một lần. Packet tiếp theo không còn thấy ID đã xóa. Không thay công thức EXP để che lỗi.

## Kiểm chứng

- qc-authority hiện6 ca: profile khớp nguồn; HP/level/template không theo client; boss/elite chưa đủ điều kiện bị từ chối;250kill hợp lệ cấp đúng một boss; duplicateID không nhân thưởng; malformed array/tọa độ không đổi state.
- qc-permission đạt; quaicung6/6 đạt.
- Mười bộ liên quan đã chạy exit0: qc-authority, qc-permission, quaicung, ws-security, session-security, vong5, boss, phonghoa, tongkim, viemde. Log authority-*.log; ca kiểm hash nguồn mới được chạy bổ sung sau lượt10bộ.
- ws-runtime hoàn tất8nhóm/exit0, thêm assertion quái bãi319 có cấp75 dù client gửi60. Runtime đã dispose, session44732 kết thúc.
- code-reviewer/typescript-reviewer thông qua phần F07/F08; không thấy HIGH/CRITICAL trong thay đổi đã rà. Test hash nguồn là kiểm bổ sung sau review, không đổi sản phẩm.

## Việc phải tiếp tục

1. Đã tiếp tục F09 trong KHAC-PHUC-BAI-PHONG.md: WS ràng buộc nhân vật + bãi kết nối; nhịp/PUT chặn tự vào bãi riêng, kill không chọn được bãi. Di chuyển giữa bãi công cộng vẫn do client đề xuất; kiểm cổng bản đồ/điều kiện dịch chuyển chưa hoàn tất.
2. F10 trong KHAC-PHUC-NHIP-DANH.md đã thêm ngân sách đòn quái chung theo nhân vật, dùng chung socket/nối lại; không còn nhân sát thương tùy số gói. Phạm vi đánh, dữ liệu vị trí quái, mô hình chiêu/tốc đánh đầy đủ và các message khác vẫn cần xử lý. Mỗi message có rate limit không tự chứng minh tốc độ combat hợp lệ.
3. Profile có45map nhưng chỉ319 đang được svInfo bật chung; cần giữ nguyên sự thống nhất khi bật thêm map. Sinh lại profile khi map nguồn đổi; test hash sẽ phát hiện dữ liệu không đồng bộ.
4. Đã thêm bound hàng chờ, bỏ duyệt lại receipt đã publish và sửa race mất EXP tại KHAC-PHUC-HANG-CHO-THUONG.md. Lease đã kiểm local 330 giây với ba phòng tại KHAC-PHUC-LEASE-VA-SECRETS.md. Cửa sổ trước publish, lưu bền kill, mọi vòng đời room/timer, receipt retention và tải nhiều người/vận hành dài ngày vẫn cần hoàn tất.
5. Assets/header/cache đã kiểm local với plugin Assets thật và sửa hai đường thiếu header tại KHAC-PHUC-ASSETS-HEADER.md. Đã có snapshot secrets che dữ liệu tại KHAC-PHUC-LEASE-VA-SECRETS.md; chưa duyệt hết ứng viên. Manifest đầu vào local 21.478 asset/158 nguồn Worker, hash và đối chiếu bốn cảnh báo văn bản ở KHAC-PHUC-MANIFEST-VA-PHAN-LOAI-SECRETS.md. Ma trận handler sâu, kiểm mọi tham chiếu asset, build/hashes cuối cùng sau mọi sửa và các gate online vẫn chưa hoàn tất.

Không dùng build/dry-run trước F07 làm artifact phát hành mới. Production giữ nguyên.

Tiến độ mới nhất: KHAC-PHUC-NHIP-DANH.md (F10 ngân sách combat quái chung); F09 ở KHAC-PHUC-BAI-PHONG.md. Goal tiếp tục active.

Đã bổ sung schema Tống Kim, bỏ fixture và kiểm workerd tại KHAC-PHUC-SCHEMA-TONG-KIM.md. Đường thưởng phòng đang được chat kinh tế sửa đồng thời, cần kiểm chứng trạng thái cuối trước khi đóng mục qcCho/nhận thưởng.

Header/cache local mới nhất: KHAC-PHUC-ASSETS-HEADER.md. Bộ thưởng hiện tại14ca đạt nhưng chưa đủ để đóng memory/budget/vòng đời hàng chờ.

Hàng chờ/EXP cập nhật14/11: KHAC-PHUC-HANG-CHO-THUONG.md;15ca budget và14ca atomic đạt, runtime24kill xác nhận168.648EXP không mất/nhân khi retry. Các gate nêu trong tài liệu đó vẫn mở.

Đã sửa publish thưởng QC cho người góp sát thương đã rời socket tại KHAC-PHUC-THUONG-CONG-HIEN-IM-LANG.md: hai tài khoản runtime xác nhận cả hai receipt bền trước nhịp của người rời. Cửa sổ crash trước publish vẫn mở. Manifest Worker trước sửa cần sinh lại ở gate cuối.

Tiếp nối tại KHAC-PHUC-LUU-BEN-KILL-QC.md: QC commit kill, budget đòn và receipt trong cùng giao dịch DO trước broadcast; 14 nhóm storage và runtime ba lượt khởi động đạt. Mục crash trước publish ở ghi chú trước đã có ranh giới commit cho QC, chưa áp dụng đủ mọi loại quái hoặc kiểm cưỡng bức dừng tiến trình. Retry nền, retention và tải lớn vẫn mở.

Retry nền QC đã bổ sung tại KHAC-PHUC-RETRY-NEN-QC.md: alarm được đặt cùng transaction receipt, có backoff bị chặn trần và hủy khi hết việc. Runtime không có traffic sau restart tự publish sau D1 recovery, không cộng EXP hai lần. Retry/outbox các loại quái khác, outage/tải dài hạn, retention và gate cuối vẫn mở.

Săn Nhím đã có commit kill/counter/receipt và dùng chung retry tại KHAC-PHUC-LUU-BEN-SAN-NHIM.md; runtime restart/idle alarm và nhận EXP một lần đạt. Quota theo ngày/từng nhân vật của SN chưa được chứng minh; quái cảnh, retention và gate cuối còn mở.

Quota SN đã tiếp tục tại KHAC-PHUC-QUOTA-SAN-NHIM.md: ledger ngày UTC+7 theo UID/slot/ID nhân vật, đủ ba thì chặn trước HP; runtime hai nhân vật và restart đạt. Legacy thiếu ngày chuyển đối soát, thưởng cũ vẫn nhận được. Cutover dữ liệu không có ledger, retention, chi phí admission, quái cảnh và gate cuối còn mở.

Quái cảnh đã tiếp tục tại KHAC-PHUC-LUU-BEN-QUAI-CANH.md: commit kill/receipt và retry chung, nhập D1 legacy một lần riêng bãi 53, bỏ nuốt lỗi và fallback damage khi thiếu chỉ số. 11 nhóm storage và runtime legacy/restart/WS+HTTP đạt. Cutover writer cũ, cưỡng bức dừng, retention/tải, quyền combat và gate cuối vẫn mở.

Ngân sách đòn đã mở rộng chung QC/SN/MCV tại KHAC-PHUC-NGAN-SACH-SN-MCV.md; thêm dedupe ID MCV HTTP cho hit không chết. Phase được chốt trên nhánh Git riêng theo yêu cầu, sau đó goal tiếp tục. Quyền skill/vị trí/phạm vi, chi phí admission SN và các gate cuối vẫn mở.

Tiếp tục giảm lời gọi quota SN từ bốn xuống một sau bootstrap tại KHAC-PHUC-TRUY-VAN-QUOTA-SN.md. Partial index chỉ giữ dữ liệu cần đối soát, hai probe đúng ID/NULL không quét lịch sử hợp lệ. Các ca legacy/quota và runtime vẫn đạt; chưa chứng minh chi phí D1 production hoặc đóng gate spam admission.

Admission SN tiếp tục tại KHAC-PHUC-ADMISSION-SN.md: commit credit trước truy vấn quota, gói bị budget từ chối không đọc quota; lỗi truy vấn/nối lại không hoàn credit. Chín nhóm admission, 11 bộ hồi quy và sáu nhóm runtime đạt. Chưa đóng tải/chi phí tổng, quyền combat, retention hay gate phát hành.

Đã kiểm SN bị dừng cả cây tiến trình tại ba mốc đã lưu (kill trước publish, receipt trước claim, EXP sau claim) tại KIEM-CHUNG-DUNG-DOT-NGOT-SN.md; khởi động lại vẫn một receipt/EXP. Chưa kiểm dừng giữa transaction hoặc QC/MCV tương đương; các gate còn lại giữ mở.

Đã mở rộng cùng thử nghiệm dừng cưỡng bức cho QC/MCV tại KIEM-CHUNG-DUNG-DOT-NGOT-QC-MCV.md: alarm tự phục hồi receipt, quái chết không sống lại, EXP nhận đúng một lần; QC giữ sequence và MCV không bị legacy cũ ghi đè. SN được chạy hồi quy. Dừng giữa transaction, outage/tải dài và các gate khác vẫn chưa hoàn tất.

Chuẩn bị retention tại KHAC-PHUC-SO-THU-TU-RECEIPT.md: nguồn DO cấp sequence bền cùng kill, D1 ghi receipt/vị trí nguyên tử và chặn dùng lại sequence. Receipt legacy chưa backfill/xóa. Kế hoạch đầy đủ ở KE-HOACH-RETENTION-RECEIPT.md; checkpoint sau commit, replay guard, batch/lịch dọn vẫn cần triển khai trước khi đóng gate.

Checkpoint/replay guard tiếp tục tại KHAC-PHUC-CHECKPOINT-RECEIPT.md: chỉ tiến sau commit DO bỏ pending, giữ trước lỗ sequence; alarm retry cả khi chỉ còn checkpoint cần ghi. SQL atomic chặn receipt đã nghỉ hưu được tạo lại. Chưa triển khai batch/thời hạn/lịch dọn hoặc đóng gate retention.

Helper thu gọn theo trang tiếp tục tại KHAC-PHUC-DON-RECEIPT-THEO-LO.md: giữ bảy ngày, quét tối đa 100 vị trí/lượt qua cursor, chỉ xóa claimed có checkpoint; giữ SN ngày hiện tại/legacy/pending/quarantine. Chưa nối scheduler/cursor bền hoặc chứng minh tốc độ dọn/tải/cost; gate retention và các gate khác vẫn mở.

Đã nối scheduled handler/cursor bền/lease ở KHAC-PHUC-LICH-DON-RECEIPT.md: tối đa 500 ứng viên mỗi lượt, retry an toàn khi mất xác nhận và không ghi đè chủ mới. Cron cấu hình mười phút, công tắc mặc định tắt; chưa bật online. Tải/outage dài/cost/cutover và các gate còn lại vẫn mở.

Áp lực retention tại KIEM-CHUNG-AP-LUC-RETENTION.md: ba profile local xác nhận tải vừa phục hồi, tải vượt ngân sách tăng backlog/không vòng lại cursor, và lỗi acquire không phản ánh đủ trong counter D1. Đây là slot mô phỏng, không phải CCU hoặc soak nhiều giờ; chưa được bật online hoặc đóng gate tải/cost.

Hai điểm kill scheduler đã kiểm ở KIEM-CHUNG-DUNG-DOT-NGOT-SCHEDULER.md: sau DELETE/trước cursor và sau cursor/trước finish. Recovery bằng bundle sản phẩm chờ lease 120 giây thật hết hạn, giữ EXP/checkpoint và không bù sai bộ đếm sau mất acknowledgement. Không thay thế kiểm giữa SQLite commit, mất điện, outage dài hoặc gate tải/cost/cutover còn mở.

Biên sinh QC tiếp tục tại KHAC-PHUC-BIEN-SINH-QUAI.md: tọa độ nguyên nằm trong kích thước ảnh do server sinh từ hai nguồn bản đồ; từ chối điểm âm/ngoài ảnh và ép kiểu trước khi cấp ID hoặc tiêu credit thủ lĩnh. Đây chưa phải kiểm vật cản, vùng spawn, AI/vị trí hay tầm đánh; các gate còn lại giữ mở.

Ô sinh QC tiếp tục tại KHAC-PHUC-O-SINH-QUAI.md: bitset do server sinh theo GameMap loại ô vật cản và thành phần liên thông bị bỏ, kiểm toàn bộ 2.459.648 ô/45 profile. Chỉ áp dụng đề xuất mới; khu an toàn/vùng spawn riêng, AI/vị trí và tầm đánh vẫn mở.

F11 tại KHAC-PHUC-XOA-QUAI-CO-CONG-HIEN.md: chủ bãi không còn dùng qcBo xóa quái đã có sát thương/người góp công hoặc thủ lĩnh đã tiêu credit. Dọn hợp lệ chỉ giữ cho quái thường nguyên trạng; client tránh gửi lặp yêu cầu dọn quái đã đánh. Lifecycle/AI/tầm đánh và các gate khác vẫn mở.

Đã deploy staging version `97e5d722-c380-43e2-a141-d76f46e497b4` và kiểm có đăng nhập, hạ quái, nhận EXP đúng một lần. Ca hai tài khoản trên edge xác nhận người góp công ngắt kết nối vẫn có receipt trước nhịp claim, cả hai nhận đúng một lần. Chi tiết tại HANDOFF-VI-TRI-VA-STAGING.md. Restart DO, tải dài, quyền combat và gate phát hành còn mở.

Đã chặn nhịp spam cấp lại dung sai di chuyển ở KHAC-PHUC-NGAN-SACH-DI-CHUYEN.md. Ngân sách lưu cùng srv.vt và chỉ hồi theo thời gian server. Cổng bản đồ, vật cản, tầm đánh và quyền vị trí quái vẫn mở.

Phase gom ghi nhân vật local: HANDOFF-GOM-GHI-NHAN-VAT.md. Đã giữ CAS từng job, transaction receipt/kho và kiểm hủy request/lỗi SQL; tải 30/60 đạt số vòng, 100 chưa đạt. Luồng khác giữ quyền staging theo lựa chọn người dùng. Chưa deploy helper này; goal và các gate tải/combat/vận hành cuối vẫn mở.

Đã tiếp tục profile 100 và giảm ghi dọn đồ đất: KHAC-PHUC-TAN-SUAT-DON-DO-DAT.md. Đồ hết hạn chưa xóa vẫn không hiện/nhặt được, kiểm transaction và native runtime đạt. Số DELETE giảm từ mỗi nhịp xuống 39 lần/3.700 nhịp trong lượt đo, nhưng tải 100 vẫn không đạt. Các gate giữ mở, staging do luồng khác phụ trách.

Đã giảm xác thực HTTP còn một SELECT đọc cùng snapshot phiên và khóa: KHAC-PHUC-DOC-PHIEN-VA-KHOA.md. Không cache quyền; kiểm thu hồi/khóa và runtime đạt. Profile 100 vẫn failed (38 vòng); các gate giữ mở.

F12 tại KHAC-PHUC-CHI-SO-COMBAT-CU.md: socket làm mới chỉ số/chiêu/phái/cấp từ hàng nhân vật đã kiểm ở mỗi tin, không giữ quyền lúc join sau khi dữ liệu server thay đổi. Đã sửa race idle read cũ ghi đè combat mới; unit và native runtime đạt. Đây chưa phải mô hình đầy đủ quyền chiêu/vị trí/tầm đánh hoặc transaction D1/DO; các gate tiếp tục mở, chưa deploy.

F13 tại KHAC-PHUC-BAI-QUAI-CHUNG-CHUA-BAT.md: danh sách bãi QC bật trên server và luật gửi client cùng một nguồn (hiện 319), không cho mở tính năng qua 44 profile còn lại. Legacy state được giữ; native xác nhận reward đã kiếm được ở bãi tắt vẫn publish/nhận đúng một lần. 8 nhóm unit và native đạt; điều kiện bật bãi mới, quyền actor/combat và các gate cuối còn mở. Chưa deploy.

Người dùng đã chọn hiển thị dự đoán rồi chỉnh theo server cho phần quyền vị trí/tầm đánh. Thiết kế và các bước còn thiếu ở THIET-KE-QUYEN-VI-TRI-VA-TAM-DANH.md. Bước đầu F14 (GREEN 529a426) tại KHAC-PHUC-PRESENCE-SAU-COMMIT.md chỉ phát tọa độ và lịch sử hiển thị đã commit; chặn đường body.s/tr thô, CAS thất bại và hai race join. Kiểm qua consumer client/VD thật và native hai tài khoản đạt. Đây chưa là ledger actor/AI hoặc kiểm tầm đánh; các gate còn mở, chưa deploy.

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

F25 tại KHAC-PHUC-KHOI-TAO-VI-TRI.md cấp spawn server53 từ revive/map, khởi tạo/sửa anchor cùng giao dịch mở cursor trước client dựng world; giữ clock hợp lệ, chặn raw missing/partial mismatch và malformed-clock free anchor. Strict/CAS/consumer/native bootstrap/inventory12/presence3/geometry55/restartdrink5 đạt. Bundlecuối3e634817; profile e427b649 vẫnfailed11vòng/65,63s. ACKrace cũ đã đối chứng baseline còn mở ở mốc F25; publictravel/XaPhu/phù/return/cổng, AI/tầm đánh và gate vận hành/edge chưa đóng. Không deploy, staging luồng kia.

F26 đang làm theo KE-HOACH-QUYEN-CHUYEN-BAI.md; checkpoint chi tiết KHAC-PHUC-Y-DINH-CHUYEN-BAI.md. Đã nhập12NPC gốc thiếu, catalog45đích/23provider, server intent CID/registeredstream/seq/transferEpoch và phù/return atomic, PLD position CAS; mixed canonical inventory/health/ACKrace đã sửa tại41b7829 (strict vànativehồiquy). Native travel4nhóm đạt bundle282dec411 nhưng chưa nối client/PLDcrossHTTP/rawzoneguard, chưa profile cuối hay bàn giao triển khai. Goal tổng, gameplay dự đoán theo server, AI/tầm đánh và toàn gate vận hành giữ nguyên; staging luồng kia.

F26 client checkpoint tiếp theo tại KHAC-PHUC-CLIENT-CHUYEN-BAI.md: Main publictravel/unknown recovery/response fence và Lâm An service đã nối; actualChromium trên clean export qua hai commit-response-loss/reload và đi bộ NPCreturn đúng z/x/y/c,5→4phù,3chuyến chỉ3epoch. Native travel4/inventory12/presence3 đạt Workera1604c70. Chưa đóng PLDcrossHTTP/revive/ma trận đa bãi-đaaccount/rawzoneguard/tải100/edge/vận hành; goal vẫn active, không deploy.

F26 ferry checkpoint tại KHAC-PHUC-REPLAY-CHUYEN-THUYEN.md: PLDcrossHTTP đã nối registeredledger/tripUUID/epoch/atomicreceipt; query chỉ đọc, no-op replay giữ đúng effect. Strict11replay+12geometry, native4geometry+5persistedrestart/replay/owner đạt Worker690e2d35; actualChromium boarding+return lostresponse/reload, schedule/cap/Northreload đúng tọa độ,4000phí và3epoch. Revive/health/caller matrix/rawzoneguard/tải100/Assets-edge/AI/tầm đánh/vận hành chưa đóng. Không deploy; staging luồng kia, goal active.

F26 revive checkpoint tại HOI-SINH-GIAO-DICH-SERVER.md: public/ferry/PH hồi sinh theo death token/CID/registeredstream/epoch, một transaction cho health/clearstate/position/receipt. Main/World giữ corpseHP0 khi reload và pending khi mất ACK; sửa nestedhealthreport bị bỏ qua, giữ chính sách privatekhôngphạtEXP theo nguồnD1. Native7revive/restart/owner+inventory12/presence3/travel4, ChromiumlostACK/reload/deathB nguồn53/337/580 đạt Worker16164960. VA/VD/TK và nguồn sát thương/death vẫn cần hoàn tất, rawzoneguard/tải100/Assets-edge/AI/tầm đánh/vận hành còn mở. Staging luồng kia, không deploy. Báo cáo phase từ đây kèm ảnh minh chứng theo yêu cầu người dùng.

F26 VA/VD checkpoint tại KHAC-PHUC-THOAT-AI-HOI-SINH.md: exit/revive theo run/CID/epoch/registeredreceipt, reward/history/health/landing nguyên tử; old-run không đóngrunmới, old-worldpulse không undo activeentry. Strict/nativefullHTTP-VDadmission-restart và actualbrowser VA/VD lostACK/reload qua Workerf0094589; đã sửa và kiểm lại cơ chế browser saved-statewait không đợi async, public/ferry/revive hồi quy đạt. Có ảnh trước/sau và hand-off. Entrybarrier/receipt, orphanrecovery, TK, nguồndeath/combat/quyềnprogress, rawguard toàn game/tải100/Assets-edge/AI/tầm đánh/vận hành còn mở. Không deploy; staging luồng kia, goal active.

F26 signed entry VA/VD đã chốt tại HANDOFF-GROUP2-ENTRY-VA-VD.md: commit code f8fbb07 sau017c08e/af509a9/b5d1c4c khóa unsigned alias, strict9/client2/nativeHTTP6/storage-WS và fullMain browser VA/VD entry-loss đạt Workerffc70288. Bàn giao explicitSHA saue101dcd đã được candidate nhập thànhf30c6bd, tránh range kéo wikiRED. Ảnh cùng build lưu evidence-entry-final. Chưa nhập/deploy/edge từ chat này; session final là đầu mối duy nhất. F26/goal tổng và các gate còn lại không đóng.

F26 orphanVA/VD checkpoint code694a76cabfdbb01444d2363b75882744408b29c5 tại HANDOFF-GROUP2-ORPHAN-RECOVERY.md: signed transport giữ corpse/441/resources/history, startup trướcWorld+lostACKreplay, invalidVAanchorsfailclosed, rawactivitysourcegate không còn orphanexception. Strict8/native7realrestart/browser480+853 đạt Worker6715cabe, ảnh cùngbuild lưu. Bàn giao additive sau chuỗi signedentry nhóm2, không nhập range kéo portal/wiki. Chưa deploy hoặc xácminhedge; TK/combat/progress/fullguard/tải/Assets/vận hành/goal vẫn mở.

F26 TK relay checkpoint code21d56ba861c3f5465489440e886717343a1217ac tại HANDOFF-GROUP2-TK-HIT-ADMISSION.md: đòn bị server từ chối không còn chuyển tkt/damage/status tới nạn nhân; đòn hợp lệ dùng server cap trước absorption, thiếu stats không fallback số client. Strict13/regression11/schema5/native7 qua; hai WS thật chỉ nhận một đòn hợp lệ sau hai gói giả, Worker57ca6ce2. Có ảnh báo cáo gói tin local và JSON đúng build, không phải ảnh UI game/staging. TK death/respawn/st/crit/range/cooldown/position/progress vẫn mở; chưa deploy, goal active.

F26 TK signedrevive checkpoint code88cbd0c4193756837b1acc7068e34230ed254ea0 tại HANDOFF-GROUP2-TK-REVIVE.md: Workerclient không tự heal/teleport; server death token/8s/D1phe/camp/fullHPMP+clear441+epoch+receipt cùngCAS; life frame chặn late/inflightoldpulse. TKsavedlogin đổi thành readonlycanonical, không unsignedentry tăngepoch saureplay. Strict8/client5/native8realrestart/browseractualMain2phe đạt Workere7a7c38e, ảnh game trước/unknown/sau đúng clienthash lưu. Chưa server-authoritative combat/deathroomHP hoặc signedTKrun/entryexit/traps, legacyclockrepair/autoretry còn mở; rawexit còn đườngvòng nên8s chưa là bảo đảmtoàngame. Chưa deploy, giữgoal/gatetải/Assets/AI/edge/vận hành.

F26 TKactor checkpoint code54b50a4eabf8374dc488ade5752a8aa6e968ccc4 tại HANDOFF-GROUP2-TK-ACTOR.md: snapshot CID/ver/epoch/D1dead+canonicalposition từ read đãauth; tkn/tkd cần Worldframe, RAMalive không cấp quyền cho D1corpse; bỏ tkh/clientbotowner; producer giữ actualskill qua cả projectile và directplayerpath, chặn oldWorldqueue/callback. Strict14/client6/relay13/bot11/socket7/WS6/native9 +actualgame2phe nonhost/revive/lostACK qua Worker4bafb072, ảnh cùngsourcehash lưu. Chưa unifiedHP/death/scoring/AIledger, acceptedst/crit/MP/cooldown/range/TKDlegacyfallback còn mở. Bảng tổng hợp GREEN saue101dcd tại HANDOFF-GROUP2-GREEN-AFTER-E101.md; final giữ deploy, toàngoal active.

F26 TK PvP checkpoint code **2b4f07c7605a66a79bad0014a807eb1ca7eac04f** tại FINAL-HANDOFF-GROUP2-TK-PVP.md: player→player tkn commit HP/death/cursor/kill score cùng pair-CAS, replay readonly kể cả sau revive/restart; healthStamp chặn nhịp cũ ghi đè. Receipt điểm định kỳ và close match bảo toàn điểm lethal qua lostACK/race, finisher cũ không đóng trận mới; sửa vòng tkMo/tkVao làm client thật hết quota. Durable22/client6/migration1 và focused regressions PASS; nativeTK10/revive9 + actualMain victim WS normal/lethal/replay/signedrevive lostACK/reload PASS, Worker7eb92951/Main18c71c9e. Có bốn ảnh thật, snapshot JSON và logs tại evidence-tk-pvp. Migration0020 phải đi trước writer, client/server cùng thế hệ; chỉ nhận explicitSHA, không kéo parentREDdde08f4. Chưa deploy; final soleowner. Bot/NPC/DoT/heal/status/crit/cast/MP/cooldown/range, signedTKlifecycle/payout/outbox/retention/tải100/Assets-edge/AI/vận hành vẫn mở; đây không phải fullcombat hoặc hoàn thành goal. Dừng mở hạng mục mới trong đợt bàn giao theo yêu cầu chốt ngân sách.

Kiểm ghép sau hand-off tại KIEM-GHEP-GROUP2-TREN-FINAL-620EB97.md: đủ9patch áp sạch trong index riêng từ final620eb97, tree d2f4c406; 15focused+nativeactivity7/TK10/revive9/QA4 exit0 Worker aef54413. Bảo toàn gate tài khoản QA và /ws; không sửa worktree/branch final đang có WIP. Có ảnh bảng đo backend/log/exit cụ thể tại evidence-tk-integration-620eb97. Chưa actualMain browser composite/edge/deploy/tải100; không coi gateQA là sửa E09 gameplay. Đây là kiểm chứng tích hợp bổ sung, không thu hẹp hoặc hoàn thành goal tổng.

Điểm dừng sau bàn giao theo phương án chốt ngân sách đã duyệt: chuẩn bị browser desktop/mobile composite được lưu **WIP chưa chạy** ở WIP-BROWSER-COMPOSITE-20261114/README.md, nhánh codex/wip-tk-composite-browser-20261114, commit5c38a1973722ec28605a2091951990802156a2e2. Đã dừng copy assets của chat này; export dở có marker không dùng nghiệm thu. Không deploy/không nhận GREEN mới/không đánh complete toàn goal. Giữ nguyên code và bằng chứng đã chốt, tạm dừng để tiếp tục sau khi người dùng cho lệnh mới.
