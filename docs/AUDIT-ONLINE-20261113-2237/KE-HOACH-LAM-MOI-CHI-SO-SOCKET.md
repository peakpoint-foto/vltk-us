# Kế hoạch dùng chỉ số hiện tại cho tin combat

Spec: KHAC-PHUC-QUAI-THUONG.md và KHAC-PHUC-NHIP-DANH.md yêu cầu dữ liệu chiến đấu do server giữ. Qua rà đường tin, vaoWS hiện tính chiso/skills/fac/lvl một lần, còn dungBaiWS đọc lại JSON nhân vật mỗi tin nhưng chỉ kiểm identity/bãi. Đổi trang bị/thuộc tính/chiêu trong DB sau khi vào phòng có thể giữ quyền chiến đấu cũ cho đến khi nối lại. Cần chứng minh bằng RED trước sửa.

- [x] Thêm test strict DB cho nhân vật đã join: sửa thuộc tính/cấp/chiêu/phái và kiểm đòn QC dùng chỉ số mới sau dungBaiWS; chiêu bị xóa không còn được chấp nhận. Kiểm dữ liệu khác UID/slot/id/tên/bãi, dữ liệu lỗi hoặc socket đóng khi đọc không thay quyền. Đếm một lần đọc nhân vật, không thêm SQL.
- [x] Chạy RED và commit checkpoint. Trong dungBaiWS chỉ sau khi toàn bộ kiểm identity/zone hợp lệ, tính tinhChiso và thay các trường quyền combat giống vaoWS. Không cập nhật identity từ dữ liệu không khớp; không sửa budget đòn, receipt, HP quái hoặc vị trí để làm test xanh.
- [x] Thêm native ws-runtime: socket đang mở, cập nhật nhân vật ở D1 rồi gửi qcd; xác nhận một đòn theo damage mới, giữ budget thời gian thật. Chạy RED trước sửa sản phẩm; không tạo điểm neo/nhân vật thay thế.
- [x] Chạy test mới, zone-authority, qc-combat, qc-authority, ws-security và runtime native. Review code/JS trước commit GREEN. Tài liệu bàn giao nêu snapshot chỉ số tại lúc đọc, không coi là hoàn tất mô hình chiêu/tốc đánh/tầm đánh hoặc giao dịch xuyên DB/DO.

Không deploy staging (luồng kia sở hữu). Không dùng chỉ số client để ghi sock. Việc đọc nhân vật đã có sẵn, phase không thêm cache hoặc lượt đọc mới. Soak 3 giờ đang chạy bundle cũ nên không chứng minh phase này.

Review phát hiện race trong candidate đầu: timer idle gọi dungBaiWS ngoài hàng đợi tin, có thể trả snapshot cũ sau message mới rồi ghi đè combat fields. Đã thêm ca chặn read idle bằng gate, hoàn tất read message mới rồi thả idle; RED 102 thay vì 2. Bước sửa bổ sung: timer chỉ validation, không refresh; message đã serialize mới refresh. Không coi native/profile candidate trước sửa race là bằng chứng bản cuối.

Đã hoàn tất triển khai/review/native kiểm an toàn ở GREEN 1561023; 7 nhóm snapshot và 16 nhóm ws-runtime đạt. Profile cuối b89d5585 vẫn failed (36 vòng/100 người). Bằng chứng và bàn giao tại KHAC-PHUC-CHI-SO-COMBAT-CU.md; không đóng các gate còn mở.
