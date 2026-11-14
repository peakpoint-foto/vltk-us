# Audit logic online và tài sản — 13/11/2026

## Trạng thái: đang khắc phục, chưa đủ điều kiện phát hành

Không deploy, không gọi production, không sửa server1. Backend web là Workers/D1/DO tự xử lý gameplay; không được coi mọi hành vi web là hành vi executable server1. Người dùng đã yêu cầu sửa các lỗi xác nhận và tiếp tục audit; mục tiêu vẫn active.

Vòng bổ sung: đã chặn các lỗi bảo toàn túi/kho và đổi điểm, đồng bộ Tử Mẫu Lệnh theo script server1, sửa lưu mật mã rương và bộ đếm sai khi có yêu cầu đồng thời. Bằng chứng mới ở E34–E39 bên dưới. E09 và các hạng mục combat/balance toàn diện vẫn OPEN; kết quả kiểm thử cục bộ chưa đủ để xác nhận chơi online hoàn hảo.

Vòng nhịp E40–E43: đã sửa tiêu nhầm đồ khi uống, số lượng không nguyên, Sắp xếp quên trừ thuốc chờ gửi, retry nội bộ trừ thuốc hai lần và nhịp cũ ghi đè nhân vật mới. E43 đã sửa trên nhánh audit/online-economy-replay bằng nonce do máy chủ cấp, sequence/CID bền cùng túi và hàng chờ client tồn tại qua reload. Chi tiết phase, giới hạn và lệnh kiểm chứng trong PHASE-E43-REPLAY.md. E09 vẫn OPEN; mục tiêu audit tổng thể chưa hoàn tất.

Vòng NPC E44–E45: đã sửa cấp/chế đồ vượt chồng/lưới và ghi đè nhân vật thay thế trong năm handler NPC/thưởng cấp. Kiểm mới35/35 và HTTP/workerd/D1 13/13; bằng chứng RED trước sửa9PASS/26RED ở checkpoint5309545. Chi tiết và giới hạn ở PHASE-E44-NPC.md. E09 được đo thêm tác động tài chính: map19/template11/cấp30 không actor, không hit vẫn được195EXP+118lượng; tiếp tục OPEN.

E09/A đã có nền preview actor do server cấp và lưu bền, mặc định tắt: catalog37 vùng đủ dữ liệu, counter đổi bãi gắn CID, kiểm19/19 và Worker/D1 restart12/12. Đã sửa các lỗi rotation/alias được reviewer tái hiện. Chưa nối combat/client hoặc phát thưởng; private preview chưa thay thế world/lifecycle native. E09 vẫn OPEN vì legacy kill còn cấp195EXP+118lượng. Chi tiết: E09-A-ACTOR-ADMISSION.md; kế hoạch đầy đủ giữ các gate combat, native world, economics và client migration.

E09/B1 đã trích offline nguồn đặt NPC native và bằng chứng engine world/lifecycle:23.756 bản ghi cho37 vùng, map19 có828 bản ghi/68 trong viewport thay vì đàn16con của preview.36 vùng có region nguồn;342 thiếu mapping/data, chưa được coi là world trống. Compiler/binding kiểm hash và không đoán các trường chưa rõ. Python17/17, refs37, admission19/19 +workerd12/12, QC/SN/MCV đạt; chi tiết E09-B1-NATIVE-SOURCES.md. Chưa nối shared actor/attack/death/reward, E09 tiếp tục OPEN.

## Bằng chứng mới

`probe-before.log` ghi 8 lỗi tái hiện bằng handler thật + SQLite strict không tự chữa schema. Bản thử đầu E09 bị chặn vì nhân vật cấp 1 ở bãi cấp 25, không được tính là chứng cứ lỗi. Bản thử sau dùng cấp 30 và tái hiện cấp EXP không có hit. Các handler đi qua `chayCoThu`, nhưng không qua HTTP auth/edge. Không dùng TEST_MODE. Probe là characterization: dòng REPRODUCED với FIXED là assertion hành vi đã sửa; E06/E09 vẫn là assertion hành vi lỗi còn tồn tại.

| ID | Mức | Phát hiện | Trạng thái hiện tại |
|---|---|---|---|
| E01 | P1 | Chợ gộp theo u cục bộ nhân vật: ms:1502 biến thành thêm ms:206 | Sửa local: cấp u mới phía nhận, so đủ thuộc tính khi cộng chồng |
| E02 | P1 | Túi 120 dòng bị slice sau mua, tiền trừ nhưng món biến mất | Sửa local: kiểm lưới thật, thiếu chỗ trả 409 giữ tiền/tin. Fixture 120 dòng không đồng nghĩa mọi túi đầy |
| E03 | P1 | Đăng/thu hồi trang bị làm mất d/m và dữ liệu khác | Sửa local: lưu snapshot item đầy đủ trong cho.item; tin cũ không thể tự phục hồi thuộc tính đã mất |
| E04 | P1 | Vứt đồ gọi DO trước CAS; retry tạo hai món từ một lần trừ | Sửa local: ground_items + nhân vật trong một batch nguyên tử, không publish trước commit |
| E05 | P1 | DO từ chối z=0 nhưng handler vẫn trừ món và trả thành công | Sửa local: từ chối zone không hợp lệ, giữ nguyên túi |
| E06 | P2 | Hai bên xác nhận giao dịch không cần khóa | Sửa local: bắt buộc hai khóa, thay offer xóa khóa/xác nhận, hỗ trợ bỏ khóa; revision client còn cần audit |
| E07 | P1 | Mã quà ghi nhận đã dùng trước CAS; xung đột khiến mất thưởng | Sửa local: quota + marker + thưởng cùng batch; replay không cộng thêm |
| E08 | P1 | Người bán xóa nhân vật cuối, giao dịch vẫn trừ tiền mua nhưng không cộng bên bán | Sửa local: kiểm người nhận tiền và guard số dòng cập nhật trong batch |
| E09 | P1 | Đường legacy /api/nhip cấp EXP/tiền theo khai báo kill không có actor/hit | OPEN: phép đo hiện tại lvl30, map19, template11 nhận 195 EXP +118 lượng; chưa đo quy mô hàng loạt |

E04/E07 là fault injection có kiểm soát; không phải phép đo race production. Trigger version được thay trong transaction thử nên rollback cùng transaction; kiểm retry nhưng không chứng minh bảo toàn một writer độc lập đã commit.

## Kiểm chứng bản sửa

- `probe.mjs`: kiểm E01–E08 sau sửa, E09 vẫn là hành vi lỗi chưa sửa.
- `backend/test/durable-ground.mjs`: 9 ca đạt, gồm hai người tranh một món, lỗi INSERT/DELETE rollback cả tài sản, túi 60 ô chật vẫn nhận chồng cùng loại, metadata, phòng mới đọc lại món, cleanup hết hạn, tranh lượt quà cuối, cùng tài khoản nhận quà đồng thời và số lượng dạng chuỗi. Dùng shim SQLite hiện có (có schema healing), không chứng minh live D1.
- `datchung.mjs` chuyển sang chạy bộ durable-ground vì hợp đồng DO /dat,/nhat cũ đã được thay bằng chuyển quyền sở hữu qua D1.
- `chuanhoa.mjs` chạy lại 48/48 sau bản sửa. Bộ này kiểm các công thức hiện tại, không tự chứng minh các giả định cân bằng là chuẩn server1.
- Trước sửa: kho 17/17, session-security 5/5, chuanhoa 48/48. Log trước/sau giữ riêng.
- Sau sửa đã chạy thêm kho 17/17, nho 13/13, vong5 7/7. Không cộng lại các lần chạy trùng thành ca mới.
- Gift item đã chuyển sang nhanMon, giữ k/metadata và từ chối túi đầy trước quota; probe strict xác nhận không mất quota/marker/tiền khi đầy túi.
- Review tìm thêm phép cộng số lượng dạng chuỗi gây nối chuỗi; đã chuẩn hóa số nguyên và có test. Review cũng tìm client không cho bấm nhặt lại sau đầy túi; đã trả nhat.day/mat theo hợp đồng client và kiểm payload trong test. Chưa chạy browser E2E.

## File thay đổi trong đợt này

Backend: api/do.js, api/nhip.js, api/cho.js, api/maqua.js, tui.js, phong/index.js; module mới dat-ben.js và cho-schema.js. Baseline schema.sql được nối thêm ground_items; staging-migrations/0008_ground_items.sql chưa áp dụng remote. Cột cho.item được tạo có kiểm tra trong marketSchema; cần kiểm đường migration deployment theo môi trường thật trước release. Không sửa các file auth/WS đang được phiên khác cập nhật.

Test: durable-ground.mjs, datchung.mjs chạy lại hợp đồng mới; docs/AUDIT-ECONOMY-20261113/probe.mjs chứa cả assertion bản sửa và E09 còn OPEN. Đọc từng nhãn, không coi exit0 của probe là mọi lỗi đã sửa.

## Tiếp tục: giao dịch và thưởng đăng nhập

Đã sửa api/giaodich.js: snapshot item giữ metadata, không gộp theo u người gửi, thiếu lưới nhận/hoàn trả thì giữ escrow. Thêm trade-schema.js ghi a_slot/b_slot, tiền và đồ hoàn về nhân vật gốc, không cho nhân vật khác cùng tài khoản cấp thêm tài sản vào giao dịch đó. Legacy escrow có tài sản nhưng thiếu slot được giữ nguyên và báo cần phục hồi, không đoán slot. api/nv.js DELETE có điều kiện NOT EXISTS giao_dich trong cùng câu SQL, ngăn xóa nhân vật đang giữ giao dịch. Bộ trade-assets.mjs đạt 9/9; review độc lập chạy lại đạt và chưa thấy blocker trong phạm vi này.

