# Bàn giao vòng đời bãi luyện riêng — chỉ bật tường minh trong kiểm thử

Cập nhật mới hơn: d2e18a6 đã thêm compact retire/reposition và viewport guard. Xem HANDOFF-PRIVATE-FARM-DENSITY.md. Nội dung dưới giữ bằng chứng của checkpoint70bf175, không phải trạng thái mới nhất của planner.

Ngày 14/11/2026. Code checkpoint: 70bf175bf822cab1c620024f29376edc1e5599c2. Nhánh phase/server1-map-npc-drop trong E:/ALL JX/NEWEST/.codex-worktrees/server1-map-npc-drop. Đây là phần nối vòng đời map vào nền private farm đã có, chưa phát hành cho người chơi.

## Trạng thái bàn giao

- Đã commit mã, kiểm tra và ảnh local. Manifest CHUAN-HOA/group3-dependencies.json chứa 89 commit sau base f60db042dbb107ee3125d8e56089c7a8d9e11c81, delta171 file đến code checkpoint.
- Chưa tích hợp candidate, chưa deploy staging, chưa có ảnh/đối chiếu edge cho checkpoint này. PRIVATE_FARM_V2 vẫn không có trong cấu hình deploy. Main không tự tạo controller.
- Session final 01a1da56-27f9-7333-877f-d9dd7fc4dbe3 chịu trách nhiệm tích hợp và một luồng deploy staging chung. Nhóm3 tiếp tục goal ở nhánh riêng; không mở thêm questchain.
- Lấy đầy đủ ancestry và dependency theo HANDOFF-GROUP3-INTEGRATION.md; không cherry-pick riêng main.js hoặc module lifecycle.

## Hành vi và giới hạn của mã mới

src/game/private-farm-lifecycle.js xuất PrivateFarmLifecycle, nhận net, eligible(World), isCurrent(World), onError(error). Caller cần chủ động gắn instance vào Net.privateFarmLifecycle. Fixture là nơi duy nhất gắn controller trong checkpoint này; không suy ra quyền mở từ việc import module hoặc có flag trên server.

Main có ba hook optional: gotoZone gọi leave trước khi bắt đầu tải; sau khi gán world mới thì await enter, chuyển phản hồi pulse vào receivePulse của đúng World; sampleloop gọi tick. Không có controller thì các hook không làm gì.

Khi mở bãi đủ điều kiện, controller dừng auto, bỏ pool thường cũ và đặt privateFarmView trước await đầu tiên. Mộc nhân và actor đặc biệt giữ producer riêng. Nó xác nhận writer thuộc đúng hero trước khi gửi pulse, đồng bộ map hiện tại, lấy owner/CID và entry từ private-farm. Hero mới chưa enroll có thể nhận501 ở bước position trước; chỉ lỗi501 này cho phép đi tiếp unbound sync/enroll rồi issue position. Lỗi khác được báo, giữ context để retry.

Sau khi có entry hợp lệ, PrivateFarmClient.adopt kiểm ACK0 và dùng cùng các guard owner/World/stream như start; snapshot getter trả clone. Controller chỉ gửi slot/x/y: template, cấp, hệ, vai trò, HP và bảng rơi do server quyết định. Vị trí dùng spotNear quanh người, giới hạn số lần thử, bounds/walkability và khoảng cách giữa các actor. Một lần fill có thể ít hơn capacity nếu vùng đứng hẹp; tick tối đa một lần/giây tiếp tục lấp slot thiếu.

Tick không tự retire/reposition actor sống. Quái bị thương và tinh anh giữ UUID/HP nguồn qua stream mới. Slot chết được sinh generation tiếp theo qua command máy chủ. Đây chưa phải bộ điều tiết mật độ đầy đủ khi đi xa trong map.

Ordinary impact được gắn vào World qua basic bridge hiện có. Nó không tạo EXP/loot ở client. Paid skill, DOT, aura, child/trigger và các hiệu ứng còn thiếu vẫn bị chặn như checkpoint trước; không hạ chúng thành skill0 miễn phí.

leave đóng bridge/client cũ, bỏ đường đi/mục tiêu và dừng auto ở World cũ. Response cũ không gắn lại view, bridge hoặc writer vào World mới. Cùng hero tái dùng cursor position khi đi map; hero khác được rebind trước pulse, kể cả khi vào thành từ nhân vật trước. Thành cùng hero không gọi farm/position và không quét pool/NPC.

Lỗi command giữ nguyên pending packet cho retry chính xác; auto/mục tiêu dừng và callback báo lỗi một lần mỗi lần thử. retry giữ lựa chọn auto gần nhất trước khi bị dừng, không khôi phục cứng giá trị lúc vào bãi. Opening context cũng giữ lựa chọn này khi handshake lỗi hoặc rời map trong lúc chờ. Chưa có nút retry/error UI dành cho người chơi; API retry chỉ dùng tường minh trong checkpoint.

## Fence yêu cầu vào bãi đến muộn

backend/src/api/privatefarm.js gửi initial position binding do gateway đọc từ D1 trong payload nội bộ tới DO. Public API vẫn chỉ nhận o/viec/packet; client không được gửi owner hoặc position vào endpoint farm.

