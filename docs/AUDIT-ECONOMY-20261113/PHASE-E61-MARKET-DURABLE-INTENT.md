# E61 — Biên nhận chợ và khôi phục yêu cầu đang chờ

2026-11-14. Branch `audit/online-economy-replay`; base GREEN7d08be5. Chỉ sửa/kiểm thử/commit local, chưa deploy production. Goal toàn diện giữ nguyên; E60 là tiến triển đã kiểm chứng, không phải kết thúc audit.

## Lỗi xác nhận và sửa

Yêu cầu đăng bán lại sau mất phản hồi trước đây có thể trừ thêm một đơn vị và tạo tin thứ hai. Đổi giá/thu hồi/mua không có ACK bền để nhận biết kết quả đã commit. Nay các thao tác tài sản chợ bắt buộc operation có chữ ký, gắn CID, fingerprint túi và sequence; dùng lại `npc-operation.js` với family market. Biên nhận và thay đổi hero/listing/tiền người bán cùng một transaction. Callback dựng lệnh SQL chạy sau khi biên nhận đã được thêm vào hero, tránh serialize hero trước receipt. Replay cùng packet trả ACK cùng ID và view/hero hiện tại; thay nội dung, CID, fingerprint hoặc operation đã retired bị409 và không làm lại tài sản.

Net.cho dùng cùng cơ chế pending sessionStorage đang có. Một hành động mới lấy quote đọc thôi, lưu chính xác packet trước gửi; khi đọc chợ hoặc gửi tiếp phải giải quyết pending trước. Gửi lại cùng logical intent khi pending chỉ nhận kết quả cũ; CID/token là envelope nên không biến thao tác cũ thành thao tác mới khi quote khác. Lỗi mạng/ACK sai/500 giữ pending;400/409 có quyết định từ server mới giải phóng pending. Không ghi được pending thì không gửi mutation.

Hộp định giá giữ bản sao món lúc mở, gửi selection gốc; server so UID/count/toàn attributes (bỏ vị trí ô) nên việc tự lấy quote mới không thể âm thầm bán món khác vừa dùng lại UID. Nhánh native direct mode vẫn giữ UID/key và bỏ selection web; không bật giao thức chữ ký web cho native.

Review phát hiện thêm hai lỗi đã tái hiện và sửa: (1) CID/version có thể đổi trong lúc dựng view replay; final raw read trước trả kết quả nay chặn CID đổi hoặc retry khi ver đổi, không trả hero/ACK cũ. (2) choLam và callback modal/board/trade cũ có thể áp/gửi cho nhân vật mới; nay giữ hero/world/slot, bỏ response/error cũ, và chặn dispatch từ UI cũ bằng ownership closure trong WeakMap. Mở sạp của mình đọc lại trạng thái để đối soát pending.

## Bằng chứng

