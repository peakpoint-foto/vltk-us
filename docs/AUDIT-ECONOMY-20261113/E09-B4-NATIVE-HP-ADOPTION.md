# E09/B4 — Dùng HP đã kiểm cho world native

Baseline 7a143ee; checkpoint RED 9a74013 xác nhận 5 zone không admission được vì thiếu HP và hpSource chưa ràng buộc nguồn bổ sung. RED:16 đạt/6 lỗi. Nhánh audit/online-economy-replay; chỉ local, chưa deploy.

## Thay đổi

Builder tools/build-pve-catalog.mjs ghim SHA của bằng chứng B3, kiểm liên kết với manifest placement, engine, npcs và legacy HP. Builder tạo backend/src/pve-native-hp.json từ đúng năm profile và tạo composite hpSource từ hash legacy HP và hash supplement. Cả bằng chứng và supplement có trong sources của catalog. Chạy builder bình thường để tái tạo; thêm --check để kiểm output hiện hữu. Đổi nguồn native cần audit lại và cập nhật bằng chứng trước khi đổi pin.

Dedicated world dùng nativePveHp với kiểm template/series/cấp và HP nguyên dương. Chỉ template không có trong legacy mới được tìm trong supplement; legacy bị hỏng không được lấp bằng fallback. Template không biết, series hoặc cấp ngoài khoảng đều trả null và world từ chối. Không dùng công thức ước lượng. Bảng mob-hp.json và hàm mobhp legacy không thay đổi.

World và membership cùng dùng composite hpSource. World hoặc membership trước đây dùng hash legacy đơn lẻ bị từ chối, không tự tạo epoch mới, hồi HP hay xóa dữ liệu. Nếu bật preview ở môi trường có world cũ, phải đối soát nguồn/trạng thái trước khi admission trở lại. Preview production vẫn tắt.

## Bằng chứng

- 22/22 shared world: năm zone224/2/41/179/341 admission đúng template44/63/539/544/673 và HP20420/25800/1/420/25000; lưu HP0 rồi reload vẫn0; nguồn cũ bị từ chối và dữ liệu giữ nguyên.
- 5.000 giá trị supplement khớp B3, kiểm invalid inputs, zero→100 và composite/source hashes.
- 19/19 API admission qua handler/CID/CAS, 37 native source bindings và catalog --check đạt.
- 20/20 runtime: Worker/auth/D1/DO cục bộ thật, năm world bổ sung giữ nguyên snapshot sau workerd restart trên đĩa; không thay tài sản nhân vật. Các tuyến admission xác thực, giả state, CID replacement và storage failure cũ vẫn đạt. Runtime năm zone mới đi trực tiếp DO nội bộ; không tuyên bố đã kiểm HTTP character admission riêng cho cả năm zone.
- JS reviewer duyệt, chạy lại các bộ trên và tự kiểm admission toàn bộ37zone. Logs current-b4-*.

E09 vẫn OPEN. Probe legacy tiếp tục ghi195EXP+118lượng ở zone19/template11/cấp30 khi không có actor hoặc hit evidence. Bước tiếp theo phải hoàn thành action/HP/death có thẩm quyền, thưởng nguyên tử và chuyển client; nguồn HP đúng không thay thế các gate đó.