Mở mới E10 (P1): nhận Xu ngày1, chon=lai, nhận Xu ngày1 lần nữa cùng ngày. Test RED xác nhận 200 thay vì409. E11 (P1): điểm danh ghi marker trước lưu nhân vật; ép lỗi lưu để lại marker nhưng không có thưởng. E12 (P1): thưởng đăng nhập cộng Xu trước cập nhật marker; ép lỗi marker vẫn cộng20 Xu. Bản sửa dùng batch gồm hero CAS + marker có điều kiện, reset giữ ngày đã nhận; trả phí yêu cầu hoàn tất42 ngày đúng chú thích hợp đồng hiện có. Không đổi bảng Xu tự chọn của web thành lời khẳng định chuẩn server1.

reward-atomic.mjs: 7/7 đạt, gồm hai slot cùng tài khoản tranh nhận, reset miễn phí/trả phí trong ngày, full bag giữ lượt và hai fault injection. reward-before.log ghi4 lỗi RED ban đầu. Đã chạy lại thuongdn6/6, f1316 9/9, thuongonline8/8, nho13/13. Review độc lập bản thưởng không thấy blocker mới; reviewer chạy4 ca ban đầu và bộ thuongdn6 ca, kiểm bổ sung tranh slot/túi đầy/reset trả phí. Bộ7 ca cuối do agent chính chạy đạt. Đây vẫn là SQLite local, không chứng minh D1 production.

Lịch thưởng đăng nhập đang UTC, các hệ khác UTC+7; cần đối chiếu chính sách ngày và server1 trước thống nhất. Luồng controller giao dịch đã được nối lại bên dưới; kiểm khung game đầy đủ còn mở.

## Tiếp tục: tranh lời mời và xác nhận cũ

E13: hai lời mời 1→2 và3→2 đồng thời đều200. E14: phiên bản xác nhận cũ sau đổi offer vẫn200. E15: hủy với id phiên cũ vẫn hủy được phiên thay thế. trade-revision-before.log ghi ba ca RED trên bản trước sửa.

Đã thêm rev và trigger trade_single_account trong trade-schema.js: INSERT kiểm độc quyền tài khoản bên trong giao dịch SQLite/D1. Tất cả thao tác lên phiên hiện tại cần id đúng; dat/tien/khoa/xn cần rev đã xem. Đổi offer và bỏ khóa tăng rev; xác nhận/final settlement có điều kiện rev. E16 do review phát hiện: bỏ xác nhận bằng xn,on0 cũng phải tăng rev và xóa xác nhận cả hai, nếu không lệnh đồng ý trước đó có thể phát lại. Đã sửa và có ca hồi quy.

trade-assets.mjs hiện13/13, chạy strict-db.mjs bằng node:sqlite, dùng schema khai báo và DDL thực tế của sản phẩm, không tự chữa bảng/cột thiếu. Ba ca RED được bổ sung vào9 ca cũ, ca thứ13 kiểm rút xác nhận rồi replay. Không cộng lần chạy lặp thành ca mới.

Web Net.giaoDich gửi id/rev của trạng thái nhận trước đó. Khi409, chỉ tải xem lại, gắn trạng thái vào lỗi và gdLam hiển thị lại; không tự phát lại thao tác tài sản hoặc xác nhận. trade-net.mjs kiểm adapter gọi xn→xem đúng một lần, giữ lỗi và snapshot cập nhật. Đây là test module, chưa phải browser E2E; hợp đồng gd.p/dat.ds còn thiếu nên chưa tuyên bố giao diện giao dịch chơi được.

trade-runtime.mjs đã chạy Miniflare5.20261110.2-beta/workerd cục bộ với D1: hai INSERT tranh tài khoản có đúng một thành công; guard lỗi sau trừ tiền hoàn tác balance về100. Test dùng bảng DDL tối thiểu có liên quan và tradeSchema thật, không chạy toàn Worker/auth/socket. Không có gọi tài khoản Cloudflare hoặc deploy. Hai lần cấu hình runtime ban đầu fail validation; chỉ log current-trade-runtime.log exit0 là kết quả sau cấu hình đúng qua converter có sẵn trong package.

Cần tiếp tục: khung game đầy đủ end-to-end, migration/backfill dữ liệu cũ trùng phiên không được tự xóa escrow, baseline/schema extensions, test cross-process D1 và crash/restore. Trigger không sửa các duplicate legacy đã tồn tại trước khi cài. Mục tiêu vẫn active.

## Tiếp tục: hợp đồng giao diện và hai trình duyệt

Đã thêm trade-contract.js trả gd.p/xin theo góc nhìn và slot người chơi, vẫn giữ a/b cho API hiện có. Nhịp nhip trả trạng thái giao dịch cho hai bên và cập nhật tài sản phía bên chờ sau settlement. tradeSnapshot lấy character + giao dịch bằng cùng một câu SELECT JOIN để tránh trả trạng thái đã kết thúc với túi/tiền trước khi giao xong. Net.pulse ghi nhận id/rev trước trả kết quả hiển thị.

trade-items.js xử lý dat.ds theo danh sách ID và vị trí, hoàn toàn lấy vật phẩm từ bag/escrow server. Kiểm8×4 ô theo kích thước thật, không chồng ô, không trùng ID, giới hạn32 món, từ chối null/mã giả/món khóa hoặc có hạn; bỏ qua k/n giả do client đính kèm. Các món chuyển vào escrow có ID âm riêng; nhận/rút món cấp ID mới trong túi. Rút không đủ chỗ thì giữ nguyên tài sản. API dat.u cũ cũng kiểm khóa/hạn và dùng ID âm.

GameWindows hiển thị món escrow từ snapshot thay vì tìm lại trong túi, hiển thị gold đã trừ escrow đúng một lần. Chặn thao tác mới khi thao tác trước đang chờ để không gửi cùng revision cũ; giữ món đổi chỗ trên tay trong escrow tới khi đặt hoặc rút xong; đóng khung gắn id phiên gốc. Review đã tái hiện các lỗi queue/swap/cancel này rồi kiểm lại bản sửa, không còn HIGH trong phạm vi controller. Nhánh chuột phải cũng có pending guard.

Kiểm chứng hiện tại:
- trade-ui.mjs chạy strict SQLite: mời/nhận lời, góc nhìn hai phía, đặt/rút qua ds, giả k/n, null, trùng ID, ngoài lưới, khóa vật phẩm, tiền, khóa/xác nhận và settlement đều đạt trong luồng tích hợp.
- trade-assets13/13, trade-net, durable-ground9/9, reward-atomic7/7 chạy lại đạt. chuanhoa ở snapshot workspace hiện tại là50/50 (có cập nhật từ phiên khác, không quy thêm hai ca đó là thay đổi của đợt giao dịch).
- trade-browser.py dùng native Playwright với hai Chromium context riêng, cookie HTTP auth thật của Worker, production Net và các phương thức _gdGui/_gdGoi của GameWindows. Đi qua mời→nhận→đặt item→tiền→hai khóa→hai xác nhận→heartbeat cuối; sau chỉ một xác nhận bên nhận vẫn1000 và túi rỗng; sau hai xác nhận bên gửi900/túi rỗng, bên nhận1100/chính xác1 armor:1 n1 m90 d=[[life,50]], UID dương, hai phiên đóng, không pageerror.
- trade-browser-server.mjs chỉ bind127.0.0.1:8793, strict SQLite với baseline và portal migration0001; fixture không bật TEST_MODE. with_server.py đã khởi động và dừng fixture sạch sau test. Lần đầu fixture thiếu portal_rate_limits đã báo lỗi rõ, sau áp migration thật mới chạy đạt.

Giới hạn: HTML fixture thay giaoDichVe/_gdVe bằng render đơn giản. Bằng chứng trình duyệt xác nhận HTTP/controller/asset lifecycle, không chứng minh khung sprite thật, tooltip, kéo-thả PC/mobile hoặc toàn vòng gameplay. Không dùng fixture để kết luận game online hoàn hảo. Chưa deploy.

Chạy lại browser từ backend/test:
`python C:/Users/Admin/.agents/skills/webapp-testing/scripts/with_server.py --server "node --import ./register.mjs trade-browser-server.mjs" --port 8793 -- python trade-browser.py`

## Tiếp tục: PvE và Rương Thần Bí

E09 vẫn OPEN. Rà main.js/world.js cho thấy web tự spawn, tự trừ HP rồi gửi kill theo mã mẫu, không phải actor/generation do server cấp. nhip.js cộng srv.dmg theo mã mẫu từ hit client, không xác minh kỹ năng đã học/crit/cooldown ở đường này. pve-characterization.mjs dùng strict SQLite, không TEST_MODE, tái hiện kill-only có EXP và hit với mẫu hợp lệ nhưng không actor thật + kỹ năng chưa học vẫn có EXP. Không coi chỉ bắt có trường hit là sửa được ranh giới tin cậy.

Đã chặn một đường cấp thưởng sai độc lập: mẫu NPC không có trong mob-hp không được dùng máu fallback để cấp thưởng. Bỏ ép32bit ở mã template để ID tràn/fractional không biến thành mẫu hợp lệ; lọc kill không phải array đủ7 trường. Test xác nhận không EXP/gold/items từ mẫu lạ; toàn bộ190 template normal/boss trong map.json vẫn được nhận diện. current-pve-characterization.log chứa cả PASS/FIXED và OPEN; exit0 chỉ nghĩa characterization khớp, không phải PvE đã an toàn. pve-open.log giữ kết quả trước guard cho mẫu lạ. Các thay đổi rate/EXP/drop từ phiên khác trong workspace không thuộc bản sửa guard này.

