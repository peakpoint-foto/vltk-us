# Tải nhịp và trạng thái QC local

Harness `backend/test/presence-load-runtime.mjs` đặt ba mức 30, 60 và 100 người đồng thời, mỗi mức 60 giây. Mỗi người gửi một HTTP nhịp rồi đọc trạng thái QC qua WS mỗi vòng, với mục tiêu 60 vòng. Dữ liệu tài khoản/nhân vật và cookie ký bằng khóa thử được tạo riêng trong D1 local. Một phòng QC 319, mỗi tài khoản một socket. Assets dùng stub. Hồ sơ này kiểm hiện diện và đọc trạng thái, phần gây sát thương/claim dưới tải vẫn cần đo riêng.

Hai lượt chạy trên bundle SHA256 `39dd2d5d4502a0a4cc12f96cf8a7010925aa619525b439f027302a23da9a5ce6`, từ bản export Git trên ổ E. Soak một tài khoản/ba phòng đang chạy song song trên cùng máy, cần giữ yếu tố tranh chấp tài nguyên này khi diễn giải.

| Lượt | Mức tải | Vòng hoàn tất | Thời gian | Nhịp p95 | WS p95 | Kết quả |
| --- | --- | --- | --- | --- | --- | --- |
| 604c85d5 | 30 | 40 | 60,18 giây | 1.733,78 ms | 128,45 ms | Số đo ban đầu, chưa có assertion đủ 60 vòng |
| 604c85d5 | 60 | 1 | Chưa hoàn tất | Chưa tổng kết | Chưa tổng kết | QC timeout, tiến trình exit 1 |
| 8abd047c | 30 | 31 | 61,89 giây | 2.997,88 ms | 198,98 ms | Không đạt 60 vòng, tiến trình exit 1 |

Sau review đã thêm thời hạn chờ 10 giây cho từng thao tác HTTP dispatch/body và giữ deadline QC 10 giây, cùng assertion ít nhất 60 vòng mỗi mức. Lượt cuối dừng ngay ở mức 30 khi không đạt cadence. Các mức 60 và 100 của bản cuối chưa chạy. Lượt đầu chỉ xác nhận đủ 30 lease ở cuối mức 30.

Hai báo cáo JSON đầy đủ mang run ID trên được lưu cùng thư mục. Harness đặt trạng thái cuối sau khi đóng socket và await dispose Miniflare, cả hai report đều failed. Hai reviewer đã kiểm harness, phát hiện về thiếu deadline/cadence đã được bổ sung trước lượt cuối. Deadline HTTP dispatch và đọc body áp riêng, tổng một request có thể gần 20 giây.

Gate tải hiện mở. Cần profile số lần gọi và độ trễ D1/DO, so tác động đồng bộ burst và tài nguyên máy, xử lý nguyên nhân rồi chạy lại đúng hồ sơ 1 Hz. Đo edge/chi phí, combat/claim, tải dài nhiều người và các mức 60/100 vẫn cần bằng chứng tiếp theo.

## Profile D1 và thử nghiệm đã bỏ

Đã thêm entry local `presence-profile-entry.mjs` cùng wrapper `profile-db.mjs`. Wrapper giữ định danh DB theo role, chuyển nguyên tham số bind và kết quả phương thức, gỡ wrapper trước native batch. Chỉ ghi SQL, số lần gọi, số lỗi và thời gian chờ API, không ghi tham số bind. Profile chụp sau vòng tải hoặc trong đường lỗi trước dispose. `profile-db-check` đạt các kiểm giữ kết quả, bind, batch, identity, lỗi và loại giá trị riêng khỏi báo cáo. Hai reviewer đã kiểm.

| Profile | Nhân vật/nhịp | Đường ghi chính | Số lần | Chờ API trung bình | Vòng | Nhịp p95 |
| --- | --- | --- | --- | --- | --- | --- |
| 71934650 | 30 | Batch UPDATE + guard | 1.200 | 761,20 ms | 40 | 1.769,07 ms |
| 8823a9c2 | 30 | UPDATE RETURNING một câu | 1.050 | 818,35 ms | 35 | 2.926,54 ms |

