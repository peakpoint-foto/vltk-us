# F26 — checkpoint máy chủ, chưa hoàn tất phase

Đọc cùng KE-HOACH-QUYEN-CHUYEN-BAI.md và TIEN-DO-QUYEN-CHUYEN-BAI.md. Đây là bàn giao trạng thái đang làm; chưa nối client/guard, chưa bàn giao triển khai. Staging do luồng kia phụ trách. Goal tổng và mọi gate tải/AI/tầm đánh/vận hành vẫn mở.

## Contract đã chạy trên HTTP/D1 thật

POST /api/travel cần phiên đăng nhập. Payload gồm o, kind, các tham số hành động và intent={cid,stream,seq,from,epoch}. cid là characters.id, stream do /api/drink-stream đăng ký, seq là bộ đếm chuyển bãi riêng trong stream (không dùng bộ đếm uống thuốc), from là bãi đã lưu, epoch là srv.travelEpoch hoặc0 cho legacy chưa có trường này. Không gửi x/y làm nguồn điểm đến.

|kind|Tham số|Quyền và kết quả|
|---|---|---|
|farm|z,c tùy chọn0/1|Gần provider WayPointFun trong80đơn vị logic, đủ minLevel; catalog chọn landing. c1 chỉ319 đang bật chung.|
|town|z|Gần StationFun; town khác hiện tại; không đi325 bằng đường này.|
|signup|phe0/1|Gần WayPointFun; hai landing TK_BD thật ở325.|
|phu|z,u|Đang farm công khai, không bờ Bắc/thuyền/private; đúng item townportal, town đích không325. Chụp srv.portal từ vị trí D1 và trừ1phù cùng giao dịch.|
|return|Không nhận điểm trở lại từ client|Gần TownPortalFun; srv.portal phải đúng CID, farm hợp lệ, đủ cấp và terrain đi được. Xóa portal cùng chuyển vị trí. hero.diemCu không cấp quyền.|

Nhân vật đã marked-dead hoặc máu đã biết<=0 không bắt đầu hành động mới. Đích45bãi/7town/23provider nằm trong travel-catalog.json có hash và test source; bờ Bắc3360, thuyền337–339, private không có đường Xa phu trực tiếp.

Mỗi hành động commit item/portal/viTri/srv.vt/travelEpoch/receipt dưới một activityWrite UID+slot+CID+ver và chanNT. Không có lệnh ghi tiền hay cursor rời giao dịch. Hai request cùng intent: một thắng, request còn lại đọc lại receipt và trả200 không tiêu thêm. Seq tương lai/seq cũ khác hành động/stream chưa đăng ký hoặc bị retire trả409. State receipt đã có nhưng malformed không được xem là legacy trống để mở lại seq1.

ServerTransfer và sửa anchor đều tăng travelEpoch, kể cả cùng bãi. Pulse thông thường không tăng epoch này. Vì vậy intent mới bị từ chối nếu một chuyến khác đã xen vào. Retry của chính intent đã commit được ACK trước kiểm origin cũ; response di luôn là vị trí hiện tại từ D1, không kéo client về destination lịch sử. Response có nv,drinks,character={cid,ver},travel={cid,stream,seq,replay},di={z,at} cùng snapshot của lần đọc/commit đó. Chưa có adapter client áp version này.

## Bằng chứng và giới hạn

- movement-intent.mjs đạt: stream server/CID/sequence/fingerprint, stale epoch, retirement, receipt copy, malformed state và same-zone/repair epoch.
- travel-authority.mjs đạt: provider/level/dead/target, hai signup, phù/return server, forged diemCu, SQL rollback, hai request trùng, bản chung và replay stream cũ sau chuyến stream khác.
- travel-authority-runtime.mjs đạt4nhóm trên HTTP/auth/Worker/D1 thật, gồm trigger lỗi, concurrent phu, signup và return service denial Lâm An. Bundle cuối282dec411194a074e6c9724c07d7983915045df3ef72ef8b131fd02f2c6cad7c từ clean index export, không foreign NPC luck. Có PLD checkpoint đang làm cùng F26; không coi là bản phát hành.
- Trước sửa policy return, bundle2b7cb092 đạt thêm native bootstrap và PLD. Chỉ travel runtime được chạy lại trên hash282dec411; không đánh tráo hai hash. Strict13serverTransfer,12PLD, entry/bootstrap/startup và catalog đều đạt. Không chạy profile tải cuối vì client/guard chưa nối xong.
- Review JS phát hiện2lỗi đã RED/GREEN và recheck clear: malformed receipt resetseq; dùng nhầm WayPointFun cho return. Review SQL không có finding trong transaction/replay component.

## Công việc tiếp theo không được bỏ

1. Adapter Net/Main/World giữ phản hồi dự đoán theo lựa chọn người dùng, lưu intent trước gửi, retry nguyên packet khi chưa biết kết quả; không tự mint stream/seq để gửi lại phù. Đồng bộ character version/CID và pending drinks, khôi phục sau reload, xử lý retired stream mà không tiêu lại hành động chưa biết kết quả.
2. Client phải gửi vị trí cuối đã được pulse chấp nhận trước kiểm gần NPC; không tin vị trí dự đoán làm quyền. Thay fallback tự lên xe sau30giây/không tìm được NPC. Finder Lâm An hiện dựa regex车夫 nên bỏ sót customscript s1:lam-an-station.
3. Lâm An hiện chỉ quảng bá StationFun/WayPointFun, nên return bị từ chối đúng policy. Trước guard cần đối chiếu script gốc/shared CityStationCommon để khôi phục dịch vụ trở lại hợp lệ và thoại tương ứng; không nới server thành mọi dịch vụ chung để che thiếu dữ liệu.
4. PLD mới có pin UUID trip trong một request/CAS retry, chưa có replay xuyên HTTP. Nối cùng contract stream/seq +tripID cho di/ve/cap/huy/chet, không để cancel cũ hủy chuyến mới. Kiểm mọi caller private/revive/VA/TK/PH/VD/island trước guard.
5. Chỉ sau khi các đường hợp lệ đã nối: chặn mọi raw nhip đổi bãi trước source/loot, actual client nhiều tài khoản/reload/restart/outage/CAS/rollback, manifest/hash/review và tải100 target60vòng1Hz. Không hạ gate để chốt phase. AI/vị trí quái/tầm đánh/chiêu/vận hành vẫn là scope goal sau đó.

Không deploy checkpoint này. Rollback phải theo nhóm dependency route/index/intent/epoch/hooks và client tương ứng, không gỡ riêng helper còn import; luôn giữ dữ liệu nhân vật và các sửa của luồng khác. Tài liệu hand-off phase cuối cần thay checkpoint bằng hash/gate thực sau khi toàn F26 hoàn tất.
