# Kiểm chứng lease ba giờ thực — bundle 67a6bb76

Hoàn tất ngày 14/11/2026, quan sát tiến trình kết thúc exit 0 lúc khoảng 13:28 giờ Việt Nam. Session 54341 đã terminal sau finally/dispose; không còn là bài đang chạy. Không khởi động lại hoặc rút ngắn thời gian để lấy kết quả.

## Bằng chứng

Report `lease-soak-10800000-67a6bb76.json`, SHA256 file `370e45e8863cf9d881b9d7cc1ed815b2ad9be78fe1b540e008133bba66e132e4`. Bundle SHA256 `67a6bb76c8297b241527ef159e8e5ca7bf3b6814f37a3b6bab1fb5e31ec9ff78`.

Một tài khoản có ba nhân vật ở ba phòng 319/37/53; một socket hoạt động, hai socket nhàn rỗi. Tạo môi trường workerd/D1/DO local thật, không fake clock hoặc remote binding. Lease thật năm phút, bài chạy 10.800.001 ms với 10.800 nhịp HTTP và 10.800 lần đọc trạng thái qua WS. Mỗi mẫu phút kiểm cả ba lease còn hạn và socket không tự đóng.

Sau ba giờ, cả ba lease đã được gia hạn qua nhiều kỳ; tài khoản vẫn bị chặn mở socket thứ tư. Đóng một phòng giải phóng đúng một slot và nối lại thành công. Đăng xuất thu hồi phiên: socket hoạt động và hai socket nhàn rỗi đều đóng mã 4001 trong 30.032 ms; kết nối lại bằng cookie cũ bị từ chối. Số lease cuối cùng = 0. Native finally đã dispose và tiến trình trả exit 0; không chỉ dựa vào status trong file để kết luận.

| Loại | Số mẫu | p50 ms | p95 ms | p99 ms | Max ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| HTTP pulse | 10.800 | 10,53 | 19,06 | 28,83 | 116,81 |
| WS state | 10.800 | 2,25 | 4,62 | 7,29 | 55,39 |

Đường gốc của báo cáo: C:/Users/Admin/AppData/Local/Temp/vltk-budget-stage-0000290a47c5473d9f790222b251937d/docs/AUDIT-ONLINE-20261113-2237/lease-soak-10800000.json. Bản trong repo là bản sao nguyên byte sau khi tiến trình kết thúc. Harness backend/test/lease-soak.mjs đã có trong Git; chạy với LEASE_SOAK_MS=10800000, AUDIT_TOOL_MODULES và tooling như các hand-off runtime trước.

## Phạm vi kết luận

Đạt vòng đời lease local ba giờ trên đúng bundle trên: gia hạn active/idle, giới hạn socket, giải phóng slot khi đóng, nối lại, revoke active/idle và dọn hết lease. Đây không phải bằng chứng CCU, soak nhiều người, outage dài hoặc hoạt động edge/production.

Bundle này được dựng trước các phase mới F12–F18 và trước một số sửa sau đó; nó không chứa snapshot actor, committed presence hay geometry hiện tại. Không quy kết số đo trên cho HEAD hiện tại, không dùng nó làm manifest phát hành cuối. Artifact cuối và các kiểm trên source sau hợp nhất vẫn cần thực hiện theo tài liệu gốc. Không tự động đóng toàn gate vận hành/không gian/tải vì bài lease này xanh.

## Bàn giao

Luồng staging tiếp tục sở hữu triển khai. Khi chốt artifact cuối, lưu source commit/hash/version và kiểm lease/revoke trên artifact đó theo phạm vi phát hành, cùng các gate tải/cost/combat còn mở. Báo cáo 100 người gần nhất của F18 vẫn failed 8 vòng; độ trễ một tài khoản trong bảng trên không thay đổi kết luận đó.

Nhánh audit/sn-mcv-combat-budget đã có F15 b16ae0a, F16 d533a39, F17 668f4c0 và F18 b01eb96. Goal tiếp tục active; không deploy bởi chat này.
