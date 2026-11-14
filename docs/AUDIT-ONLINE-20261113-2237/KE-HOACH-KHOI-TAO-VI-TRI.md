# F25 — mốc vị trí trước khi dựng world

Tiếp nối9db3aa9, bước2b/3 của THIET-KE-QUYEN-VI-TRI-VA-TAM-DANH.md. Đây là nền khởi tạo/legacy, không thay thế API chuyển bãi công khai còn thiếu. Không dùng cổng trong/ngoài thành cùng map làm quyền teleport.

- Sinh điểm Ba Lăng53 từ revive.json + metadata map/scale/region, nearestCell giống consumer thật; lưu hash nguồn và kiểm độc lập với GameMap. Newhero nhận viTri/srv.vt từ server, bỏ client x/y/z.
- Tận dụng openDrinkStream: main hiện await endpoint này và Object.assign hero trước gotoZone. Chuẩn hóa mốc cùng transaction với cấp drink stream, không sửa main.js thuộc luồng khác. Valid clock/credit được giữ nguyên khi mở lại; legacy có vị trí lưu dùng điểm server đã lưu/nearest hợp lệ, missing/invalid public về spawn server; invalid private fail closed cần quy trình room riêng.
- Nhịp không có vị trí lưu hữu hạn phải bị từ chối trước nguồn combat/thưởng/ghi. ViTri legacy hữu hạn vẫn là anchor D1; không sửa quyền đổi bãi ở phase này. Chuyển bãi công khai vẫn là gate phải nối sau adapter Xa phu/phù, không bật một chặn khiến client hợp lệ mất đường đi.
- RED trước product; strict/native creation/startup/rollback/concurrent/re-entry và firstpulse; đối chiếu consumer thật, hồi quy drinks/presence/zone. Review, hand-off giới hạn/rollback, commit riêng; không deploy staging, luồng kia phụ trách. Goal tổng tiếp tục.

Đã thực hiện REDd5c0613, bổ sung RED raw-private partial/mismatched clock rồi sửa fallback dùng chung;40cặp zone theo matrix đạt. Strict/CASmemo/consumer, native bootstrap/inventory12/presence3/geometry55/restartdrink5 đạt trên bundlecuối3e634817. Profile cuối e427b649 vẫnfailedcadence, giữ gate100mở. Hai lỗi fixture uống cũ đã đối chứng baseline, ACKrace còn phải sửa; không gán toàn bộ drinks xanh. Chi tiết/rollback ở KHAC-PHUC-KHOI-TAO-VI-TRI.md. Publictravel/XaPhu/phù/cổng và AI/tầm đánh/edge vẫn là công việc tiếp nối.