Rương Thần Bí (api/ruongtb.js):
- E17/P1: ghi receipt trước lưu nhân vật, lỗi lưu làm mất quyền mở mà không nhận thưởng. RED tái hiện1 receipt còn lại.
- E18/P1: túi đầy vẫn mở và có nguy cơ món không có vị trí/cắt dữ liệu. RED trả200 thay vì409.
- E19/P2: hai yêu cầu tranh cùng rương ném UNIQUE không được xử lý. RED log có lỗi SQLite.
- Đã sửa: hero CAS + receipt INSERT OR IGNORE + guard chung một batch; receipt có unique(user,slot,ngay,ma); nhanMon kiểm capacity, giữ ID/metadata; không slice túi. Migration0009 và baseline khai ruong_tb, runtime chestSchema tạo bảng/index có kiểm soát. Duplicate legacy không tự xóa, failclosed để đối soát.
- E20/P1 qua đọc mã: trước đây không kiểm map/vị trí/trạng thái chết khi mở rương. Đã yêu cầu vị trí lưu trong srv.vt hoặc viTri cùng map và trong70 đơn vị isometric (dy×2), theo nhánh khoảng cách tại world.js:834/map.js:18; từ chối trọng thương. Web client còn nhánh !p.goal tương tác xa khi kẹt vật cản, server chủ động không chấp nhận nhánh đó. Đây là guard theo tọa độ web, không khẳng định70web=75native server1. Tính thẩm quyền của chuyển map/vị trí vẫn là việc còn mở.

chest-before.log có3 RED đầu. chest-atomic.mjs hiện9/9 strict SQLite: save abort, receipt abort sau credit, retry quyền mở, full bag, concurrent, tạo schema runtime, apply migration thực, giữ lịch sử duplicate, map/range/death và boundary70. Review độc lập chạy lại cả9 ca và phát hiện first-click có thể bị từ chối vì nhịp vị trí gửi mỗi1000ms.

Đã sửa moRuongTb trong main.js để chờ nhịp cũ hoàn tất, gửi nhịp vị trí đến rương và đợi lưu xong rồi mới mở; khóa bấm đôi, nhường lại lịch heartbeat sau khi xong, bỏ thao tác nếu đổi nhân vật/map. Không gửi tọa độ trực tiếp vào request nhận thưởng và không tự lặp request cấp thưởng. chest-client.mjs chạy hàm controller thật trích vào VM, kiểm thứ tự nhịp cũ→arrival→chest, bấm đôi và đổi world; đạt. Đây không phải E2E khung game. Review độc lập đã kiểm lại controller và receivePulse, không còn phát hiện mới trong phạm vi này. Nhịp thường và nhịp đến rương dùng chung receivePulse để không bỏ chat/ghim/đội/giao dịch; test VM xác nhận arrival chat được hiển thị. Không gọi production hoặc deploy.

Việc tiếp theo cho PvE: dựng danh sách actor+generation từ dữ liệu server, kiểm action/skill/tầm/cooldown và HP server, phát death receipt duy nhất rồi lưu reward+receipt nguyên tử. Cần nối cả world/main client; không chỉ chỉnh số liệu từ client. Đồng thời các queue thưởng DO đang lấy-ra-trước-khi-lưu phải chuyển sang cơ chế nhận có xác nhận/idempotent. E09 không được đóng trước khi có phép thử giả actor, replay death, reset/respawn, disconnect và kill hợp lệ xuyên luồng.

## Đối chiếu server1 (bằng chứng ban đầu)

## Tiếp tục: chuyển thưởng phòng sang nhân vật

E22/P1 đã tái hiện trong room-reward-before.log: phòng lấy thưởng khỏi qcCho nhưng lưu nhân vật lỗi, lượt tiếp không nhận lại; tạo lại phòng sau lỗi vẫn mất; phát lại kết quả cũ cộng EXP lần hai. Fault injection đặt trigger sau khi DO fetch trả, tránh nhầm với lỗi lưu vị trí trước khi lấy thưởng. Cả3 ca RED trên handler thật/strict SQLite.

Đã thêm room-rewards.js và migration0010_room_rewards.sql/baseline: mỗi khoản thưởng có UUID riêng, người nhận, slot, character_id, zone, EXP, nội dung tin. Phòng flush biên nhận vào D1 trước tick xóa queue; WS qcd/nst/mcv cũng flush sau xử lý damage. Worker bỏ các số qcKq/snThuong/mcvKq nhất thời khỏi quyền cộng EXP, chỉ nhận row D1 claimed0 đúng user/slot/incarnation. Cộng EXP và đánh dấu claimed1 chung batch, CAS kiểm cả phiên bản và id dòng nhân vật. Row claimed được giữ làm biên nhận chống replay, chưa có chính sách xóa/compaction.

Review tìm3 lỗi và đã sửa: E23/P1 cùng tài khoản đổi sang slot khác đánh kết liễu có thể lấy toàn reward; nay một actor giữ người đóng góp đầu tiên của tài khoản với slot/CID và không nhận đòn từ slot khác trên actor đó. E24/P2 biên nhận cũ chuyển sang nhân vật mới cùng slot; nay WS/HTTP gắn CID, publisher kiểm, claim lọc CID, DELETE bình thường chặn thưởng đang chờ. E25/P2 thiếu dem/toiDa khiến Săn Nhím hiện undefined; metadata được giữ riêng từng event và trả đủ.

Khoản thưởng chưa công bố mà nhân vật đã xóa không được chuyển sang nhân vật mới. room_reward_quarantine lưu id/payload/lý do cho đối soát, nhịp vẫn tiếp tục thay vì lỗi lặp. Aggregate legacy thiếu danh tính cũng được lưu quarantine; trường hợp aggregate legacy75 cộng với một grant mới chỉ cấp grant mới, giữ75 đầy đủ cho đối soát, không tự gán quyền nhận. Reviewer đã kiểm lại14/14 ca và không còn phát hiện trong phạm vi này.

Kiểm chứng:
- room-reward-atomic.mjs14/14 strict SQLite: lỗi credit, lỗi publish, lỗi marker sau credit, retry, phòng mới SAU publication, replay source, khác slot, tranh nhận, response nhất thời giả, thay incarnation, DELETE guard, đổi slot khi combat, metadata nhím, stale quarantine và legacy mixed queue.
- room-reward-runtime.mjs2 ca workerd/D1 cục bộ: hai claim đồng thời chỉ nhận đủ1250000 EXP một lần; marker abort hoàn tác EXP và retry nhận77 đúng một lần. Dùng DDL tối thiểu liên quan, helper production thật; không phải production Cloudflare.
- Các bộ source quaicung6/6, quaicanh6/6, sannhim7/7 đạt. Test regex cộng knThem cũ được thay bằng kiểm nhận thực tế1250000 EXP; fixture QC có user/character thật để kiểm chủ sở hữu. Test chuanhoa giờ dùng row biên nhận thay vì cho mock qcKq quyền cộng EXP; snapshot workspace hiện tại53/53 có cập nhật khác từ phiên song song.
- trade-assets13/13, ground9/9, trade-ui, session-security6 ca, ws-security6 ca đạt. ws-runtime chạy local workerd/DO/WebSocket thực đạt sau khi đặt AUDIT_TOOL_MODULES vào tooling cache; lần chạy đầu thiếu biến môi trường chỉ là lỗi khởi chạy, không phải kết quả sản phẩm.

Giới hạn còn mở: state actor/queue QC và Nhím vẫn có phần ở RAM. Test phòng mới chỉ chứng minh từ lúc biên nhận đã được công bố vào D1; crash đúng giữa lúc tạo reward trong RAM và publication vẫn cần xử lý cùng vòng đời actor/persistence. Không nâng kết luận thành không mất thưởng với mọi restart. Cần kiểm role-bound receipt với restore/crash thực, tạo tombstone/compaction để chi phí D1 không tăng vô hạn, admin reconciliation cho quarantine/legacyCID. Đường qua phòng giờ kiểm mcv chỉ ở map53 nhưng E09 combat authority vẫn chưa đóng. Không đổi bảng thưởng theo phỏng đoán, không sửa server1, không deploy.

## Tiếp tục ngày 14/11: Phú Quý và Viêm Đế

E26/P1 đã tái hiện: Phú Quý trừ vàng trước, ghi thống kê sau; trigger lỗi INSERT phu_quy làm API lỗi nhưng vàng giảm100. E27/P1: Viêm Đế ghi thưởng và xóa lượt trước INSERT viem_de; trigger lỗi lịch sử vẫn để nhân vật nhận30000 vàng, mất lượt đang chơi nhưng thiếu lịch sử. activity-before.log có5 ca RED/2 ca PASS; hai lỗi còn lại là mất quyền nhận khi hỏi phòng lỗi/mất phòng, và vao ghi đè lượt đang có. Các test dùng strict SQLite với schema khai rõ, không tự chữa SQL.

Đã ghép ghi nhân vật + thống kê/lịch sử vào cùng D1 batch. Ghi nhân vật kiểm cả characters.id và ver; bản đồ characterIntent riêng mỗi request được giữ qua CAS retry, chặn thao tác cũ chuyển sang nhân vật mới hoặc lượt Viêm Đế mới. Hỏi kết quả phòng thất bại/sai dạng trả503; không có kết quả trả409; cả hai giữ nguyên lượt và tiền. vao khi đang có lượt trả409. Schema runtime/baseline/migration0011 khai hai bảng trước đây thiếu trong nguồn; không xóa lịch sử cũ để vượt kiểm uniqueness.