phong/private-farm.js kiểm binding đó ngay trong admission trước enter/peek/command. Vì vậy request vao của epoch cũ đợi ở ngoài queue rồi đến sau một rebind/newentry sẽ trả409 mà không thay stream mới. Internal legacy request thiếu binding chỉ còn hợp lệ với hero chưa có position; hero đã bind không thể bỏ field để bypass. Confirmation cuối và gateway postcheck vẫn giữ.

Fence này không biến D1 và DO thành một giao dịch nguyên tử. Actor/reward được chấp nhận trước một transition có thể đã commit dù gateway trả409 sau đó. Chính sách no-refund cho khoản prepaid hợp lệ đã commit trước cancellation vẫn như HANDOFF epoch trước; không được mô tả là hoàn mana hay hủy mọi side effect.

## Kiểm chứng đúng code checkpoint

- RED601d6ed kiểm lifecycle ban đầu; RED3ef4fe1 kiểm old entry làm reset stream mới; RED59c2f6b kiểm đổi hero trước pulse và lựa chọn auto; RED57e0ee4 kiểm retry sau lỗi handshake; RED601a57d kiểm giữ auto khi rời opening.
- Fake cursor-clear đã sửa đúng real Net: usePrivatePosition(null) trả null. Đảo riêng điều kiện leave đã quan sát RED hợp lệ, khôi phục mã mới thì GREEN.
- 96 script hiện có trong runner đạt,46 file lịch sử thiếu,0 failed. Không coi missing hoặc baseline phong/smoke là pass. Báo cáo CHUAN-HOA/private-farm-lifecycle-tests.json.
- Reviewer JavaScript xác nhận không còn finding áp dụng trong phạm vi opt-in này sau khi sửa các ca đổi hero, auto và preflight recovery.
- Wrangler4.162.0 deploy --dry-run với backend/wrangler.phase-deploy.toml exit0;5065.09KiB/gzip642.57KiB. Đây là kiểm tra đóng gói, không phải deploy.
- Browser dùng game thật với Worker/D1/DO in-memory riêng; API được route vào fixture, server static3039 tự đóng, RNG khôi phục, save.json không đổi. Chạy bằng node --import ./backend/test/register.mjs tools/kiem/private-farm-lifecycle.mjs.

Browser chỉ cài controller rồi gọi luồng main đi53→145→53→145, không tự tạo client, tự spawn hay tự attach bridge. Lượt cuối có40/40 actor. Nạn nhân native template3 cấp33/hệ2, HP1005→803; sau travel cùng UUID/HP803, stream mới và cursor giữ nguyên. World.clickMob thực hiện animation/ordinary impact đến chết; máy chủ ghi đúng một death grant và sinh generation2 cho slot trống. Alarm/claim đưa cấp40→41,329EXP, source armor:53 ra đất; World.clickDrop đưa một món vào túi. Alarm/claim replay không thêm EXP hoặc đồ. 0 pageerror,0 lifecycle error.

STR1000, EXP sát mốc và seed có item chỉ là dữ liệu fixture để quan sát toàn tuyến. Không thay bảng rơi, không sửa tài khoản thật và không dùng seed được chọn để khẳng định thống kê droprate. Pool fill có giới hạn hình học nên số actor ban đầu có thể ít hơn40 ở lượt khác; server capacity vẫn40.

## Ảnh thực tế — tất cả là local

- CHUAN-HOA/private-farm-lifecycle-city.png: quay về Ba Lăng, NPC thành vẫn hiện; không có client bãi riêng.
- CHUAN-HOA/private-farm-lifecycle-pool.png: bãi Tuyết Báo động tầng1 sau khi main tự nối controller.
- CHUAN-HOA/private-farm-lifecycle-return.png: quay lại cùng bãi và giữ trạng thái actor nguồn.
- CHUAN-HOA/private-farm-lifecycle-ground.png: thưởng và đồ trên đất sau death grant/claim.
- CHUAN-HOA/private-farm-lifecycle-picked.png: món đồ đã vào hành trang ở cấp41.

Báo cáo máy đọc được: CHUAN-HOA/private-farm-lifecycle-browser.json. Không dùng các ảnh này thay cho ảnh candidate hoặc staging sau deploy. Sau mỗi phase tiếp theo phải chụp ảnh mới và ghi rõ môi trường.

## Công việc tiếp và điều kiện phát hành

Cần hoàn thiện paid root/child/DOT/trigger/aura và các resource/effect producer, geometry/range/cadence, movement/portal/mode authorization phía server, retire/reposition density, error/retry UI và capability bootstrap. Kiểm thêm nhiều tab, reconnect, đổi nhân vật thực tế đầy đủ, dead login/revive, AI, các NPC chức năng, wildlife thành, sharedQC và native server trên candidate.

Sau khi các phần cần thiết đạt, final session merge đầy đủ dependency, chạy hồi quy và parity trên candidate rồi mới deploy một lần theo điều phối. Đọc lại version/assets/API và chụp ảnh edge sau deploy. Không ghi đè main/world/nhip/room-rewards của session khác hoặc xóa dữ liệu để ép qua kiểm tra.

Rollback phải giữ reader cho payment/mana/potion/cast/outbox/roomreward/ground/position đã sinh; không quay về client MP echo, reseed actor/budget hoặc chấp nhận gói thiếu writer khi đã bind. Không có migration cloud hoặc reset dữ liệu trong phase này. Goal tổng vẫn active.
