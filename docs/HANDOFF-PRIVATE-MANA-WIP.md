# Bàn giao nội lực cơ bản của bãi riêng — 14/11/2026

Nhánh `phase/server1-map-npc-drop`; worktree `E:/ALL JX/NEWEST/.codex-worktrees/server1-map-npc-drop`. Đây là checkpoint chưa bật, chưa deploy. Goal map thành thị/luyện công vẫn tiếp tục. Không mở lại các chuỗi nhiệm vụ đã kết thúc.

## Vấn đề và hành vi mới

RED `4042f89` tái hiện: một chiêu đã trừ MP500→498 trong D1, nhưng nhịp client báo100% lại ghi thành1100. Nhân vật đã có bản ghi trả phí nay giữ số dư trên máy chủ: cả báo MPcao lẫn thấp đều là dữ liệu hiển thị, không phải một lần cộng/trừ mới. Thuốc vẫn phải có món thật và nonce/sequence được máy chủ xác nhận. Hồi nội lực cơ bản tính bằng thời gian máy chủ; không có mức hồi tối thiểu trên mỗi request.

Guard áp dụng theo dấu trạng thái được máy chủ giữ, kể cả đổi map, c0/c1 hoặc tắt cờ producer. Nhân vật legacy chưa có dấu này giữ nhánh đồng bộ cũ. Không suy ra quyền tăng MP từ `vs`, `bl` hoặc chỉ số client tự gửi.

## Nguồn chỉ số

`backend/src/private-resource-profile.js` dùng trực tiếp dữ liệu client hiện tại và các hàm thật `equipStats`, `weaponKind`, `skillB`, `suaVoCong`, `heroStats`. Registry vật phẩm riêng lấy items/do-goc/do-vang; không ghi vào singleton ItemDB của trình duyệt. Tham số registry thứ ba của equipStats và thứ hai của weaponKind là tùy chọn; các caller client cũ giữ nguyên cách chạy.

Phạm vi đã tính: chỉ số gốc/điểm, dòng trang bị đang có tác dụng theo ngũ hành, độ bền0, ngựa đang cưỡi, chiêu bị động hợp vũ khí và vòng sáng hiện được chọn của chính mình (kể cả vòng ghép theo learned levels). Kết quả gồm hpMax/mpMax/manaPerSecond, dùng cùng công thức World hiện có. Hồi từ manareplenish_v là mỗi nửa giây nên rate/giây bằng2lần trị số.

Chưa tính các nguồn cần producer chứng minh riêng: bùa có thời hạn, vòng đồng đội/vòng vừa đổi còn lưu, ngồi dưỡng sức, hút nội lực khi trúng, chuyển sát thương thành nội lực, lá chắn tiêu hao MP, các dịch vụ hồi phục và producer sự kiện. Không cấp trước các hiệu ứng này từ lời khai client. Phải hoàn thiện trước khi bật toàn bộ gameplay; checkpoint cơ bản này không chứng minh đủ mọi hiệu ứng native.

## Trạng thái và tính nguyên tử

Số dư là `hero.srv.mau.mp` (giữ phần lẻ). `srv.privateMana` có chính xác `{v:1,cid,rev,t,max,rate}`. CID phải đúng nhân vật hiện tại; revision tăng khi một thao tác settle được ghi. Dấu có mặt nhưng null/0/false, sai phiên bản, sai CID, thời gian/rate/số dư không hữu hạn đều bị từ chối, không tự tạo sổ mới.

`privateCastPayments.v2` yêu cầu sổ mana còn tồn tại. Mất sổ đã thiết lập không được coi là một lần vào game mới để cấp lại MP. Lần chuyển từ bản ghi trả phí v1 trước triển khai có thể khởi tạo từ số dư D1 đang có, kẹp theo max nguồn rồi nâng dấu trả phí lên2 trong cùng bản ghi nhân vật. Chưa có privateV2 cloud state; đây là quy tắc tương thích trước triển khai, không phải tuyên bố đã migrate tài khoản thật.