Thời gian trên bao gồm chờ API dưới tải đồng thời, chưa tách thời gian chạy SQL khỏi hàng đợi hoặc I/O. Các thời gian cộng dồn chồng lấp giữa request. Cả hai lượt vẫn không đạt 60 vòng. Profile thứ hai chạy cùng bộ kiểm WS local trong một phần thời gian, nên chưa đủ điều kiện suy ra mức chênh lệch nhân quả giữa hai cách ghi.

Thử nghiệm UPDATE RETURNING giữ CAS và vượt qua kiểm atomic/retry, nhưng chưa chứng minh cải thiện tải. Đã bỏ thay đổi sản phẩm và kiểm yêu cầu một câu ghi tự đặt trong RED `9716e9e`. Patch thử nghiệm được giữ tại empty-claim-returning-experiment.patch, hai report đầy đủ 71934650 và 8823a9c2 được lưu cùng thư mục. Sản phẩm tiếp tục dùng transaction cũ.

Profile chỉ chạy mức 30. Scope text của report 71934650 còn nhãn mặc định 30/60/100, cần đọc profile=true và danh sách phase thực tế. Metadata harness cuối dùng userLevels riêng. Bước tiếp theo cần kiểm cách giảm số commit độc lập, giữ CAS theo từng nhân vật và transaction đầy đủ cho receipt/kho, rồi đo lại cùng tải.

## Gom ghi theo cửa sổ 5 ms

Đã triển khai helper chỉ cho UPDATE nhân vật độc lập. Report 1ef5ec06 đo đủ 30/60/100: 30 đạt 60 vòng/p95 637,99 ms; 60 đạt 60 vòng/p95 1.232,33 ms; 100 chỉ 43 vòng/p95 1.499,84 ms nên toàn lượt failed. Soak lease riêng vẫn chạy song song trên máy. Các số này chưa chứng minh năng lực production hoặc combat dưới tải. Chi tiết vòng đời request, kiểm CAS/rollback và các report tại HANDOFF-GOM-GHI-NHAN-VAT.md. Gate tải vẫn mở; bước tiếp theo profile mức 100 trên bản cuối.

Đã profile riêng mức 100: report 77416cb4 có 39 vòng và 3.900 DELETE đồ đất. Phase tiếp theo chặn dọn theo cửa sổ một giây: report 7fc828c5 có 37 vòng, 39 DELETE/3.700 nhịp. Mỗi lượt đều failed/dispose; chưa có cải thiện throughput được chứng minh. Chi tiết và giới hạn tại PROFILE-100-VA-KE-HOACH-DON-DO-DAT.md và KHAC-PHUC-TAN-SUAT-DON-DO-DAT.md. Cần xử lý các truy vấn còn lại, giữ xác thực/version và snapshot tài sản.

Đọc xác thực phiên/khóa cùng snapshot tiếp tục tại KHAC-PHUC-DOC-PHIEN-VA-KHOA.md: giữ kiểm quyền mỗi request, giảm từ hai SELECT xuống một. Profile e25c38b0 có 38 vòng/100 người, vẫn failed/dispose; chưa có bằng chứng cải thiện throughput hoặc đạt tải 100.

F12 làm mới quyền combat socket tại KHAC-PHUC-CHI-SO-COMBAT-CU.md. Profile candidate b0146a18 trước sửa idle-race có 33 vòng; profile bản cuối b89d5585 có 36 vòng/60,215 giây/100 người, nhịp p95 1.784,63 ms và WS p95 229,93 ms. Cả hai failed/dispose. Bản cuối giữ kiểm nhân vật mỗi tin, tính lại chỉ số từ hàng đã đọc và không thêm SQL; chưa giải quyết tải 100.

F14 tách projection sau commit, chuẩn hóa tr và shape client (KHAC-PHUC-PRESENCE-SAU-COMMIT.md): một RPC phòng nhẹ thêm, không thêm D1 read. Profile b6434399 bản cuối có 34 vòng/60,360 giây/100 người, nhịp p95 2.324,17 ms, WS p95 239,89 ms; failed/exit 1/dispose. Không có runtime khác chạy song song ngoài soak lease riêng. Gate tải và đo edge/cost giữ mở; không dùng số đo nhỏ để suy ra production CCU.
