# F26 — checkpoint client chuyển bãi, phase vẫn mở

Tiếp nối checkpoint f69d611 trong KHAC-PHUC-Y-DINH-CHUYEN-BAI.md, giữ toàn KE-HOACH-QUYEN-CHUYEN-BAI.md. Không deploy; staging do luồng kia phụ trách. Chưa bật guard cấm mọi nhip đổi bãi vì revive/PLD và ma trận caller còn phải nối.

## Thay đổi và contract

TravelQueue lưu một yêu cầu vào sessionStorage trước khi gửi; key tách tài khoản/slot/CID. Packet giữ nguyên cid/stream/seq/from/epoch qua mất mạng và reload. Mở drink-stream mới không mint lại yêu cầu cũ; stream mới chỉ dùng cho hành động mới sau khi xử lý xong pending. CID khác không nhận pending cũ. ACK phải khớp intent/character và di với nv.viTri; lỗi ghi ACK cục bộ giữ pending để retry an toàn. Không có storage khả dụng thì không bắt đầu chuyến chưa lưu được.

sendTravel giới hạn20giây và hủy transport khi hết hạn, nhưng giữ packet vì máy chủ có thể đã commit. HTTP200 malformed cũng giữ pending. Với4xx có snapshot canonical đúng CID, client đồng bộ mà không tự thực hiện lại hành động bằng seq mới. Server denial lấy JSON gốc row.data, không trả clone đã bị thay đổi một phần trước khi từ chối. Stream active đã bị retire cần vào lại nhân vật để được server đăng ký mới; không tự nhận lại nonce cũ.

Main đăng ký/recover pending trước khi chọn world khi vào game. Xa phu đi bãi/thành, nhiệm vụ sát thủ, phù, trở lại và TKsignup đã gọi travelAction ở bản web. Adapter chờ pulse cũ, gửi vị trí cuối qua pulse, rồi mới lưu intent/gọi server. Server trả điểm đến; client áp nv/drinks và dựng world từ điểm đã xác nhận. Vẫn giữ dự đoán di chuyển thông thường và chỉnh theo server. Trong lúc chuyển hoặc còn kết quả chưa biết, dừng simulation và heartbeat world cũ, vẫn vẽ UI. Đây là điều kiện cần: nếu tiếp tục pulse world cũ khi response bị mất thì đường raw public-hop chưa khóa có thể ghi đè chuyến đã commit.

Các pending kill/pickup/drink được gửi trước chuyến; lỗi flush trả các hàng đã tách về hàng chờ, drink vẫn giữ intent bền. Không dùng chỉ tọa độ dự đoán để cấp quyền gần NPC. Trợ Thủ chỉ lên xe khi đến gần; hết30giây hoặc không có provider thì báo chưa đến được, không teleport. Finder và menu bổ sung dùng service thực tế thay regex tên script, nên nhận cả Lâm An customscript.

CharacterView chặn CID khác, version cũ và transferEpoch cũ trước khi áp snapshot. drink-stream/do/nhip/travel có character={cid,ver,epoch} cùng dữ liệu trả; nhip dùng final canonical snapshot, do/open dùng version của CAS vừa hoàn tất. Response phòng cũ có nv.srv.travelEpoch vẫn bị chặn dù chưa có character frame. Chưa coi đây là chứng minh ordering cho mọi API chưa có version hoặc room lifecycle; còn phải kiểm ma trận caller trước guard.

## Khôi phục đúng dịch vụ Lâm An

Script gốc gọi CityStationCommon, dùng CITY_OPTIONS có TownPortalFun. tools/trich-thoai-xa-phu.mjs đọc hai nguồn Lua dạng byte, ghi xa-phu-lam-an-source.json với hash và capability; không sửa nguồn gốc, không chạy Lua. bo-sung-xa-phu thêm riêng mục trở lại/node tương ứng vào menu Lâm An, giữ các provider/nhãn khác. travel-catalog đã sinh lại. Server vẫn kiểm đúng TownPortalFun, không nới thành WayPointFun.

travel-carriage-source.mjs kiểm mọi raw source hash của cả PACK và hai Lua cùng extractor. Trong phiên quyền đọc giới hạn, chạy audit này cần quyền đọc script gốc; công cụ chỉ đọc dữ liệu game. Kiểm đã đạt. Regression policy bỏ TownPortalFun trong catalog fixture thì return403 và trả snapshot chưa sửa; khôi phục dịch vụ thật thì Lâm An return200. Đây là kiểm policy/capability; E2E đi bộ lần này ở Ba Lăng.

## Bằng chứng hiện tại