E28/P1: reviewer tái hiện nhận lại thưởng Viêm Đế bằng ra(A), vao(B), ra(B) trước khi B nối WS. Cùng tên và khóa phòng cũ đủ nhận kết quả A lần nữa: vàng1000 thành61000, lịch sử2. Đã ràng buộc admission và kết quả với uid/slot/CID/run; lượt mới UUID, lượt JSON cũ dùng bd để giữ tương thích. Kết quả không dựa riêng vào tên có thể dùng lại.

Đã sửa các lỗi phục hồi tìm thấy trong review: đồng đội mở phòng mới vẫn giữ kết quả phòng cũ cho người chưa nhận; reconnect không đổi binding của lượt cũ sang phòng mới; reconnect người cuối giữ tiến độ và chạy lại timer; dọn phòng cũ không được xóa phòng mới cùng khóa. Một chỉnh sửa fixture viemde.mjs chỉ bỏ throttle800ms trước admission lượt mới để mô phỏng retry WS thật, không bỏ kiểm quyền nhận.

Kiểm chứng: activity-atomic.mjs16/16 (strictSQLite), activity-runtime.mjs2/2 workerd/D1 cục bộ (handler thật, DDL tối thiểu, kết quả phòng fixture), viemde.mjs13/13 (bộ cũ dùng d1shim có tự tạo bảng). Runtime kiểm lỗi thống kê hoàn tác vàng, tranh lượt Phú Quý bảo toàn tiền/counter, lỗi lịch sử Viêm Đế giữ lượt và tranh thoát chỉ nhận một lần. Không phải phép thử production.

Còn mở:

- Giới hạn tại thời điểm sửa giao dịch: kết quả/admission Viêm Đế còn RAM và tối đa48h. Vòng phục hồi bền bên dưới đã thay phần này. Lượt legacy đã mất phòng trước khi có bản lưu vẫn cần đối soát, chưa có luồng quản trị phục hồi/bỏ lượt rõ ràng trên UI.
- Phú Quý chưa có request-id/biên nhận trả lại kết quả khi phản hồi mất; một POST mới vẫn được coi là lượt trả phí mới. Menu hiện gửi n=100 (giá) thay vì mở nhập10–99, bị API từ chối; cần sửa theo đúng hoạt động server1 thay vì làm hoàn thiện cơ chế tự đặt.
- Đối chiếu server1: script/event/expansion/201006/fuguijinhe/fuguijinhe.lua:375–418 kiểm hoạt động, tiêu item(6,1,2402), ghi lượt/số, cộng600000 EXP; UseJinhe kiểm cấp50 và20 lượt. Bản web lại trả100 vàng/quay ngẫu nhiên tức thì90 số, thưởng1000; kỳ vọng riêng cơ chế web là −100+1000/90 ≈ −88,89 vàng/lượt. Đây là chênh lệch đã xác nhận, không phải cân bằng chuẩn server1.
- server1/script/missions/yandibaozang/npc_death.lua:181–198 cấp danh sách YDBZ_tbaward_item[4] và YDBZ_checkdoubleexp(20e6) khi hạ boss cuối. Bản web cấp3% EXP cần lên cấp và30000 vàng theo tỷ lệ khi thoát. Chưa chuyển rate khi chưa trace đủ các nhánh, vé, lịch, nhân đôi và điều kiện nhận. Không sửa canonical server1.
- Nhóm PvE E09 và khoảng dừng trước publication của thưởng phòng vẫn cần xử lý riêng. Các kiểm tra xanh không chứng minh toàn bộ luồng có thẩm quyền server hoặc an toàn khởi động lại.

## Phục hồi bền Viêm Đế và chặn nhận lặp thưởng từng phần

E29/P1 đã tái hiện trên nguồn cũ: tạo Phong mới mất admission và máu quái; lượt hoàn thành trả409 thay vì nhận thưởng. vd-durable-before.log lưu4 kiểm tra RED. Đã thêm phong/vd-storage.js và gateway vdEvent cho admission, hit, vị trí, QA, timer và HTTP lấy kết quả.