- REDcde23fc:1PASS/11FAIL cho thiếu proof/receipt, replay, CID/fingerprint, retire, reprice/withdraw/buy ACK. Client RED713a81e:1PASS/7FAIL. Checkpoint16826a7 ban đầu là lỗi setup Node event surface, **không** tính là business RED; đã sửa fixture trước713a81e.
- RED72cecb1:12PASS/2FAIL cho stale replay view và0PASS/6FAIL cho choLam late response/error. Các lỗi review có kiểm thử trước bản sửa.
- GREEN market-replay14, market-request8, market-client-owner6; market-owner33 và market-contract15 đạt với actual HMAC quotes và declared SQLite. Helper quote không đi qua hook thay CID trong test, nên race vẫn xảy ra giữa handler read/write thật, không bị dịch sang lúc xin quote.
- Strict/controller hồi quy340/340: nền E60 gồm312 +28 mới. Bao gồm31NPC outbox,48NPC controller ownership và các inventory/activity/room/trade/reward/KimHoang/SatThu suites. `current-e61-regression.log`.
- Market workerd/D118/18:14hồi quy +4trường hợp giữ nguyên signed packet qua restart thật cho partial-stack listing, reprice (không ghi đè giá sửa về sau), withdrawal sau xóa listing, purchase sau xóa listing. So toàn dữ liệu DB của hai chủ; response có sap là view suy ra nên so riêng, không giả định sap đã persist. Old fresh-quote409 test vẫn chỉ là sold-listing rejection, không tính là receipt replay. `current-e61-runtime.log`.
- NPC workerd/D148/48 đạt, dùng chung receipt/state protocol. Tổng strict/controller +runtime =406 kiểm tra. `current-e61-npc-runtime.log`.
- Chromium market10/10 với actual UiWins/ItemDB/ChoTroi/GameWindows trade methods +full Worker/auth/D1. Có lost purchase ACK, partial-stack listing mất phản hồi **sau** commit, pending listing hỏng mạng **trước** commit, reload rồi đọc lại. Test so chính xác signed request và toàn ACK ID/CID/replayed, không chỉ kiểm pending biến mất. Stale modal/trade qua hero/world/slot kiểm cả synchronous API dispatch counter lẫn HTTP requests. Native-shaped case là packet capture, không native backend integration. `current-e61-browser.log`.
- Chromium NPC10/10 chạy lại trên build hiện tại vì helper/receipt dùng chung; lost ACK/reload upgrade/SatThu/refine/gold/goods/crystal/seasonal/TinSu/CotCo đều đạt. Tổng20browser scenarios, không cộng lặp vào406strict/runtime. `current-e61-npc-browser.log`.
- Cổng8797 có listener Node trước lượt kiểm thử này nên không dừng hoặc dùng lại. Fixture NPC nay hỗ trợ AUDIT_NPC_BROWSER_PORT (mặc định8797), lượt này dùng8807. Một lượt setup sai đường dẫn khiến helper chờ sai cổng rồi kết thúc với timeout45giây; giữ log `current-e61-npc-browser-setup-failure.log`, không tính là test đạt. Đã chờ đúng handle kết thúc trước khi sửa và chạy lại; lượt thực tế helper exit0. Cả8807 và8798 của lượt kiểm thử đều được xác nhận đóng.
- Hai reviewer độc lập duyệt sau khi sửa các finding: source reviewer tự chạy94checks gồm18runtime; test reviewer tự chạy replay14/runtime18/main6 và kiểm Python/ACK/counter/cleanup. Các kiểm thử RED về final view/client ownership và assertion ACK là phản hồi review đã xử lý; không còn finding trong scope. Cấu hình port phụ được cả hai kiểm syntax và nhất quán shutdown; không chạy native backend.

## Vận hành và hand-off

Không cần bảng/migration mới; dùng protected hero.srv.npcOps hiện hữu, chung sequence với các NPC và giữ tối đa8receipt. Receipt bị loại khỏi cửa sổ vẫn bị từ chối bởi sequence, không thực hiện lại. Các menu chợ và mutation cần SESSION_KEY hiện có; triển khai client/server cùng build khi sau này được yêu cầu deploy. Client/API cũ thiếu proof nhận409 và không trừ đồ; cần reload client mới. Các test/helper/probe được cập nhật tạo proof thật, không có bypass cho production.

Pending dùng sessionStorage: đã kiểm reload và client object mới, chưa chứng minh phục hồi sau đóng hẳn tab/trình duyệt hoặc mọi multi-tab/workflow. Không lưu dữ liệu tài khoản khác vào pending key hiện tại. Sequence và chữ ký bảo vệ retry; chưa coi chúng là chứng nhận toàn bộ native market/insurance hoặc listing revision.

server1/native executable không được chạy hoặc sửa. Catalog/giá/thuế/công thức cấp vật phẩm không đổi. Hợp đồng native UID/key được giữ bằng regression; balance và behavior native đầy đủ vẫn cần đối chiếu theo full audit.

E09 probe vẫn OPEN: cấp30, zone19/template11 không actor/hit vẫn195EXP; log `current-e61-probe.log` là characterization. World stall mở/đóng/rao, vị trí/discovery, account-wide response ordering, stock revision, full native combat/loot/lifecycle và positive full-game browser vẫn còn việc. Không tuyên bố chơi online hoàn hảo hoặc goal hoàn tất.
