# Ưu tiên C — nguyên nhân auto/ra chiêu và xác nhận máy chủ

Đối chiếu tĩnh candidate b473bdd0a18f1336b603174106e2190c41009c32. Chưa sửa code/test hoặc chạy browser cho C. Bằng chứng30dòng và hash: PRIORITY-C-CAUSE-EVIDENCE.json. Các kết luận chỉ trong code đã đọc, không chứng nhận toàn bộ combat/UI hay quyền quyết định phía server.

## Những phần đã có, cần tái sử dụng

| Phần đã có | Nguồn | Giới hạn |
|---|---|---|
| Chặn chưa học/sai vũ khí/ngựa/cooldown/thiếu tài nguyên | [src/game/vocong.js:369](<C:/Users/Admin/.codex/worktrees/jx1-final-integration/WEB VERSION/src/game/vocong.js:369>) | Điều kiện client từ trạng thái đang có, chưa là server chấp nhận đòn. |
| Cảnh báo chiêu nối HUD, giới hạn lặp3giây hoặc khi đổi lý do | [src/game/vocong.js:405](<C:/Users/Admin/.codex/worktrees/jx1-final-integration/WEB VERSION/src/game/vocong.js:405>); [src/game/main.js:824](<C:/Users/Admin/.codex/worktrees/jx1-final-integration/WEB VERSION/src/game/main.js:824>) | Đã có thông báo, không xây lại cùng cảnh báo. |
| Auto đổi đòn theo ngưỡng MP, chờ cooldown ngắn, block nhánh vũ khí/ngựa | [src/game/vocong.js:387](<C:/Users/Admin/.codex/worktrees/jx1-final-integration/WEB VERSION/src/game/vocong.js:387>); [src/game/world.js:877](<C:/Users/Admin/.codex/worktrees/jx1-final-integration/WEB VERSION/src/game/world.js:877>) | atkPlan=null có nhiều nghĩa, gồm đòn thường hoặc chuyển chiêu có chủ ý. |
| Tầm/tiếp cận/vùng an toàn/bỏ mục tiêu không tới được | [src/game/world.js:879](<C:/Users/Admin/.codex/worktrees/jx1-final-integration/WEB VERSION/src/game/world.js:879>); [src/game/world.js:865](<C:/Users/Admin/.codex/worktrees/jx1-final-integration/WEB VERSION/src/game/world.js:865>) | Dùng kết quả nhánh đã chạy, không tính tầm/địa hình lầnhai trong HUD. |
| Đứng chờ trong hoạt động, theo đội, phạm vi, né boss, tạm dừng ở thành | [src/game/world.js:1558](<C:/Users/Admin/.codex/worktrees/jx1-final-integration/WEB VERSION/src/game/world.js:1558>); [src/game/world.js:1003](<C:/Users/Admin/.codex/worktrees/jx1-final-integration/WEB VERSION/src/game/world.js:1003>) | Đứng chờ có thể đúng cài đặt, không phải auto hỏng. |
| Net giữ status/ma/response và cờ lỗi mạng; onWarn nối HUD | [src/game/net.js:64](<C:/Users/Admin/.codex/worktrees/jx1-final-integration/WEB VERSION/src/game/net.js:64>); [src/game/main.js:221](<C:/Users/Admin/.codex/worktrees/jx1-final-integration/WEB VERSION/src/game/main.js:221>) | Timeout có thể sau commit; e.net không chứng minh bị từ chối. |
| Phản hồi kiểm scope và sửa vị trí/kỹ năng/HP | [src/game/main.js:1414](<C:/Users/Admin/.codex/worktrees/jx1-final-integration/WEB VERSION/src/game/main.js:1414>) | Hint cần theo cùng World/CID/epoch/target, không áp lỗi cũ cho bãi mới. |

## Khoảng trống đã xác minh hoặc cần giữ đúng nghĩa