`settlePrivateMana` chạy trước chi phí chiêu mới. Replay bản ghi đã trả phí vẫn chỉ đọc và trả proof gốc, không settle, trừ thêm, hay làm lại descriptor. Số dư/rate/revision, chi phí/cooldown/proof chiêu cùng đi qua CID/version CAS của nhân vật. Nhip và thao tác túi dùng CAS hiện có nên không ghi đè chi phí vừa được yêu cầu khác ghi thành công.

Thời gian hồi không đi lùi và tối đa120giây catch-up mỗi lần, theo giới hạn mô phỏng web hiện có. Khi chết không hồi tự nhiên. Nếu một writer khác thay profile mà chưa settle ở thời điểm thay, dùng min(rate cũ, rate mới) cho khoảng chưa biết, tránh hồi ngược bằng đồ mới; có thể thiếu một khoảng hồi hợp lệ. `/api/do` đã settle trước xử lý và cập nhật lại sau thay trang bị nên giữ đúng ranh giới này. Những writer aura/buff/điểm khác cần nối đầy đủ cùng quy tắc trước rollout cuối.

Khi max thay đổi, giữ tỷ lệ MP bằng số thực; không làm tròn ở mỗi lần thay đồ để tránh bơm phần lẻ. Nếu max không đổi thì không chia/nhân lại số dư. RED `bd7c57d` cũng bắt lỗi thuốc cũ làm tròn498.75→499 trước khi cộng100: nhánh managed nay trả598.75; nhánh legacy giữ cách làm tròn cũ. Thuốc hiện vẫn theo cách cộng ngay tổng hiệu lực đã có của Worker, chưa chuyển sang đầy đủ lịch tick native.

## Giao thức thật và UI

Trình duyệt thật phát hiện Net.pulse gửi hp/mp bên trong `s`. RED `8ac8afd` tái hiện trường hợp hồi sinh trên client nhưng D1 vẫn giữ death latch. Nhánh managed đọc trường top-level nếu có, rồi tương thích `s.hp/s.mp`; các trường MP chỉ kích hoạt đồng bộ, không quyết số dư. MP-only không làm HP thành0. Hồi sinh dùng đúng chuyển trạng thái chết→sống đã có, cấp lại MPmax một lần; gói tin của nhân vật đang sống không lặp được lần cấp này. Chưa thay chính sách quyền hồi sinh/di chuyển toàn trò chơi bằng một policy mới.

Phản hồi mới `nhipBo.mana={v:1,cid,rev,mp,mpMax}` độc lập với HP. `src/game/resource-sync.js` kiểm CID/World/giá trị hữu hạn/revision tăng; gói cũ hoặc lặp không xóa dự đoán mới của cùng World. Bản ghi srv trên hero làm thêm revision floor. World mới có thể nhận lại cùng snapshot toàn nhân vật. Cache dùng token World qua WeakMap, không giữ nguyên bản đồ cũ trong giá trị cache của hero sống lâu.

Main áp HP ở vị trí xử lý cũ; áp mana sau các cập nhật chỉ số/nv để không bị refreshStats ghi đè lại. Gói HP đầy đủ cũ không được lách revision mana. Nhánh legacy không có Worker CID vẫn áp HP0 và MP cũ như trước. Bộ adapter toàn bộ quái riêng, dữ liệu cast đang chờ và khởi tạo MP của World mới vẫn là công việc riêng trước kích hoạt.

## Bằng chứng