Mỗi event được xử lý tuần tự; trạng thái actor, khóa phòng hiện tại và admission uid/slot/CID/run được lưu trong cùng giao dịch Durable Object Storage trước khi phát WS. Lưu lỗi thì bỏ toàn bộ output chờ và phục hồi trạng thái/timer, không hồi sinh socket đã ngắt trong khi chờ. Phòng mới đọc lại từng member/current/room theo khóa; không quét toàn bộ lịch sử. Kết quả D1 vẫn được cấp bằng batch có CID/ver như vòng trước. Thiết kế dùng API transaction trên txn theo [tài liệu Cloudflare](https://developers.cloudflare.com/durable-objects/api/legacy-kv-storage-api/); khả năng hoạt động trong runtime SQLite được kiểm tra riêng dưới đây.

Hạn chế chi phí: ghi riêng room/current/member và chỉ ghi row thay đổi. Hit/vị trí/timer chỉ snapshot phòng bị tác động; không clone lịch sử các phòng khác. Cache không còn người dùng được bỏ khỏi RAM nhưng giữ quyền nhận trong storage. Nhịp chờ và poll kết quả không sinh thêm row ghi. Không còn tự bỏ quyền nhận sau48h.

E30/P1 đã tái hiện thêm: sau6ải, ra nhận15000 vàng; vao lượt mới rồi admission lại vào phòng chưa xong có thể nhận15000 từ cùng tiến độ lần nữa. vd-partial-replay-before.log ghi ca RED. Nay một member đổi CID/run rời thế hệ phòng đã được trả thưởng; lượt mới nhận phòng mới có tiến độ0. Đồng đội cũ giữ phòng/tiến độ/timer và quyền nhận của họ. Trường hợp đồng đội còn đánh được kiểm đến6→7ải, không bị dừng theo người vừa sang lượt mới.

Kiểm chứng hiện tại:

- vd-durable.mjs15/15, strict SQLite và storage adapter giao dịch clone: restart trước hit, partialHP, thưởng hoàn thành, teammate mới vào đầu tiên sau restart, lỗi put/marker giữa batch, không phát ACK trước commit, ngắt kết nối khi commit lỗi, bỏ cache mà giữ pending, scoped-event không đọc phòng khác, idle không ghi, quá48h, teammate nhận phòng cũ sau reset, partial replay và timer đồng đội.
- vd-storage-runtime.mjs4 ca trên DO Storage và D1 thật trong workerd cục bộ: tạo instance Phong mới trên cùng storage; lỗi sau txn.put hoàn tác cả storage/RAM/output; hai hit đồng thời không mất cập nhật; quyền nhận sau reset chỉ cấp một lần. Facade điều khiển chỉ tồn tại trong bundle kiểm thử, không thêm endpoint vào production. Trạng thái hoàn thành ở ca này được dựng bằng fixture của timer; không chứng minh toàn bộ trận combat12ải.
- vd-ws-runtime.mjs3 ca qua Worker production đầy đủ, cookie và WebSocket thật: vào/đánh nhận ACK; dispose runtime và tạo workerd mới dùng cùng vùng lưu trên đĩa, rồi cookie/D1/HP phòng vẫn khôi phục; thoát HTTP ghi đúng1lịch sử và socket combat cũ bị đóng1008. Đây là restart cục bộ có kiểm soát sau ACK, không phải bằng chứng thử mất điện hay hỏng storage Cloudflare.
- viemde.mjs13/13 và activity-atomic.mjs16/16 đã đạt sau thay đổi gateway. phong.mjs chạy đúng hai tham số, ghi mô phỏng355dòng; không gọi355dòng là355 assertion. gioihan.mjs8/8 đạt.

Còn mở: chưa có GC an toàn cho snapshot lịch sử trong DO Storage; không xóa dữ liệu cần đối soát để giảm dung lượng. Lượt legacy chưa từng được checkpoint không tự phục hồi được. Thời gian bắt đầu/hết hạn được xử lý ở mục tiếp theo; sát thương lên người chơi còn phụ thuộc client, parity thưởng/vé theo server1 chưa hoàn tất. Khoảng crash trước publication ở QC/Nhím, E09 và các yêu cầu online/balance toàn diện khác vẫn chưa đóng. Không deploy, không sửa canonical server1.

## E31: thời gian hoạt động Viêm Đế do máy chủ quyết định

Đã tái hiện8 ca RED trong vd-deadline-before.log: sinh đợt đầu trước mốc chuẩn bị đã quảng bá; đánh trước chuẩn bị/giữa hai đợt; gây sát thương tại hạn kết thúc; tick sau hạn biến HP rỗng thành thắng; đòn kết liễu hợp lệ phải chờ timer mới ghi thắng; hỏi kết quả phòng offline không đóng lượt hết giờ; và admission WS trễ làm lùi bd.

Chuẩn tham chiếu: server1/script/missions/yandibaozang/head.lua:45 đặt YDBZ_LIMIT_FINISH=30*60; timer_match.lua:74–86 đóng nhiệm vụ theo timer máy chủ. Đây là bằng chứng giới hạn30phút, không chứng minh toàn bộ cơ chế web trùng native. Mốc chuẩn bị15s và đợi đợt4s của web được giữ; native có lịch/pha khác cần đối chiếu riêng.

Đã sửa: phòng mới dùng bd của lượt đã lưu; sinh đợt đầu không sớm hơn bd. Server từ chối hit trước max(bd,sinh) và từ bd+han*1000 trở đi. Hit, vị trí, boss, tick và đọc kết quả đều đi qua kiểm hết giờ. Khi hết giờ, kết thúc một lần và giữ số ải đã hoàn thành. HaDotVD chỉ công nhận khi mỗi actor thật trong q có bản ghi HP<=0, không coi thiếu HP là chết. Đòn cuối hợp lệ hoàn tất đợt/thắng ngay trong cùng event trước ACK và checkpoint, tránh mất thắng do timer tới chậm qua hạn.

Kiểm chứng sau sửa: vd-deadline.mjs8/8; vd-durable.mjs15/15; viemde.mjs13/13; gioihan.mjs8/8; vd-storage-runtime.mjs4/4; vd-ws-runtime.mjs3/3. Fixtures dùng clock kiểm soát để tiến tới mốc sinh thật, không tắt kiểm đồng hồ. Fixture chết quái dùng HP0 rõ ràng cho từng actor thay vì xóa cả map. Bộ WebSocket production cục bộ gửi đòn sớm, xác nhận HP không đổi, chờ đủ15s chuẩn bị rồi đánh thấy HP giảm; sau workerd restart vẫn đánh giảm HP được. Kết quả kiểm thực tế được lưu current-vd-*.log. Không thử hay deploy production.

## E32/P2: replay và ACK của gói đánh trong Viêm Đế — đã sửa

vd-packet-probe.mjs đã tái hiện trên pha chơi hợp lệ: cùng actor gửi lại nguyên packet sequence100, mỗi lần đều gây1000 damage. Actor B nhận ack100 của A dù packet được nhận của B mang sequence1. Hiện ack là trường chung của phòng và chưa có danh tính gói đủ bền qua reconnect/new-run. Đây là lỗi delivery/đồng bộ và có thể tăng sát thương trong ngân sách hiện có; chưa dùng bằng chứng này để kết luận nhân bản vật phẩm hoặc tiền trực tiếp.

current-vd-packet-open.log là bằng chứng trước sửa, ghi rõ OPEN; exit0 của bản probe lúc đó chỉ xác nhận tái hiện lỗi. vd-packet-before.log ghi9 ca RED bổ sung trước sửa. Probe hiện đã đổi thành2 assertion hồi quy FIXED, kết quả mới ở current-vd-packet-probe.log.

Đã đổi đồng bộ giao thức web VD sang v2. Mỗi thế hệ phòng có UUID riêng; server cấp luồng gửi cho đúng uid/slot/CID. Mỗi nhân vật giữ tối đa8 luồng được cấp gần nhất; nonce cũ bị loại không bao giờ được đăng ký trở lại nguyên giá trị — server cấp nonce mới và client bỏ dự đoán chưa rõ kết quả. Dedupe chỉ trong đúng luồng/thế hệ, không dùng sequence chung của cả đội. Cursor được checkpoint cùng HP trong transaction DO; lỗi lưu hoàn tác cả hai và không phát ACK. Mỗi socket nhận nonce và ACK của chính nó. Hai người cùng sequence1 vẫn gây đòn độc lập; gói lặp hoặc nhầm epoch/nonce không gây thêm sát thương, không ghi lại snapshot.

Client vadoi.js giữ nguyên envelope của gói chưa ACK khi nối lại, gửi lại theo thứ tự trước đòn mới, giới hạn hàng chờ64 và nhịp gửi80ms; chờ admission trên socket mới. Reload trang được nonce mới, sequence riêng. Đổi thế hệ bỏ actor/dự đoán cũ dù ID quái được dùng lại. Net bỏ onopen/onmessage từ socket đã bị thay. Vượt Ải dùng chung controller vẫn giữ giao thức cũ, có assertion riêng; không tự áp v2 lên các hoạt động khác.

Gói vị trí VD cũng cần epoch/nonce đúng, chỉ chủ phòng được báo, chỉ nhận ID actor hiện có và tọa độ/target index đúng kiểu. Điều này chặn gói vị trí của phiên cũ và ID giả làm phình snapshot; chưa chuyển AI/vị trí quái thành mô phỏng hoàn toàn ở server.

Kiểm chứng:

- vd-packet-atomic.mjs10/10: replay không ghi/không damage thêm, ACK riêng, envelope/sequence giả, restore cursor, reload, rollback/retry, nonce bị loại, vị trí và reconnect chồng lấn.
- vd-packet-client.mjs7/7 chạy controller production: v2/ACK, thứ tự resend, nonce mới, thế hệ actor, chờ transport admission, bỏ callback WS cũ, giữ hợp đồng Vượt Ải cũ.
- vd-storage-runtime.mjs4/4 DO/D1 workerd cục bộ: retry nguyên gói sau lỗi txn.put chỉ áp dụng một lần; competing events/restore/settlement vẫn đúng. Fixture đã bổ sung chuyển tiếp storage.list vì source QC hiện tại cần capability này; không thêm cơ chế tự chữa schema.
- vd-ws-runtime.mjs4/4 qua Worker production, cookie và WS thật, có replay nguyên gói sau khi dừng workerd/tạo runtime mới trên cùng dữ liệu đĩa: HP giữ nguyên, ACK đã lưu đúng luồng; đòn mới vẫn giảm HP; thoát thu hồi socket cũ.
- vd-browser.py đã chạy thành công hai context Chromium riêng với Net/taoDoi production và Worker/WS/DO thật. Kiểm ACK độc lập, replay rồi chờ ACK của gói rỗng kế tiếp làm barrier, HP giữ nguyên, peer nhận đúng HP; reconnect cùng nonce và reload nonce mới đều kiểm HP giảm đúng. Không chỉ chờ ACK rồi suy ra damage. Cảnh/world và map được giản lược; không chứng minh đồ họa hoặc toàn bộ combat. Lệnh chạy từ backend/test: python C:/Users/Admin/.agents/skills/webapp-testing/scripts/with_server.py --server "node --import ./register.mjs vd-browser-server.mjs" --port 8794 -- python vd-browser.py. Fixture chỉ nghe loopback; endpoint tắt chỉ thuộc test ASSETS, không thêm vào Worker production. Đã xác nhận không còn tiến trình fixture giữ cổng sau chạy.

Review độc lập đã kiểm JS/TS và Python; các phát hiện về barrier, xác minh HP và dọn tiến trình fixture đã được sửa. Code client/server phải đi cùng đợt phát hành, tab client cũ cần tải lại; chưa deploy hay kết luận nâng cấp nóng tương thích v1.

## E33/P1: reconnect chồng lấn xóa nhầm thành viên — đã sửa

Reviewer tái hiện socket cũ đóng muộn làm tv.size=0, xóa chủ và dừng timer dù socket mới cùng nhân vật còn trong phòng. roiPhongVD nay chỉ bỏ tên/thay chủ khi không còn socket sống tương ứng trong phòng. Test packet10/10 có ca đóng socket cũ sau khi socket mới đã admission, xác nhận thành viên/chủ/timer còn và đòn socket mới gây damage.

Còn mở toàn cục: dedupe delivery không thay thế kiểm hồi chiêu/nội lực/tốc độ và quyền tính crit/sát thương. Ngân sách sát thương hiện có còn một phần theo socket; chưa chứng minh chống bot mở nhiều stream/socket để đánh. E09, AI/sát thương lên người chơi, GC snapshot, parity thưởng/vé theo server1 và full game E2E vẫn cần tiếp tục. Không thay công thức server1 bằng phỏng đoán và không deploy production.

## E34/P1: tách/gộp chồng làm nhân số lượng hoặc mất hạn chế — đã sửa local

Tái hiện: sắp xếp 5 món có n dạng chuỗi với 4 món thành54 do nối chuỗi; chỉ gộp theo k khiến chồng thường trộn với chồng có dt/hạn dùng; tách chồng chỉ giữ u/n/k nên mất dt/expires/charges. Các quyền và thuộc tính bị mất có thể biến món hạn chế thành món thường.

Đã sửa: item-data.js tách thuộc tính định danh khỏi u/n/x/y; xepLai chỉ gộp khi toàn bộ thuộc tính còn lại giống nhau, chuẩn hóa số lượng nguyên an toàn trước tính toán. Số lượng sai từ dữ liệu cũ làm trả409, không xóa món; chồng cũ quá99 vẫn được giữ đủ số lượng để đối soát. Tách sao chép đầy đủ metadata và cấp UID mới. Transfer giữ quy tắc bỏ envelope ground g/z/t/sl đã có, không tự biến mọi thuộc tính gameplay thành envelope.

## E35/P1: đổi điểm NPC có thể trừ điểm nhưng không có đồ — đã sửa local

Tái hiện ở npcHang: trừ tong_kim.diem bằng một write riêng, sau đó mới lưu hero.bag. Lỗi ghi nhân vật làm mất500điểm; hai lượt đổi đồng thời có thể mất1000điểm nhưng chỉ nhận1món. Trước sửa test trigger thất bại và concurrency đều RED.

Đã sửa: điểm và vật phẩm cùng một D1 batch, ghi hero có điều kiện CID/ver; UPDATE điểm có điều kiện số dư và guard changes(). Bất kỳ bước nào lỗi/không đủ số dư đều hoàn tác cả lô; retry đọc lại dữ liệu. Intent CID qua retry chặn áp dụng lên nhân vật mới ở cùng slot. Không nuốt lỗi đọc điểm thành số0. Mua/bán/ghép/đổi PD của cùng handler cũng dùng CAS/CID này.

## E36/P1: mua vào nhầm UID và vượt sức chứa — đã sửa local, mapping TK còn mở

Tái hiện muaTk srv:36 ×2 cộng n vào áo có UID cục bộ36 thay vì trao vật phẩm; điểm vẫn trừ. mua thường nhận số lượng1.5; muaKtc/Pd dùng helper gộp theo k làm mất phân biệt metadata; mua khi túi60ô và chồng99 vẫn được cộng100.

Đã chuyển các nhánh mua thường/TK/KTC/PD/về thành và NPC sang nhanMon: thử đủ lưới thật trên bản sao, chồng mới tối đa99, không gộp metadata khác, không vừa thì không trừ tài sản. Số lượng mua thường/TK 1–99, NPC1–999 đều phải là số nguyên an toàn. Công thức cần200/300nguyên liệu nay trừ qua nhiều chồng; nhận100 thành99+1; thiếu chỗ sau trừ nguyên liệu trong bộ nhớ thì từ chối, DB giữ đủ nguyên liệu.

Chưa tự đổi bảng giá/mapping TK: đường muaTk vẫn giữ hợp đồng srv:<id> và hero.diemTk hiện hữu; npcHang dùng tong_kim.diem. Hai nguồn điểm và mapping hiển thị/chuẩn server1 còn cần thống nhất có bằng chứng. Không tự chuyển srv sang ms theo số trần vì có thể trao sai loại đồ. Các writer legacy vẫn dùng themMon ngoài phạm vi trên cần audit tiếp.

## E37/P1 và parity: Tử Mẫu Lệnh nhận diện sai món, mở túi sai thời hạn — đã sửa local

Trước sửa, áo có UID1427 vẫn bị coi là Tử Mẫu Lệnh và tiêu mất; lệnh thật cộng7ngày mỗi lần. Đối chiếu server1/script/item/ib/zimudai.lua: main dòng2 kiểm GetPartnerBagLevel()==10 để từ chối nếu đã mở; recharge dòng12–16 chỉ SetPartnerBagLevel(10) sau RemoveItemByIndex thành công. Script thông báo vĩnh viễn, không có phép cộng hạn7ngày.

Đã chỉ nhận đúng k=ms:1427; cấp quyền vĩnh viễn srv.tmVinhVien=1 và trừ1 trong cùng batch nhân vật. Lần dùng tiếp trả409 và giữ lệnh; hai request đồng thời chỉ tiêu1. srv vốn thuộc dữ liệu máy chủ giữ, PUT không thể tự tạo hoặc xóa quyền; đã kiểm qua HTTP auth thật cục bộ. Kho và windows.js cùng đọc quyền vĩnh viễn. Vẫn giữ tmHet cũ còn hạn, không tự nâng toàn bộ dữ liệu legacy thành vĩnh viễn vì lịch sử có lỗi nhận diện UID. Chưa chứng minh mức10 native tương ứng kích thước lưới web hiện tại.

## E38/P1: dùng vật phẩm chưa hỗ trợ vẫn tiêu mất món — đã chặn local

Nhánh dung mặc định trước đây trừ mọi vật phẩm, không có hiệu ứng tương ứng; fixture ms:2527 bị mất dù không được công dụng. Nay loại chưa có handler máy chủ trả409 và giữ món. Đây là chặn mất đồ; chưa phải hoàn tất công dụng toàn bộ vật phẩm server1, không dùng ca PASS này để kết luận gameplay hoàn chỉnh.

## E39/P1: mật mã rương thiếu hàng vẫn mở, ghi tách rời và đếm sai mất lượt — đã sửa local

warehouse-password-before.log tái hiện5/5 ca RED: thiếu ruong_mk vẫn mở khóa, ghi hero lỗi để lại mật mã mới, đổi mật mã đã áp dụng dù lưu hero thất bại, năm lượt sai song song mất bộ đếm và xóa hash thành công dù hero còn khóa. Kho chỉ bảo toàn JSON nhân vật bằng CAS chưa đủ cho bảng mật mã riêng.

Đã sửa: thiếu/mất hash giữ khóa; tạo/đổi/xóa hash, mở khóa và cập nhật số lần sai đều đưa vào batch cùng CAS/CID nhân vật. Nhập sai vẫn commit bộ đếm có điều kiện rồi trả409; rollback khi lỗi DB. Guard snapshot muoi/bam/sai/cho_den chống writer ngoài handler đổi mật mã sau bước xác minh. Đặt mới không REPLACE hash đang tồn tại. Định dạng mật mã sai cũng tính vào giới hạn5lần/15phút hiện có, không tự đổi luật thời gian.

Review độc lập phát hiện thêm race xác nhận xóa lúc đọc không có hash nhưng một writer khôi phục hash trước commit. Nhánh vắng hàng nay có guard NOT EXISTS trong cùng batch; có hàng mới thì rollback/retry, đọc lại/xóa đúng hàng trước khi công bố coMk=0/khoa=0. Regression cuối kiểm đầy đủ cờ và hash, đã đạt.

## Kiểm chứng vòng túi/kho/đổi điểm

- inventory-conservation-before.log: 12ca RED/1ca PASS trước sửa. inventory-conservation.mjs hiện26/26 strict-schema: metadata, số lượng, capacity, craft nhiều chồng, rollback, concurrent, snapshot guard, CID thay thế và quyền túi vĩnh viễn. Không dùng shim tự chữa schema ở bộ này.
- warehouse-password.mjs hiện11/11 strict-schema: lỗi ghi cả hai chiều, khóa khi mất hash, nhiều request sai, tranh đặt mới, credential đổi sau xác minh, missing-row race.
- inventory-runtime.mjs hiện9/9: Worker production qua HTTP/cookie, D1/workerd thật cục bộ; trigger ép lỗi lúc lưu hero và trừ điểm đều rollback, concurrent đổi điểm/khai mở chỉ trao đúng, PUT không forge/erase quyền, split/sort metadata, mật mã và đếm sai đồng thời. Log current-inventory-runtime.log có dòng lỗi do test cố ý tạo, kèm assertion kiểm dữ liệu sau rollback.
- Regressions cuối: kho17/17, g0g35/5, npchang13/13, phucduyen9/9, chuanhoa58/58, durable-ground9/9, trade-assets13/13, npcvang23/23, npctayluyen19/19, thuongcap6/6, nho13/13, vong57/7. Logs current-inventory-<tên>.log. Chưa cộng các lần chạy trùng thành ca kiểm chứng mới. Bộ legacy dùng d1shim vẫn chỉ là regression, không thay bằng chứng D1 runtime.

Review JS độc lập đã kiểm code và chạy strict/runtime; phát hiện missing-row race đã sửa và review lại không còn lỗi actionable trong phạm vi này. Bundle toàn Worker production đã build thành công qua runtime test. Giao diện túi tử mẫu đã cập nhật điều kiện/quyền/thông báo; chưa chạy full game browser/render cho thay đổi này. Không gọi hay thay đổi dữ liệu production.

## E40/P1: gói uống thuốc tiêu món không đúng loại; Sắp xếp hoàn thuốc chưa trừ — đã sửa local

drink-conservation-before.log có3PASS/5RED trước sửa. Nhip trừ n trước khi tra thuoc-heal nên armor/ms:2527 vẫn bị tiêu; n=1.5 làm lượng thuốc lẻ, số âm/lớn bị đổi thành lượng khác; UID4294967297 bị ép32bit thành1 và trừ nhầm chồng UID1. Client xepTui gửi uong trước khi gộp UID, nhưng doVat bỏ qua trường này nên thuốc đã uống ở client xuất hiện lại trong bản túi trả về.

drink.js nay dùng chung cho pulse và doVat. Chỉ nhận UID/số lượng nguyên an toàn, requested1–99; không đổi số âm/lẻ/quá mức thành một lượt uống khác. Chỉ tiêu món có hiệu ứng HP/MP máy chủ biết và có trạng thái sinh lực hợp lệ/đang sống; giữ các món khác. Trừ thuốc trước gộp chồng trong cùng lần lưu Sắp xếp; trả nhipBo.uong/hp tương ứng. Nếu thao tác bị từ chối hoặc lưu thất bại, giữ nguyên thuốc/sinh lực; nhánh sai mật mã chỉ commit counter với snapshot trước tiêu thuốc.

Giữ nguyên công thức HP/MP web hiện tại để không tự sửa balance theo phỏng đoán. Chưa port hiệu ứng hồi theo thời gian/cooldown của engine server1. Thuốc chỉ hồi thể lực potion:16 được giữ lại vì chưa có trạng thái thể lực có thẩm quyền ở backend; đây là chặn mất món, chưa phải triển khai xong công dụng.

## E41/P1: một request retry sau claim thưởng có thể tiêu thuốc hai lần — đã sửa local

Reviewer tái hiện riêng với5chai, một pending room receipt và một request uong[[1,2]]. Batch trừ thuốc commit trước; claimRoomRewards bị CAS conflict, chayCoThu chạy lại toàn handler. API báo uống2 nhưng túi còn1, thực tế tiêu4. Khác E43: lỗi xảy ra ngay trong một HTTP request, không cần trình duyệt gửi lại. drink-phase-before.log giữ8PASS/3RED cho phase conflict, room failure và marker failure trước sửa.

Đã gộp mutation nhân vật, DELETE ground_items có guard và room_rewards.claimed vào cùng batch CAS/CID trong claimRoomRewards. Tính toán trước được giữ trong bộ nhớ, chưa công bố thành công trước commit. Phòng không liên lạc được, HTTP non-200, lỗi parse hoặc lỗi marker đều chưa tiêu thuốc/đồ. Khi CAS conflict, toàn lô rollback rồi tính lại từ DB, không có một debit đã commit để chạy lại.

chayCoThu có requestMemo dùng chung giữa các lần thử của cùng request. Nhip lưu phản hồi phòng đã thành công theo slot/CID, clone trước khi xử lý mỗi attempt; tránh forward mcv/combat/presence lần thứ hai chỉ vì batch tài sản xung đột. Cache không tồn tại qua request mới và không phải chứng từ bền. API claimRoomRewards không có mutation vẫn giữ cách dùng cũ cho các caller khác. Payload taskPc được giữ cả khi có receipt hoặc snapshot giao dịch.

## E42/P1: nhịp cũ có thể ghi đè nhân vật thay thế ở cùng ô — đã sửa local

Test thay nhân vật sau đọc dữ liệu nhưng giữ phiên bản ban đầu tương đương: nhip trước sửa trả200 và ghi snapshot nhân vật cũ lên hàng mới. Đã chuyển sang đọc id/data/ver, pin CID qua retry bằng activityOwner; batch mutation/claim kiểm cả CID lẫn ver. Trước forward phòng còn kiểm nhân vật hiện tại vẫn đúng CID đã đọc. Regression nay trả409 và giữ nguyên tên, túi, tiền của nhân vật mới. Không dùng slot hoặc tên làm định danh vòng đời nhân vật.

## E43/P1: mất phản hồi rồi gửi lại ý định uống — đã sửa trên nhánh riêng

pulse-replay-probe.mjs trước sửa và current-pulse-replay-open.log tái hiện2đường lỗi: bỏ kết quả thành công, submit lại nguyên body uống1 bằng pulse hoặc sort, túi5→4→3. File OPEN là bằng chứng lịch sử. Probe hiện kiểm v2 và assert5→4→4, log current-final-pulse-replay-probe.log ghi FIXED. Không dùng exit0 của probe lịch sử làm chứng cứ đã sửa.

Web dùng DrinkQueue lưu intent vào sessionStorage trước dự đoán. POST/drink-stream cấp nonce mới cho mỗi lần vào game; mỗi CID giữ tối đa8nonce đang hoạt động. Tuple gồm UID/số lượng/nonce/sequence/CID. Cursor nằm trong srv.drinks cùng row và transaction túi: replay không tiêu thêm; gap bị từ chối; nonce bị thu hồi không đăng ký lại được; packet CID cũ không tiêu đồ nhân vật mới. Không thêm bảng receipt tăng vô hạn. Hàng chờ không xóa khi gửi; chỉ bỏ theo ACK đã commit. Pulse gửi tối đa30intent; do/sort nhận hết tối đa256intent trước thao tác có thể đổi UID. Hai lượt uống thật có sequence khác nhau; hai tab có nonce riêng.

Reload nhận snapshot túi/ACK rồi bỏ dự đoán đã commit, giữ intent chưa gửi ở các nonce cũ còn hoạt động và cấp nonce mới cho lượt uống mới. Rev admission và cursor không được lùi khi nhận phản hồi muộn. ACK lưu xuống sessionStorage thất bại vẫn bỏ phần dự đoán đã commit trong RAM; lượt ghi ACK thành công sau tự phục hồi trạng thái uống. Refresh giao dịch trả túi, HP/MP và ACK từ cùng snapshot canonical, kiểm lại CID. Gói web cũ không có danh tính nhận409, giữ tài sản; client/server v2 cần phát hành cùng nhau và tab cũ cần tải lại. Nhánh Net.server giữ giao thức Map cũ của gateway native.

Đã kiểm Chromium thật với production Net/DrinkQueue/Worker/auth/D1: route.fetch nhận200 để chắc chắn commit rồi route.abort làm mất phản hồi; gửi lại qua sort không tiêu thêm. Kiểm reload sau mất ACK, reload trước khi gửi, hai tab nonce khác cùngseq1, lỗi quota lúc ghi ACK rồi reload;5/5 đạt. Scene/render World đầy đủ không thuộc fixture. Runtime riêng5/5 có dừng/tạo workerd mới trên cùng đĩa và replay giữ lượng đồ; inventory-runtime12/12 có transaction trộn uống+ground+reward. Strict replay12/12, queue13+Net integration, conservation15/15; log current-final-*.log.

## Kiểm chứng vòng nhịp uống/nhận thưởng

- drink-conservation.mjs15/15 strict-schema: loại món, lượng/UID, thuốc chờ gửi qua sort, HP theo công thức hiện hữu, rollback, hai request hợp lệ đồng thời, CID thay thế, retry claim không tiêu hai lần/không forward phòng hai lần, room unavailable, marker failure, giữ thuốc thể lực chưa hỗ trợ, không uống để hồi sinh, sort/password409 không tiêu thuốc.
- inventory-runtime.mjs12/12 qua HTTP/cookie Worker production và D1/workerd cục bộ. Ba ca mới: sort tiêu pending; pulse trộn uống+nhặt ground+receipt marker lỗi thì giữ cả3 quyền tài sản, retry nhận đúng; hai pulse đồng thời uống mỗi request1chai và claim tổng1receipt. Log current-drink-inventory-runtime.log.
- room-reward-atomic14/14 và room-reward-runtime2/2 vẫn đạt; room-reward-budget đạt. Các regression liên quan đạt: activity-atomic16, durable-ground9, inventory-conservation26, warehouse-password11, kho17, gioihan8, trade-assets13, npchang13, phucduyen9, chuanhoa58. Logs current-drink-<tên>.log. Không cộng các lần chạy lặp thành kiểm chứng mới.
- Fixture chuanhoa cũ dùng srv:777 làm thuốc bất kỳ; đã thay bằng potion:1 thật, có setup/cleanup sinh lực để các ca sau còn kiểm khởi tạo nhịp đầu độc lập. Không bỏ assertion số chai đã tiêu. Unknown-item rejection có ca strict riêng.
- Review độc lập đã phát hiện phase retry double-debit, xác minh bản gộp batch và chạy strict/runtime; vòng cuối không còn finding actionable trong phạm vi sửa này. Không chạy full game browser/render ở vòng này, không deploy.

E09 được kiểm lại bằng probe hiện tại: nhịp không có hit evidence vẫn nhận EXP ở fixture map19/lvl30 (log current-economy-probe.log). Công thức hoặc dữ liệu EXP thay đổi giữa các vòng không làm mất vấn đề nguồn xác nhận kill; vẫn phải audit combat có thẩm quyền theo server1, không chỉ bắt client khai thêm hit.

## Đối chiếu server1 (bằng chứng ban đầu, tiếp)

- `server clone/server1/script/baoruongthanbi/phu/tradenhantamphu.lua:10` kiểm ô trống trước mua; `:17` chỉ cấp khi Pay trả 1. Hỗ trợ yêu cầu không trừ tiền khi không thể cấp món; không khẳng định script này chứng minh toàn engine nguyên tử.
- C++ tham khảo `SwordOnline/SwordOnline/Sources/Core/Src/KItemList.cpp:3785`, TradeCheckCanPlace kiểm đủ lưới cho danh sách giao dịch. Đây là source tham khảo, chưa chứng minh binary server1 trùng phiên bản.
- HANDOFF_AUDIT_SERVER1_MAP19.md ghi trace ReceiveDamage/DoDeath và giới hạn mẫu drop. Đây là bằng chứng bàn giao, vòng này chưa attach executable hay chạy lại trace.
- Chưa đổi rate, EXP, công thức sát thương theo phỏng đoán. E09 cần chuyển sang trạng thái combat do server xác thực, không chỉ yêu cầu client điền thêm trường hit.

## Việc tiếp tục bắt buộc

1. Hoàn tất review bản sửa, chạy bộ test rộng và Workers runtime thật local/staging cô lập.
2. Giao dịch tay: đã sửa metadata/ID/chỗ/slot/khóa/xóa nhân vật, revision, uniqueness khi mời và hợp đồng controller; còn khôi phục legacy escrow, kiểm khung game thật và dữ liệu trùng phiên cũ.
3. Gift: đã sửa chuyển item và có test tranh quota; còn test thay đổi cấu hình mã quà trong lúc nhận và lỗi runtime D1 giữa batch.
4. Ground: kiểm khoảng cách/zone theo vị trí có thẩm quyền, hết hạn trong lúc tranh nhặt, trạng thái chết, hạn mức số món, client render/chồng/phiên bản danh sách, baseline migration và nâng cấp an toàn từ DO in-memory cũ. Chưa có kế hoạch deploy vì chưa deploy được phép.
5. PvE E09; hồi sinh do client báo HP, đổi map bỏ kiểm tốc độ; đường thưởng DO lấy-ra-trước-khi-lưu có nguy cơ tương tự pickup cũ.
6. Thu hồi WS và lease: có chỉnh sửa từ phiên khác trong workspace; đọc lại trạng thái hiện tại, không suy báo cáo cũ là còn nguyên lỗi.
7. Kiểm bảng thưởng ngày/online/sự kiện, kho/xu, toàn bộ writer JSON và tính idempotent khi mạng mất phản hồi.
   Vòng E34–E39 đã chặn lỗi nêu trên; còn đối soát chồng legacy, hash/cờ khóa cũ lệch nhau, công dụng vật phẩm, hai nguồn điểm TK/mapping và các writer themMon chưa chuyển. Không suy ra toàn bộ kho/kinh tế đã hoàn tất từ bộ test này.
   E40–E43 đã sửa atomic pulse/sort, CID và replay v2; tiếp tục các đường cấp thưởng/crafting còn dùng themMon và nguồn kill E09. E09 vẫn là chặn phát hành về nguồn cấp EXP/drop.
8. Sau chặn lỗi tài sản: balance/kinh tế 7–30–90 ngày, CCU, soak, backup/restore, hai trình duyệt và toàn vòng chơi. NOT TESTED ở vòng này.

## Chạy lại

Từ workspace: `node --import "./WEB VERSION/backend/test/register.mjs" "./WEB VERSION/docs/AUDIT-ECONOMY-20261113/probe.mjs"`.

Từ backend/test: `node --import ./register.mjs durable-ground.mjs` và `node --import ./register.mjs chuanhoa.mjs`.

`source-before.csv` lưu SHA256 nguồn trước sửa. Chưa chứng minh sẵn sàng online toàn diện; không đánh dấu mục tiêu hoàn tất.


## E63: Fuyuan replacement-character identity repair

Confirmed same-version slot replacement overwrites replacement assets and different-version retry applies old exchange to new CID. RED98ec0a3 4PASS2FAIL; GREEN44d4fb799ad3dbca816650cb43d9a4666150361a uses request CIDpin and atomic CID+CAS writer. Strict6,existingendpoint9,real localD1 5,online/login14:34checksPASS; independentreview approved. Handoff PHASE-E63-FUYUAN-IDENTITY.md and E63-REPORT.png include exact dependencies, integration order and rollback. No schema/flag/balance change, no sharedstaging deployment, no edge claim. E09 remains OPEN.


## E64: Atomic reset points/history and character ownership

REDa2853fc 3PASS11FAIL reproduced reset/travel replacement-CID writes, orphan/duplicated counts, ignoredcounter publication and missingfreshschema. GREENb94b329bc5a8b717f59d430bc502933134afe719 binds CID+CAS for all3writers and batches reset points/history/guards; declares missinghistorytable idempotently. Strict14,real localD1 13,Fuyuan6,online/login14:47checksPASS; source/runtime reviewsapproved. See PHASE-E64-RESET-ATOMIC.md/E64-REPORT.png for exactdependency hashes/schema/integrationorder/rollback. No deploy/edgeclaim; E09stillOPEN.


## E65: Central recognized legacy read/write CID binding

RED54b1570 3PASS4FAIL; GREENb82ff146cdd4d4f503d2a7764857566f8a130fab pins CID alongside numericversion and includes CID in recognized legacyJSONwrites, sharing requestintent across retries and stopping changedCID. Newstrict7/localD1 5,broad15suites223,E63/E64realD1 18:253checksPASS; independentreviewsapproved. PHASE-E65-CENTRAL-CAS-IDENTITY.md/E65-REPORT.png record exact changedsharedhelper hash and finalintegration order. Rawbatches/lenhGhi/unmatchedSQL/unreadfallback remain OUTSIDE thisgate. No stage/edgeclaim; E09stillOPEN.


## E66: Gift/check-in/chest CID-bound batches and chest retry outcome

REDce596db15PASS4FAIL on BOTH strictSQLite andactualD1:3same-versionreplacementwrites pluschestretryreroll. GREEN7cf2b763aaf823b6744c162978cfaed720b3c8e9 addsrawCID/ver reader+activityOwner/activityWrite toall3batches; keepsquota/markerguards; memoizesonlychestgold/itemkind andallocatesfreshUIDonretry. Strict19+actualD1 19+related147=185PASS; independentreviewsapproved. PHASE-E66-RAW-REWARD-IDENTITY.md/E66-REPORT.png containexactdependencies/order/rollback. Otherrawwritersstillneed audit; no staging/edgeclaim; E09OPEN.


## E67: Atomic paid assistant unlock

RED4038c4254b76208f9325846ceba55da046f1f2f8 reproduced debit-before-history, ignored-history success and missing-table loss:9PASS/3FAIL on each backend. GREENfedc11fc37ab3b1790773a0219b3c486931220ce uses rawCID/ver + request pin and one guarded batch for Xu/flag/history; declares missing history table without modifying existing rows. Strict12+actual localD1 12+related60=84PASS; independent review approved. See PHASE-E67-PAID-UNLOCK-ATOMIC.md and E67-REPORT.png for exact schema/dependencies/order/rollback. Fees unchanged; task generation and unavailable boss feature remain outside phase. No staging/production deploy or edge claim; E09 remains OPEN.


## E68: Minh Chu financial settlement and herb conservation

RED137998a7d105f75eaa5d452737c42e3c8bc8b45d:8PASS/14FAIL per backend reproduced reward/marker divergence, stale progress reopening paid quests, UID-based wrong-item growth, overflow/truncation and missing schema. GREENfdcf00149b23f24b92f744f1d5b0ac0c86878a23 makes all quest writers join characterCID/version and questsnapshot conditional batches; herb grants use nhanMon with capacity and freshUID. Final26strict+26actualD1+112related=164PASS; independent source/security and fixture reviews approved. PHASE-E68-MINHCHU-ATOMIC.md/E68-REPORT.png include exact dependencies, schema, integration order, limits and rollback. No rate/scenario changes; native parity, location/timing authority and historical ownership remain open. No staging/production deploy. E09 remains OPEN.


## E69: Phong Hoa API transaction repair; producer replay OPEN

RED6e06a53921ae984f8572f5bda185e5e4c3d145b8:6PASS/15FAIL per backend. GREEN92e87c08834c218d99d170a763994f29d2eded60 batches CID/version character payment/EXP with guarded attendance and exact score consumption. Final24strict+24actualD1+108related=156PASS; scoped independent API review approved. Dedicated producer diagnostic still reproduces640000to1280000EXP from the same cumulative totals with no new kills:PH-CUMULATIVE-REPLAY OPEN. Do not certify full PH rewards. PHASE-E69-PHONGHOA-API-ATOMIC.md/E69-REPORT.png record exact schema/dependencies, limits and rollback; producer protocol is the next mandatory gate. No staging/production deploy, no native policy change; E09 remains OPEN.


## E70: Phong Hoa canonical actor receipts and CID admission

GREENaf7a45a75a1446b0182f173b38e67d18054cb41e replaces cumulative score publication with per-run/actor owner-bound receipts committed with canonical room state; server CID/day admission and watermark/count-guarded EXP claims share financial transactions. InitialRED640a9c97f5142671ca9b4ed7f86a1432916f6674:22FAIL each backend; working-candidate RED checkpoints also reproduce host/timer/day/legacy-entry issues, unrelated-route preload and precommit death broadcast. Final32strict+32actualD1+24APIstrict+24APID1+136related=248PASS; fullWorker bundle2855998bytes passed; independent reviews approved. Positive replay probe:220000EXP first claim and still220000 after forbidden cumulative publisher/restarted actor replay,1receipt. phVisible prevents tentative death output. Legacy data stays intact and requires reconciliation; full native combat/online/E09 gates remain OPEN. PHASE-E70-PHONGHOA-RECEIPTS.md/E70-REPORT.png provide exact schema, dependencies, integration order and non-destructive rollback. No staging/production deploy.


## E71: Da Tau atomic settlement, task CID and catalog input

GREENf99a7eb2e91574193f8ee129222f749f54ab3da1 batches character/reward/task/history; captures CID on both manual and assistant creation, guards slot/cancel/quota, preserves nullable legacy owner evidence, uses full nhanMon output reservation and stable internal-retry base draw. Validates catalog ID/type/link/name. InitialRED08c93f9cde75b5f22ce9849b3bcb61681cd23b95:2PASS17FAIL each backend; forgedinput working-candidate RED2b2bd7f29PASS1FAIL. Final30strict+30actualD1+168related+12paidD1=240PASS, Workerbundle2859999bytes and independent scoped reviews passed. Native seasonnpc Task_Accept_01 requires supplieditem/check/consume, but final web completion probe still grants29528EXP+24000gold+1item from emptybag:DT-COMPLETION-AUTHORITY OPEN. Financialproof is not taskeligibility or nativebalance approval. PHASE-E71-DATAU-ATOMIC.md/E71-REPORT.png give sourcehashes/schema/dependencies/order/rollback. No staging/production deploy; E09 and legacy/native/fullgame gates remain OPEN.


## E72 - Native Da Tau completion / submitted-item receipts (14/11/2026)

Reviewed GREEN **fc7d92dcc0a8df0201855737e745f831da343293**, branch audit/online-economy-replay. Empty-bag reward bypass no longer reproduced; valid native item consumption/show control and exact replay verified. Six source tables/949 rows are pinned, including duplicate TaskIDs. Financial input/output/task/history/receipt commit together. Client captures owner/task/quote and reconciles lost replies.

431 scoped checks PASS: 352 strict/branch/client/regression +69 actual local D1 +7 native-source Python +3 authenticated Chromium/Worker/D1 checks. Worker bundle3048955 bytes; client1629440 bytes. Independent JS/security and Python/source review approved. Browser fixture stopped; no staging/production deploy.

Handoff: [PHASE-E72-DATAU-NATIVE-COMPLETION.md](PHASE-E72-DATAU-NATIVE-COMPLETION.md). Evidence: [E72-REPORT.png](E72-REPORT.png), [E72-BROWSER.png](E72-BROWSER.png), [current-e72-verification.log](current-e72-verification.log). Coordinator owns one combined staging order: schema -> reader -> resource -> authority -> death -> recipient -> reward -> outbox.

Still OPEN: native pickup/team/map and task151/747 producers, full native reward/chain/selection/expiry policy, unsupported equipment variants, legacy migration and combined candidate. E09 still yields195EXP+118gold without actor/hit in zone19. Goal remains active; do not interpret this phase as complete online gameplay/native parity.


E72 supplemental verification: test-only fa14ecae71bde6bc1c797fe4747fd38c87b3e76d,12PASS across authenticated Worker/D1 disk restarts. Game source stays fc7d92dcc0a8df0201855737e745f831da343293, no deploy/new phase. See FINAL-HANDOFF-ECONOMY.md addendum and E72-DURABILITY.png. Earlier431 results were not redundantly rerun; open gates unchanged.