1. Nhiều nhánh auto trả về im lặng: hồi sức/ngồi/đang ra đòn/lướt/choáng/theo đội/chờ quái trong phạm vi/đổi mục tiêu kẹt. Một trạng thái nguyên nhân gọn có thể quan sát đúng nhánh này; không thêm toast mỗi frame.
2. atkPlan có side effect: đổi hutNoi, xuống ngựa/gọi lại atkPlan, có thể hủy p.once và phát skMsg. [src/game/vocong.js:400](<C:/Users/Admin/.codex/worktrees/jx1-final-integration/WEB VERSION/src/game/vocong.js:400>). HUD gọi thêm atkPlan để chẩn đoán có thể đổi hành vi; cần ghi nhận lần quyết định đã có. skCan cũng phải giữ đúng ngữ cảnh cost của caller.
3. Thông báo sai vũ khí/thiếu MP/cooldown đã có. Việc cần nối là nguyên nhân hiện tại có nguồn client/server/transport và vòng đời rõ, không tạo bộ luật combat thứhai hoặc thêm lại toàn bộ cảnh báo cũ.
4. nhipBo trả counters tổng bai/mau/nhatLa/chieuLa/buffLa/buaLa/uong. [backend/src/api/nhip.js:408](<C:/Users/Admin/.codex/worktrees/jx1-final-integration/WEB VERSION/backend/src/api/nhip.js:408>). Trong source client đã tìm, applyServer xử lý vt/skills/skPts/hp, chưa có consumer cho các counters từ chối còn lại. Counters không có danh tính từng đòn nên không được gán lý do chắc chắn cho một projectile hoặc diễn giải thành hit/miss native.
5. Cảnh báo vt đang luôn nói di chuyển quá nhanh. [src/game/main.js:1419](<C:/Users/Admin/.codex/worktrees/jx1-final-integration/WEB VERSION/src/game/main.js:1419>). Nhưng movementBudget cũng từ chối geometry/path/anchor: [backend/src/api/nhip.js:135](<C:/Users/Admin/.codex/worktrees/jx1-final-integration/WEB VERSION/backend/src/api/nhip.js:135>). Cần reason thực từ server nếu muốn giải thích cụ thể, không suy chỉ từ tọa độ bị kéo về.
6. wsGui=false chỉ có nghĩa socket chưa gửi; caller có thể dự phòng HTTPpulse. [src/game/net.js:21](<C:/Users/Admin/.codex/worktrees/jx1-final-integration/WEB VERSION/src/game/net.js:21>). Cần nhìn intent/ACK của đường thực tế; không coi mọi ngắt socket là hành động thất bại.
7. Hàng uống/travel đã có intent/ACK/replay. C không được xóa pending, tự hoàn phí, tạo request mới hoặc cộng thưởng để làm hết trạng thái chờ. Phân biệt request chưa gửi, đang chờ, mất phản hồi saucommit, server reject, và hủy chủ động khi rời World.
8. Các điều kiện từ p.hp/p.mp/p.cd là phía client. Chỉ phản hồi/snapshot server mới chứng minh server đã chấp nhận/từ chối. E09/F26 vẫn mở; chưa có nguồn đủ để tự tuyên bố mọi hit/damage được xác thực.

## Điều kiện kiểm sau thay đổi

1. Sai vũ khí/ngựa/chưa học/cooldown/thiếu tài nguyên giữ đúng hành vi hiện có và cùng nguồn quyết định; không tính lại để giải thích.
2. MP thấp có cấu hình đổi đòn, chờ cooldown, đổi mục tiêu kẹt, chờ trong hoạt động, theo đội/tạm dừng ở thành: chọn đúng lý do của nhánh đang chạy. Điều kiện hết thì lý do hết hiệu lực.
3. Manual move/loot/dialog/cast/trọng thương có ưu tiên đúng; hint auto không phủ lên hành động người chơi.
4. HTTP reject có mã thật, HTTP200 có correction, mất mạng trước/saucommit, WebSocket chưa gửi nhưng HTTPfallback thành công: trạng thái chờ và nguồn xác nhận đúng. Không bịa nguyên nhân khi giao thức chưa mang thông tin đó.
5. Vị trí bị sửa do tốc độ/geometry/chưa đủ dữ liệu dùng reason thực; không quy cả ba thành người chơi chạy quá nhanh.
6. Đổi World/map/CID/epoch/target/chiêu lúc request đang chờ: phản hồi/lỗi cũ không ghi đè lý do mới; ACK muộn theo hàng intent sẵn có.
7. Mở/ẩn/hide/show/đổi cỡ UI desktop-mobile không gọi thêm atkPlan/castPay hoặc đổi ngựa, tài nguyên, cooldown, mục tiêu, thưởng. Quan sát giữ nguyên state gameplay.
8. Dedup thông báo có giới hạn, mất phiên theo luồng hiện tại; không lặp popup hoặc đưa token/UUID/chi tiết triển khai vào HUD.
9. Browser thật desktop/mobile trên candidate, ảnh và dữ liệu nguồn error/ACK tương ứng. Fixture điều kiện client không chứng minh server combat authority.

Thứ tự nối: quan sát quyết định đã có -> giữ nguồn và scope -> hiển thị ngắn -> kiểm bất biến gameplay/intent cùng UX. C chưa được nghiệm thu từ báo cáo tĩnh này.