- 85 script hiện có trong danh sách kiểm tra đạt;46file lịch sử còn thiếu, baseline phong/smoke chưa được khẳng định. Danh sách cụ thể: `docs/CHUAN-HOA/private-mana-tests.json`.
- 6.460 đối chiếu profile với chính World.bonus/heroStats: cấp chiêu, kích dòng ẩn, ngũ hành/giới tính, hỏng đồ, registry độc lập. Các kiểm tra API bao gồm thuốc/phần lẻ/replay, gear regen/thời gian, tháo đồ, qua map/chế độ/tắt cờ, HP-only/MP-only và cả payload nested thật.
- RED `3d3a8d7`: marker hỏng có mặt không được tái khởi tạo. API/payment/cast và UI suites đã đạt sau sửa.
- Chromium fullgame: mọi API được nối Worker/D1 in-memory của KiemThu; local server chỉ phục vụ asset và save.json không đổi. Chiêu120→118, ép echo cao/thấp vẫn118, snapshot cũ không kéo lại; HP0 thật trong World mở info2, bấm OK và hồi sinh tại Ba Lăng53, MP140/140. Không pageerror. Đây là fixture gây tử vong có kiểm soát; không phải chứng minh server AI đã tự tính đầy đủ sát thương quái.
- Ảnh trước hồi sinh `docs/CHUAN-HOA/private-mana-paid.png` (118/140), sau hồi sinh `private-mana-browser.png` (140/140), báo cáo `private-mana-browser.json`.
- Wrangler4.162.0 dry-run đóng gói đạt:5055.71KiB, gzip640.53KiB; chỉ là build, không upload/deploy. PRIVATE_FARM_V2 vẫn không có trong cấu hình deploy.

Chạy lại các kiểm tra mới:

```powershell
node --import ./backend/test/register.mjs backend/test/private-mana-api.mjs
node --import ./backend/test/register.mjs backend/test/private-mana-profile.mjs
node --import ./backend/test/register.mjs backend/test/private-mana-ui.mjs
node --import ./backend/test/register.mjs tools/kiem/private-mana.mjs
```

Browser tool tự mở/đóng server cục bộ3039; không dùng tài khoản thật. Kiểm tra source server1 qua junction cần quyền đọc phù hợp. Node25 có thể in warning localStorage trong bài profile; kết quả assertions và exit code mới là bằng chứng.

## Tiếp tục và rollback

Chưa bật/deploy phase bãi riêng. Tiếp tục các nguồn hồi/tiêu hao có sự kiện (ngồi, buff, party, hút/chuyển MP/shield và producer chung), khởi tạo/reconcile UI đang chờ, DOT/trigger/aura/animation/geometry và thời điểm đổi map/chế độ, adapter pool quái riêng rồi fullgame/canary trước staging. Không phát triển thêm quest chain để lấp các gate này.

Sau khi có người chơi thực sự tạo dấu trả phí v2, rollback phải giữ MPguard/ledger/potion reader, proof trả phí và các reader/outbox/ground đã ghi. Worker cũ nhận lại client MPecho có thể hoàn phí gián tiếp. Không xóa sổ, CID/revision hoặc đặt lại tiền/MP của người chơi để làm sạch trạng thái. Quy tắc rollback hiện chưa cần áp vào cloud vì privateV2 chưa được phát hành.

Yêu cầu báo cáo mới của người dùng: sau mỗi phase kèm ảnh thực tế, ghi rõ ảnh kiểm tra cục bộ hay staging và trạng thái deploy; không dùng ảnh phase cũ làm bằng chứng cho mã mới.


## Phase tiếp: nội lực ngay khi vào/đổi map (2026-11-14)

Trước sửa, World khởi tạo thanh MP theo tỷ lệ mặc định hoặc giá trị gateway. Nhân vật đã có ledger privateMana vẫn có thể hiện đầy MP cho đến nhịp đầu tiên. Việc áp lại snapshot đã lưu khi đổi World cũng có thể hoàn phần MP vừa được dự đoán tiêu hao.

RED525f5f7 kiểm tra thiếu khởi tạo MP khi vào map. initializeMana trong resource-sync.js nay lấy snapshot đúng CID/revision từ dữ liệu hero hoặc phản hồi mới nhất đã chấp nhận. Được gọi trong loadZone sau khi xử lý buff và trước khi công bố World. MP0 và phần lẻ giữ nguyên. Chỉ World cùng hero, CID và revision đang sở hữu snapshot mới được chuyển tỷ lệ MP dự đoán sang World mới; dữ liệu saved mới hơn sẽ thắng. Lần khởi tạo thứ hai của cùng World và phản hồi cùng revision không được hoàn lại prediction. Nhân vật chưa quản lý MP vẫn theo luồng cũ; đây là thay đổi hiển thị, không tạo thêm quyền tiêu hao/hồi phục trên server.

