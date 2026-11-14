# Tuyến đi server từ dữ liệu walkable có nguồn

Spec: THIET-KE-QUYEN-VI-TRI-VA-TAM-DANH.md bước 3. Tiếp nối actor F15, mốc chuyển bãi F16 và schema F17. Phạm vi goal giữ nguyên; đây không thay thế cổng/chuyển bãi/AI/tầm đánh.

Hiện movementBudget chỉ đo hypot(dx,dy), không biết tường hoặc tỷ lệ y logic ×2. Dữ liệu 45 profile đã sinh bằng GameMap và có hash. Ví dụ map 2: (2148,1746) → (2196,1746), đoạn thẳng bị chặn nhưng GameMap.path có đường (2148,1734) → (2196,1734) → đích, tổng 96 logic. Không được chặn mọi đường vòng vì pulse chỉ gửi điểm cuối.

## Hợp đồng triển khai

- server-geometry.js dùng bitset trusted profile, không nhận lưới từ request. Kiểm hai đầu/bounds; duyệt mọi ô đoạn thẳng và hai ô cạnh khi đi qua góc. Metric hypot(dx,2dy). Nếu đoạn thẳng thông và trong budget thì trả chứng cứ tuyến.
- Đoạn thẳng bị chặn: A* tám hướng không cắt góc, heap và số nút/công việc bị chặn. Dựng tuyến qua tâm ô rồi rút gọn bằng phép kiểm đoạn. Chỉ trả reachable khi toàn tuyến hợp lệ và độ dài <= budget. Tuyến tìm được là cận trên khả thi, không giả làm shortest path liên tục chính xác.
- Ba kết quả: reachable, blocked (đầu không đi được, cận dưới vượt budget hoặc đã duyệt hết miền liên thông không tới), unknown (hết budget tính toán hoặc tuyến chứng minh chưa nằm trong budget). Unknown không được cấp vị trí mới hoặc quy kết chắc chắn gian lận; giữ mốc và cho retry/đồng bộ. Không lấy khoảng cách thẳng xuyên tường làm fallback.
- Tích hợp vào ngân sách/pulse thật cho profile có dữ liệu, giữ credit/CAS. Nếu thiếu terrain/chuyển bãi chưa có authority thì ghi rõ chưa chứng minh; không biến fallback đó thành chứng cứ quyền vị trí đầy đủ. Vị trí legacy ngoài lưới cần hợp đồng sửa từ nguồn server, không dùng điểm client để chữa.
- Client vẫn dự đoán và nhận vt kéo về như lựa chọn người dùng. Không sửa main.js của luồng khác. HTTP/WS actor chỉ được coi vị trí này đủ quyền sau khi các gate transfer/legacy còn lại đã đóng.

## Công việc

- [x] RED hình học: tường/đường vòng, chéo qua góc, endpoint/bounds, metric y, tri-state giới hạn; exhaustive lưới nhỏ và đối chiếu tuyến trả về với GameMap thật trên các map nguồn.
- [x] Commit RED; triển khai module có bound bộ nhớ/work, không cấp mảng toàn bản đồ mỗi pulse. GREEN các chứng cứ tuyến.
- [x] RED/GREEN tích hợp ngân sách + API: xuyên tường/đi vòng/credit/retry/CAS, không tự cấp lại dung sai. Native đúng bundle, profile chi phí. Giữ thiếu geometry/chuyển bãi/legacy mở cho đến có kiểm đầy đủ.
- [x] Review code/JS, ghi hand-off gồm profile/phạm vi/chi phí/unknown và commit. Không deploy staging, luồng kia sở hữu.

Chi tiết bằng chứng/phạm vi/cutover ở KHAC-PHUC-TUYEN-DI-SERVER.md. Profile 100 cuối vẫn failed 8 vòng; phase không đóng gate không gian, tải hoặc phát hành tổng thể.
