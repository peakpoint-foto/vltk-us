# Rương thành thị theo server1

Mục tiêu: người chơi mở được kho từ các rương có trong region_s của chín map thành/thôn đã dựng. Không gán tiền trang thành rương.

1. Chốt snapshot 32 rương từ mục object của maps.pak. Viết kiểm số lượng/vị trí/Lua OpenBox, khoảng tiếp cận và đường tới dịch vụ; chạy RED và commit.
2. Viết bộ trích Python có kiểm biên section/record. Bộ công bố JS chạy Lua để xác nhận OpenBox và ghi SetRevPos nguồn làm metadata. Giữ nguyên tọa độ nếu tiếp cận được trong 70 đơn vị logic web; chỉ dời tới ô gần nếu vượt ngưỡng, giữ sourceXY.
3. Dùng đường mở kho hiện có của main.js và RoiPack; không thay lưu kho hoặc cơ chế hồi sinh trong đợt công bố vị trí này. SetRevPos cần đợt riêng, không tuyên bố đã port.
4. Kiểm Node, parser lỗi biên, Chromium hình/đường/mở cửa sổ kho; review JS/Python. Commit GREEN, deploy staging, so byte và ghi handoff/rollback.
