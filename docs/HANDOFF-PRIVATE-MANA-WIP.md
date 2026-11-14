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
