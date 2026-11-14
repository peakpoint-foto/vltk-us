# Khai báo schema hoạt động Phong Hỏa/Vượt Ải

Phát hiện F16: handler dùng phong_hoa/vuot_ai nhưng repo chưa khai báo hai bảng này. d1shim trong một số test tự tạo bảng/cột nên không phản ánh DB mới. Phạm vi chỉ bổ sung schema tương ứng SQL handler hiện tại, không sửa quyền hoàn thành/nhận thưởng của activity hoặc tuyên bố đóng gate combat.

- [x] RED kiểm schema khai báo có bảng, migration lặp không mất lịch sử, PH một đăng ký/account/slot/ngày và VA nhiều lượt/ngày; so DDL fresh với migration.
- [x] Thêm định nghĩa vào backend/schema.sql và migration 0017_phong_hoa_vuot_ai.sql: kiểu/cột/default theo handler, index daily lookup. Không xóa/backfill lịch sử, duplicate legacy phải đối soát trước unique index.
- [x] Bỏ DDL fixture F16; kiểm strict handler từ schema thật. Native Worker/D1 mới: PH vào/ra và VA vào/chết/ghi sổ, kiểm neo vị trí F16 và số lần. Review DB/code/JS, hand-off và commit. Không deploy staging.

Kết quả: schema 4, transfer 12, zone 9 và native PH/VA 4 đạt. Cutover và giới hạn ở KHAC-PHUC-SCHEMA-PH-VA.md; không đóng quyền nhận thưởng hoặc gate phát hành.

Nếu DB có bảng/cột legacy khác, CREATE IF NOT EXISTS không sửa shape: phải inventory/đối soát trước migration. Không bật schema healing. Giữ thiếu sót về nguyên tử activity/quyền chuyển bãi/đòn đánh và capacity mở theo tài liệu gốc.
