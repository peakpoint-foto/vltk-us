# F13 — Bãi có profile nhưng chưa bật vẫn mở được quái chung

## Bằng chứng và kết quả

Mục 3 trong tài liệu KHAC-PHUC-QUAI-THUONG.md nêu 45 profile nhưng chỉ bãi 319 đang bật qua svInfo. Trước sửa, server chỉ dùng profile để cho spawn, không kiểm danh sách tính năng đang bật. Chủ bãi hợp lệ ở bãi 2 có thể qcVao tạo chủ/state, qcSinh tạo quái bằng template/ô đi được thật, qcd gây sát thương và qcBo xóa quái. Không cần sai UID hay vượt bãi của transport.

Checkpoint RED 05e2545: 5 nhóm unit thất bại, gồm quái ở bãi 2 tăng từ 1 lên 2, kill tăng boss credit và hàng quái bị xóa. Native workerd/D1/DO riêng cũng RED: qcVao trả cap=8 thay vì 0 tại bãi 2. Các test chạy trước sửa sản phẩm.

Đã dùng backend/src/quai-chung-rules.js làm nguồn duy nhất danh sách bãi đang bật, hiện Object.freeze([319]). svInfo trả bản sao danh sách; request hoặc đối tượng response không thể sửa policy trên server. Profile vẫn giữ 45 map làm dữ liệu, không tự cấp quyền chạy tính năng.

QUAI_CHUNG kiểm policy ở vao/gui/laChu/dam; sinh và bo qua laChu. Bãi chưa bật không có owner mới, quái mới, sát thương, boss credit mới, reward mới hoặc budget đòn do các lệnh này. qcVao vẫn trả snapshot rỗng cap=0, không tạo state hoặc lộ quái legacy; đây là phản hồi đọc tương thích, không bật gameplay. Các room thường, SN và MCV vẫn dùng được giao thức phản hồi đó.

Không xóa state legacy, không đổi schema, không lọc dữ liệu khi load và không chặn publisher/claim receipt đã có. Không thay lay/trangThai hoặc hệ thống checkpoint/retention để loại bỏ dữ liệu ở bãi bị tắt.

## Kiểm chứng

- qc-enabled-zones: 8 nhóm đạt. Duyệt toàn bộ 44 profile chưa bật cho join/spawn/attack/cleanup, dùng template và ô walkable thật. Giữ HP/boss credit/quái/budget/reward cũ, kiểm bãi 319, bản sao response, policy bất biến và ID không ép kiểu. Thêm phản hồi rỗng stateless tại 0/37/53 để giữ tương thích các bài lease.
- qc-authority 9 nhóm, qc-permission, qc-combat 9 nhóm, qc-storage 15 nhóm, quaicung 6 ca và room-reward-atomic 14 ca đạt.
- qc-enabled-runtime: 3 nhóm native đạt. Bãi 2 vẫn mở WS được nhưng QC không tạo state/quái/budget; bãi 319 vẫn sinh quái. Một grant DO đã kiếm được trước khi tắt bãi 2 vẫn publish ra D1 và qua hai nhịp nhận đúng tổng 7 EXP, một receipt claimed=1.
- ws-runtime: 16 nhóm native đạt trên snapshot sản phẩm cuối, exit 0 và đã dispose. Bộ native enabled-zone phía trước cùng phiên cũng kết thúc thành công; cả hai await dispose, không còn phiên runtime phase phải chờ.
- Review code và JavaScript không có blocker. Reviewer JavaScript chạy 6 nhóm unit đầu đạt; các nhóm bất biến/kiểu ID và tương thích room được thêm và chạy sau đó, tổng 8 nhóm.

Runtime chạy source xuất từ Git index trên ổ E, không có các sửa NPC/revive/UI unstaged của chat khác. Bundle SHA256 38e2a71f5c2a8fa9c100e9584d11d0c7a3ed6e7acd09ae8e1e03578ce86ebd58 là bundle test qc-enabled-entry có inspector/seed local, không phải artifact được phép deploy. Production entry vẫn backend/src/index.js; không dùng entry kiểm thử để dựng staging hoặc production.

Tái lập unit từ WEB VERSION: `node --import ./backend/test/register.mjs backend/test/qc-enabled-zones.mjs`. Runtime cần AUDIT_TOOL_MODULES chứa miniflare/esbuild, chạy `node backend/test/qc-enabled-runtime.mjs`; ws-runtime chạy tương tự. Dùng D1/DO local riêng, không remote bindings.

## Bàn giao và giới hạn

Chưa deploy; người dùng đã chọn luồng kia phụ trách staging. Hợp nhất source trước triển khai và đối chiếu reader/writer kho QC như BAN-GIAO-XUNG-DOT-STAGING.md. Không dùng kết quả edge cũ để xác nhận F13.

Khi bật bãi mới, sửa danh sách policy server sau khi profile, điều kiện vào bãi và gameplay đã kiểm; svInfo và handler sẽ dùng cùng nguồn. Chỉ thêm profile hoặc sửa danh sách ở client không đủ bật tính năng. Mở lại bãi có dữ liệu legacy cần rà state/owner/credit và nguồn receipt, không tự xóa dữ liệu kiếm được.

Phase đóng đường mở QC qua profile chưa bật, chưa đóng các gate actor HP/chiêu, vị trí/tầm đánh/AI, di chuyển qua cổng, tải 100 người, outage/retention/cost hoặc artifact cuối. Soak lease 3 giờ vẫn chạy trên bundle cũ, không xác nhận F13. Production chưa được deploy bởi phase này.