Clean index export không có foreign clearNpcLuck/luckyIcon. JSON báo cáo: travel-client-browser-a1604c70.json. Worker native SHA256a1604c70b9e06dc3dc5109c2a2a2b7f1c5c3418edb1f50af2d3caef9486fbbf0; Main HTTP-served SHA256183ac1e2602f9f888bc1c986c665c3af400dc1531b343443d7ae7da49cb7ed2a. Đã so mọi client module trong báo cáo với byte Git index, không lấy hash working tree có foreign hunk.

- Chromium thật + Main/World/Net + Worker/D1 cục bộ: đăng nhập qua UI, mở NPC/menu thật, chọn319 bản chung; route.fetch nhận200 sau commit rồi abort phản hồi. Trong3khoảng nhịp, toàn viTri và travelEpoch server giữ đúng commit trong khi client còn world53. Reload khôi phục world319 đúng z/x/y/c, pending sạch, epoch chỉ tăng1.
- Gọi đúng dungPhu mà GameWindows sử dụng; làm mất phản hồi sau commit lần nữa. Reload về Ba Lăng đúng z/x/y/c, từ5còn4phù, epoch chỉ tăng thêm1. Không gọi trực tiếp backend thay cho adapter Main ở bước này.
- World.walkTo đi bộ thực từ landing thành đến NPC trong70đơn vị logic, chọn menu trở lại. Server/client về đúng portal z319,x1404,y1158,c1, portal bị xóa, vẫn4phù; tổng epoch1→4 cho đúng3chuyến. Không có pageerror. Python reviewer yêu cầu tăng assertion từ chỉ zone lên toàn tọa độ/instance/epoch và pending; đã sửa, chạy lại toàn chuỗi exit0. Screenshot ở .audit-release/tmp/travel-browser-*.png, không dùng làm benchmark.
- travel-authority-runtime4nhóm, inventory-runtime12nhóm, presence-commit-runtime3nhóm đều đạt trên Worker hash trên. Các lỗi trigger được chủ động gây và xác nhận rollback, không phải lỗi sản phẩm bị bỏ qua.
- Unit/consumer: travel-queue, travel-client, character-view, travel-main-contract, travel-catalog, carriage-client/source, movement entry/bootstrap/startup retry đạt. Bộ replay canonical và quyền travel strict đạt. Source contract test chỉ bổ sung kiểm caller; không thay thế E2E.
- JS/Python review clear sau sửa source hash gate và assertion E2E. Browser/fixture/native processes đã dispose hoặc dừng và quan sát exit0; không có phiên kiểm thử còn chờ. Fixture chỉ bind loopback, test files bị loại khỏi assets triển khai; đọc asset giới hạn theo thư mục đã resolve.

Để lặp lại: đặt AUDIT_TOOL_MODULES theo môi trường đã ghi trong hand-off trước và TEMP/TMP ở ổE; chạy node --import ./backend/test/register.mjs backend/test/travel-game-server.mjs từ clean export, lấy READY URL; tại repo chạy python -B backend/test/travel-game-browser.py <READY-URL> --lost-response. Fixture mới cho mỗi lượt đầy đủ, vì test dùng tài khoản/nhân vật seed thật và để lại kết quả đúng sau chuyến. Dừng bằng URL loopback /src/audit-travel-stop.js, rồi đợi process terminal. Không trỏ harness vào staging/production.

## Việc tiếp tục trước chốt phase

1. PLD cross-HTTP replay/tripID: di/ve/cap/huy/chet vẫn chỉ có pin UUID trong một request qua CAS retry. Nối contract client/seq/epoch dùng chung, thử request cũ sau chuyến mới, mất response/reload/restart và rollback.
2. Revive và mọi caller room: kiểm server commit vị trí/health trước dựng world, cùng-zone PH revive và fallback đăng nhập room. Chưa dùng central client hint hay ngoại lệ raw pulse để che thiếu một đường chuyển hợp lệ.
3. Kiểm đầy đủ7town/các provider reachable,45đích, TKsignup/caller sát thủ/Trợ Thủ/private và nhiều tài khoản. Lần E2E này chỉ chứng minh chuỗi Ba Lăng↔319, không suy rộng thành mọi bãi/cổng.
4. Sau khi đường hợp lệ đầy đủ, bật guard chặn nhip đổi bãi trước source/loot và chạy PoC raw cùng actual client. Kiểm replay khi stream bị retire, local storage lỗi và ordering tất cả API cần thiết; hiện các nhánh đó có unit, chưa đủ E2E toàn ma trận.
5. Build/manifest/hashes cuối sau mọi sửa, review toàn phase, actual Assets/edge, tải100 target60vòng1Hz và các gate vận hành còn mở. Chưa chạy profile cuối cho checkpoint dở; các profile trước vẫn FAILED, không hạ target.

Goal tổng vẫn gồm AI/vị trí quái/tầm đánh/chiêu/skill/alive/performance/vòng đời/vận hành. Hand-off này là checkpoint để tiếp tục; không là phê duyệt triển khai hoặc kết luận toàn F26 hoàn tất.