Bằng chứng hiện tại:
- 86 script đang tồn tại trong danh sách kiểm tra đạt,0 lỗi;46 file lịch sử còn thiếu. Không coi phong/smoke baseline hoặc các file thiếu là đã đạt. Danh sách: CHUAN-HOA/private-mana-entry-tests.json.
- Bài entry bao phủ zero/phần lẻ/đổi World/replay/saved mới hơn/CID/hero/malformed/legacy; bài UI cũ vẫn đạt. Reviewer JavaScript không có finding còn lại.
- Chromium thật: giữ toàn bộ phản hồi /api/nhip; lần vào Ba Lăng đầu tiên MP118/140 trước snapshot đầu tiên; dựng lại map giữ110.25 rồi0; mở đồng bộ mới trở về118. Tiếp tục thử echo cao/thấp, snapshot cũ, HP0/hộp trọng thương/nút OK/hồi sinh Ba Lăng và MP140/140.0 pageerror. API dùng Worker/D1 fixture riêng, không dùng tài khoản thật và không thay đổi save.json.
- Ảnh thực tế local mới: CHUAN-HOA/private-mana-entry-initial.png (lần vào đầu118/140), private-mana-entry-zero.png (đổi map0/140 trước đồng bộ), private-mana-entry-reconciled.png (máy chủ xác nhận118/140), private-mana-entry-revive.png (hồi sinh140/140). Báo cáo private-mana-entry-browser.json. Ảnh zero được chụp sau khi màn tải đóng.
- Wrangler4.162.0 dry-run:5055.71KiB/gzip640.53KiB. Chưa deploy; PRIVATE_FARM_V2 vẫn vắng trong cấu hình staging.

Chạy lại: node --import ./backend/test/register.mjs backend/test/private-mana-entry.mjs và node --import ./backend/test/register.mjs tools/kiem/private-mana-entry.mjs. Browser tool tự đóng browser/server3039; không chạy đồng thời với tool private-mana cũ vì dùng chung cổng.

Giới hạn và bước tiếp: khi server chưa xác nhận chiêu mới, chỉ giữ prediction đang hiển thị; chưa có hàng đợi đối soát chiêu đang chờ ACK. Chưa coi ledger basal là hỗ trợ đầy đủ buff tạm thời/party/hút/chuyển MP/shield/ngồi hồi hoặc tất cả producer dùng chiêu chung. Còn phải hoàn thiện adapter quái riêng, sự kiện chiêu và hình học/mốc đổi map rồi kiểm thử gameplay trước bật staging. Không mở rộng quest chain.


## Phase thuốc hồi nội lực theo nhịp (2026-11-14)

Lỗi đã tái hiện: một potion:6 [5,20] làm server cộng ngay100 MP trong khi World.drink đặt hiệu lực với lần đầu ngay lập tức, các lần sau mỗi500ms. RED296515d chứng minh50.25 bị cộng thành150.25 thay vì55.25. Chỉ nhân vật managed MP đổi chính sách; HP thuốc và nhân vật legacy vẫn giữ chính sách hiện tại.

Module backend/src/private-mana-potion.js ghi srv.privateManaPotion={v:1,cid,value,left,next}. Lượt uống hợp lệ trừ bình, cập nhật ACK và ghi lịch cùng hero CAS. Lần đầu cộng ngay; settlePrivateMana tiêu thụ đúng số tick đến hạn từ đồng hồ máy chủ, không có min-dt; đồng hồ lùi không lặp tick. Đầy MP vẫn tiêu thụ tick. Nhân vật chết hủy phần còn lại. Bình mới được xử lý sau khi thanh toán tick cũ đã đến hạn rồi thay đuôi, không cộng dồn thời lượng. Một hàng quantity>1 cho mỗi bình một lượt đầu, chỉ giữ đuôi cuối. Không backdate lịch theo timestamp trình duyệt; thời điểm server chấp nhận là gốc của hiệu lực. Các lịch ngắn có thể được thanh toán khi online trở lại; không tăng vô hạn sau khi đã hết tick.

