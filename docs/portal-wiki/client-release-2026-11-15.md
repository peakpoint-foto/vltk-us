# Tích hợp tra cứu trong game với wiki chung

Tiếp tục thiết kế đã duyệt: game nhận catalog chung qua API có đăng nhập, giữ toàn bộ159 ID cũ và các mục game riêng. Không đổi công thức, lưu nhân vật, chiến đấu hoặc kinh tế. Baseline runtime9e97670/production1c46890e sau phase UI; giữ nguyên game trong artifact, không lấy thay đổi đang làm ở checkout E gốc.

Kiểm chứng full game bằng Wrangler local, D1/R2/DO local và một tài khoản/nhân vật riêng trong kho tách biệt dưới backups. Tái hiện qua selector → nhân vật → nút Hướng dẫn hoạt động → Tra cứu: bấm Hắc Diệp Hầu mở Biện Kinh vì cả hai ID37. Lỗi có ở catalog cũ lẫn dữ liệu mới; kiểm tra chỉ ID trong từng nhóm trước đây chưa bao phủ việc UI làm mất nhóm khi chọn.

Sửa bằng reference gồm nhóm và ID trong UI, còn API giữ nguyên các ID/group/schema. `lookup-ref.js` mã hóa cặp JSON; parser kiểm kiểu và tìm đúng nhóm, nhận tham chiếu raw cũ cho caller có sẵn. Desktop/mobile/Trợ Thủ và link chi tiết hoạt động đều phát reference có nhóm. Giữ lựa chọn khi đổi bố cục; không còn mở bản đồ từ lựa chọn quái sau xoay màn hình. Chuỗi trong thuộc tính vẫn escape HTML. HUD dùng document.baseURI cho ảnh sprite và con trỏ để tôn trọng base `/` mà portal đã đặt; baseline `/play/assets/...` bị404 trước sửa.

API tra cứu200 và304 đều private,no-store; ETag/memory cache Net tiếp tục dùng được. Staging chỉ thêm quyền đi qua wrapper cho route đọc `/api/tra-cuu`; xác thực server vẫn giữ, gameplay write/socket vẫn503. Bật cờ chung trên staging trước; production giữ0 đến khi full game local, artifact, stage và thử quay về legacy đạt.

Full game candidate đã đạt8 nhóm: vào nhân vật local thật;230 mục qua Net/ETag304; chọn đúng230 desktop và mọi fact verified; tìm không dấu/mã trùng; Trợ Thủ thật;230 mobile/detail/back; xoay màn hình; mất mạng rồi mở lại. Không có page error hoặc lỗi HTTP mới trong flow. Hai lỗi baseline được ghi riêng và không tính là phần sửa: assets/server.json là file tùy chọn trong gói đầy đủ; API tải trước tai-truoc hiện chưa được Worker hỗ trợ501. Không được suy diễn đây là toàn bộ game không còn lỗi.

Checker ghi complete=false trước cả startup/dependency load; regression kiểm thiếu dependency không được giữ báo cáo xanh cũ. Remote checker chỉ dùng tài khoản vận hành đã sở hữu, đọc endpoint và module UI trên selector, không vào nhân vật hoặc ghi gameplay. Full game loop/selector/character entry đã kiểm local; không gọi module probe remote là full gameplay E2E.

Gate phát hành: review độc lập; commit/freeze8 runtime blob và kiểm nguồn/cấu hình còn lại từ baseline;125 test; lặp full game trên artifact không route override; staging shared → legacy → shared, dữ liệu wiki vẫn137 và schema không thay; sau đó commit cờ production1, cùng nguồn8 file qua staging→production, kiểm guest401/contract/ETag/module/hash và khóa/thu hồi phiên QA. Không áp migration hay xuất bản nội dung trong phase.

Nguồn6c15357 đã qua125 test artifact; kiểm full game trên artifact không override đạt8 nhóm,230 lựa chọn desktop/230 mobile và các fact verified. Stagingffa78b9d đã qua API/module thật:guest401,230 mục chính xác,private200/304,Net tái dùng object,quái37 đúng nhóm,gameplay write/ws503. Triển khai cùng gói với flag0 thành a52c15d1:159 mục legacy khớp nguyên bản;wiki public vẫn137. Rollback Worker vềffa78b9d100% và kiểm lại230 mục đạt. Mỗi lượt chỉ mở tài khoản QA không có nhân vật, admin0/editor0; logout rồi khóa/tăng account version trong finally.

Sau bằng chứng trên, commit bật cờ production1 và freeze lại cùng8 nguồn trước staging cuối→production. Toàn bộ roadmap vẫn còn lịch runtime, nội dung/chính sách, đo performance5 lượt và các nghiệm thu F khác.

## Đã phát hành và kiểm lại

Runtime d3daf35: staginga04b2b72-726c-498c-b700-d8a3745d8b6e,production5c00b376-2db6-4f60-b125-7108f3eccf17; provider xác nhận mỗi môi trường100%. Cả hai cờ shared-client1. Trước production kiểm lại8 blob runtime đúng Git và422 nguồn/metadata còn lại giữ baseline; không thay schema hoặc nội dung.

125/125 test trên artifact cuối đạt. Full game local không route override đạt8 nhóm/230 lựa chọn desktop/230 mobile, mọi fact verified khớp; giữ đủ159 ID cũ. Probe remote cuối xác nhận catalog230 mục chính xác, guest401, private200/304, Net tái sử dụng object, mở đúng quái37; staging vẫn chặn game write/socket503. Hai actor chỉ được mở khóa đọc, không có admin/editor/nhân vật; cuối lượt đã logout, khóa lại và tăng account version. Không dùng API tạo tài khoản/nhân vật trên remote trong phase.

Crawl staging155 trang/147 URL sitemap và production173 trang/164 URL sitemap đều complete/ok=true, không lỗi trong phạm vi.25 smoke mỗi môi trường kiểm hash cả4 module client đã thay cùng main/net/logout/CMS/app cũ;4 probe cache/304/private/query mỗi môi trường đạt. Production vẫn8users/4characters/24posts/18published/10revisions, giống trước đợt này. Wiki public137 mục đã xác minh không đổi. Rollback flag drill và báo cáo shared/legacy/restored được lưu riêng; không diễn giải module probe trên selector remote thành full gameplay E2E remote.

Phase tích hợp dữ liệu tra cứu chung đã hoàn tất trong phạm vi này. Người chơi đang mở game cần tải lại để nhận JavaScript mới. Những API/asset tùy chọn baseline nêu trên, nguồn lịch runtime,8 cẩm nang đang draft, hai trang thông tin sử dụng, đo performance5 lượt/field metrics và các hạng mục F còn lại chưa được coi là hoàn tất.
