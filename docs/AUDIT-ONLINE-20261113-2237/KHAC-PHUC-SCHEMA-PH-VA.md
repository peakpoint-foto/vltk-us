# F17 — schema Phong Hỏa và Vượt Ải

Ngày 14/11/2026. Nhánh `audit/sn-mcv-combat-budget`, tiếp nối F16 d533a39. Chưa deploy staging; luồng kia triển khai.

## Lỗi đã tái hiện

Hai handler truy vấn phong_hoa/vuot_ai nhưng schema và migration trong repo chưa khai báo chúng. Một số bộ activity cũ dùng d1shim tự tạo bảng/cột khi lỗi nên vẫn xanh. RED a8238f9 chạy Node SQLite từ đúng schema.sql đã thất bại `declared schema missing phong_hoa`. F16 từng phải dựng fixture DDL minh bạch để kiểm neo chuyển bãi, chưa chứng minh triển khai mới.

## Thay đổi

Thêm cùng DDL vào backend/schema.sql và backend/staging-migrations/0017_phong_hoa_vuot_ai.sql. PH giữ đăng ký theo tài khoản/slot/ngày với unique index phong_hoa_daily và index phong_hoa_active(ngay,ket) cho đếm người. VA lưu nhiều kết quả trong ngày, index vuot_ai_daily phục vụ đếm lượt. Cột/default khớp lệnh đọc/ghi hiện tại; slot 0–2, kết thúc 0/1. Không xóa, gộp hoặc backfill lịch sử.

Bỏ fixture DDL khỏi server-transfer.mjs: 12 nhóm F16 nay chạy trên schema khai báo thật. Không thêm schema healing hoặc CREATE bảng vào handler sản phẩm. Không đổi cách tính thưởng/điều kiện hoàn thành của hoạt động.

## Kiểm chứng

- activity-schema-declared.mjs: 4 nhóm đạt — migration chạy lặp giữ dữ liệu/DDL; PH chặn đăng ký trùng, VA giữ nhiều lượt; fresh và migration cùng định nghĩa; duplicate PH legacy khiến tạo index lỗi mà giữ nguyên hai hàng lịch sử.
- server-transfer.mjs 12 nhóm và zone-authority 9 nhóm đạt với schema cuối.
- activity-schema-runtime.mjs: 4 nhóm native workerd/D1 mới đạt, sử dụng schema.sql + portal/migrations/0001_portal.sql thật; PH vào lại vẫn một đăng ký, ra ghi ket/điểm về, VA vào/chết lưu kết quả 0 EXP và giữ hai lượt cùng ngày. Native đã dispose hoàn tất. Bundle SHA256 `6801429b9716c1c8d9df1184c58a311eb37080199d7f83d50c5a7bc88275ee3a`.
- Review code/JS/SQL không có lỗi chặn trong phạm vi fresh hoặc schema legacy tương thích. Review chỉ đọc, không deploy.

Đây chưa kiểm payout thành công, chống giả xong đợt, nguyên tử giữa đăng ký/điểm/thưởng và nhân vật, điều kiện vào/ra hoặc cutover thực tế. Không dùng bốn nhóm native này để đóng toàn hoạt động hoặc gate reward/combat.

## Hand-off migration

Luồng staging kiểm trên đúng DB đích trước khi áp dụng 0017. Nếu bảng chưa có, DDL tạo mới. Nếu bảng đã có, IF NOT EXISTS giữ nguyên shape; migration không tự sửa kiểu/cột/default/constraint hoặc index cùng tên sai định nghĩa. Cần inventory cả bảng lẫn index:

```sql
PRAGMA table_info(phong_hoa);
PRAGMA table_info(vuot_ai);
PRAGMA index_list(phong_hoa);
PRAGMA index_info(phong_hoa_daily);
PRAGMA index_info(phong_hoa_active);
PRAGMA index_list(vuot_ai);
PRAGMA index_info(vuot_ai_daily);
SELECT name,sql FROM sqlite_master
WHERE name IN ('phong_hoa','vuot_ai','phong_hoa_daily','phong_hoa_active','vuot_ai_daily');
```

Nếu đã có phong_hoa, đối soát trước unique index:

```sql
SELECT user_id,slot,ngay,COUNT(*) AS n FROM phong_hoa
GROUP BY user_id,slot,ngay HAVING COUNT(*)>1;
```

Index cùng tên phải đúng cột/thứ tự; phong_hoa_daily phải unique. Nếu không khớp, dừng cutover và lập migration tương thích sau inventory. Không coi IF NOT EXISTS thành công là đã kiểm shape. Không tự xóa duplicate để chạy được migration, vì các hàng còn phục vụ lịch sử/đối soát lệ phí và hoạt động. SQL migration không chứa lệnh phá dữ liệu; rollback giữ bảng/lịch sử và roll forward, không DROP bảng sau khi người chơi đã dùng.

Sau migration, dựng artifact hợp nhất Worker/DO và các phase F12–F17, ghi commit/hash/version. Chạy PH/VA native/edge và F16 đúng điểm vào/ra trên version mới. Giữ quy tắc cutover actorView v2 của F15; thêm schema không làm reader cũ đọc được DO mới. Bản export local vẫn ở E:/ALL JX/NEWEST/.audit-release/combat-2825d01, tên lịch sử không phải commit mới.

Lệnh kiểm local: `node backend/test/activity-schema-declared.mjs`; `node --import ./backend/test/register.mjs backend/test/server-transfer.mjs`; native dùng `AUDIT_TOOL_MODULES` như hand-off F15 rồi `node backend/test/activity-schema-runtime.mjs`. Log native lưu E:/ALL JX/NEWEST/.audit-release/tmp/f17-native.log.

Goal tiếp tục active. Quyền chuyển bãi công khai/cổng/đường đi, AI quái, ý định đòn/chiêu/tầm đánh, nguyên tử hoạt động, tải/cost/outage và manifest phát hành vẫn mở. Profile 100 gần nhất vẫn failed; phase schema không thay kết luận đó.