Snapshot mana có thêm potion:null hoặc {value,left,delayMs}. Client cập nhật potMp theo phần hiệu lực được máy chủ xác nhận. Khi còn lượt uống chưa ACK, giữ dự đoán thuốc hiện tại; snapshot/revision lặp hoặc snapshot cùng revision ở World mới không khởi động lại timer. initializeMana không phát lại lịch từ cache khi chuyển map; chuyển World giữ hiệu lực đang chạy của World trước như luồng vốn có. Đăng nhập mới chờ nhịp server xác nhận lịch còn lại, không phát lại toàn bộ thuốc từ dữ liệu cũ. Độ trễ mạng có thể làm dự đoán giao diện lệch một phần nhịp; tiền/MP/cast trên server vẫn theo đồng hồ server.

Validation: marker riêng sai kiểu/CID/range bị từ chối; marker thuốc đứng một mình cũng kích hoạt managed validation và thiếu ledger bị lỗi. Không reseed hoặc bỏ qua marker lỗi. Thuốc HP+MP chỉ thay phần MP; chưa tuyên bố HP/timed-buff/party/steal/shield đã authoritative.

Kiểm chứng:87script hiện có đạt,46file lịch sử thiếu,0lỗi (CHUAN-HOA/private-mana-potion-tests.json); entry/UI/API/payment và các map/NPC regression đều trong danh sách. RED44175b7/8888835 kiểm tail UI/rearm,4c8d2a8 quantity,7ce6305 orphan guard; tất cả đạt sau sửa. Hai reviewer đã duyệt phạm vi checkpoint.

Chromium fullgame local: tạo fixture Worker/D1 riêng, phím1 thật dùng1 bình potion:6 (còn1 trong túi); MP118→123 ngay khi chấp nhận rồi từng5 tới218; khi hiệu lực kết thúc potMp=null. Gửi lại cursor đã ACK không mất bình hoặc hồi thêm. Tiếp tục kiểm echo cao/thấp, revision cũ và trọng thương/hồi sinh Ba Lăng MP1040/1040;0pageerror, save.json không thay đổi. Những lần thử đầu thất bại do fixture chỉ tạo1 ô phím tắt, trong khi client yêu cầu đủ9 ô; đã sửa fixture thành9 ô và chạy đạt. Đây không phải lỗi sản phẩm.

Ảnh local mới: CHUAN-HOA/private-mana-potion-active.png (123/1040, đang hồi) và private-mana-potion-finished.png (218/1040, đã hết hiệu lực). Báo cáo private-mana-potion-browser.json. Chạy lại: node --import ./backend/test/register.mjs backend/test/private-mana-potion.mjs; node --import ./backend/test/register.mjs tools/kiem/private-mana-potion.mjs. Browser dùng cổng3039, tự đóng server/browser; không chạy cùng các browser tool mana khác.

Chưa deploy hoặc bật privateV2. Còn bắt buộc: nguồn hồi ngồi (hệ số6%/9% hiện được chú thích TẠM trong World, server1 settings chỉ xác nhận SitAdd thể lực10‰, không có C++ engine trong nguồn server1 đang khảo sát), timed/party/lingering buffs, steal/conversion/shield, shared casts; hàng đợi đối soát cast chưa ACK; events/geometry/mapepoch; private actor frontend và full gameplay trước staging. Rollback khi đã có lịch thuốc thật phải giữ reader/scheduler/CID/ACK, không quay về worker cộng cả duration hoặc xóa lịch để phát lại.

Build phase thuốc:Wrangler4.162.0 dry-run exit0,5057.90KiB/gzip641.02KiB; không upload. Cấu hình vẫn không có PRIVATE_FARM_V2.
