# Mật độ quái bãi compact — bàn giao local

Ngày14/11/2026. Mã d2e18a626863b0f7da331512c037c7a18e2e8361 trên nhánh phase/server1-map-npc-drop tại E:/ALL JX/NEWEST/.codex-worktrees/server1-map-npc-drop. Mục tiêu là duy trì quái thường quanh người chơi khi di chuyển mà không hồi máu, đổi cấp/hệ hoặc quay lại bảng rơi của con đang sống.

## Trạng thái

Đã commit code và bằng chứng local;97 bài hiện có đạt,46 file lịch sử thiếu,0 thất bại. Chưa nhập candidate, chưa deploy staging và không có edge proof mới. PRIVATE_FARM_V2 tiếp tục absent/off; main không tự tạo controller. Session final01a1da56-27f9-7333-877f-d9dd7fc4dbe3 vẫn chịu một luồng tích hợp/deploy chung. Goal tổng còn active.

Manifest CHUAN-HOA/group3-dependencies.json chốt93 commit sau base f60db042dbb107ee3125d8e56089c7a8d9e11c81 và delta186 file đến code checkpoint. Phải lấy đầy đủ ancestry theo HANDOFF-GROUP3-INTEGRATION.md. Tài liệu/manifest được cập nhật bằng commit tiếp theo nên không tự coi code checkpoint là head bàn giao cuối.

## Thay đổi cần tích hợp cùng nhau

- src/game/private-farm-density.js: hàm planPrivateDensity(World,snapshot), chỉ trả spawn slot/x/y và retire UUID. Không tự sửa World hoặc snapshot, không gửi tpl/level/series/HP/drop.
- src/game/private-farm-lifecycle.js: thay planner cũ bằng module mới cho entry/refill/tick và retry. Vẫn giữ World/hero/CID/cursor/stream guard, cadence một lần/giây và pending packet chính xác.
- src/game/world.js: một dòng trong draw ghi privateFarmViewport theo đúng padded render rectangle, chỉ khi privateFarmView đã được bật tường minh. Đây là dữ liệu trình bày, không thay server collision hoặc native server mode.
- Runner thêm backend/test/private-farm-density.mjs. Browser tool mới tools/kiem/private-farm-density.mjs dùng Worker/D1/DO thật trong fixture in-memory riêng, không đụng tài khoản/cloud/save thật.

Không cherry-pick riêng lifecycle import mà thiếu module mới. Khi merge World với nhóm khác, giữ các sửa combat/resource và chỉ ghép đúng dòng viewport; không ghi đè toàn file. Không có server schema/migration/APIbody mới trong phase này.

## Chính sách compact và giữ danh tính

Ngưỡng dời là1240 đơn vị isometric, bằng hai lần bán kính spawn620. Ngưỡng2700 của legacy World.boQuaiXa đã được thử và không phù hợp với vùng đi được của map compact145: fixture không tìm được điểm đi bộ cách actor2820–3000. RED5a4afb1 kiểm việc chuyển sang ngưỡng compact cùng guard viewport.

Một actor đang sống chỉ được đưa vào kế hoạch dời nếu là normal, không tinh anh/thủ lĩnh, ngoài1240 theo cả vị trí nguồn và vị trí đang vẽ, đồng thời ngoài cả hai vị trí đối chiếu viewport. Actor là mục tiêu hiện tại, đang aggro, act attack hoặc target người chơi được giữ. Đây là bảo vệ tại thời điểm lập kế hoạch trong client, chưa thay thế server combat geometry/engagement authority.

Viewport dùng đúng padding đang có của World.draw: trái/phải200, trên60, dưới250. Nhờ đó actor đang thấy không bị dời đi ngay trước mắt. Với cửa sổ lớn thấy toàn bãi thì nhiều actor được giữ tại chỗ; không ép đủ một quota di chuyển.

Vị trí mới lấy qua spotNear160–620, kiểm hữu hạn/bounds/walkable/clear, khoảng cách người tối thiểu140 và actor khác tối thiểu90. Số thử tối đa capacity×16. Slot trống vẫn được fill như trước. Chỉ thêm retire khi đã tìm được spot hợp lệ; map hẹp hoặc bế tắc không có retire-only làm trống bãi.

Retire và spawn cùng một packet. Server hiện có giữ nguyên UUID, generation, sourceKey, tpl/level/series/ta/boss/HPmax/drop/Treasure và woundedHP khi reposition normal đang sống. Không tạo death grant, không làm mới ngân sách đánh hoặc RNG. View giữ cùng render entity, chỉ đổi tọa độ đích; không diễn hoạt chết giả. Tinh anh/boss không retire được ở server dù client gửi sai.

Nếu mất ACK sau server commit, controller báo lỗi và dừng auto/path/target theo contract cũ; retry gửi nguyên packet/stream/seq. Người dùng chọn lại mục tiêu trước retry thì mục tiêu đó tiếp tục được bảo vệ. Phase không tự khôi phục đường đi tay đã bị dừng vì lỗi.

## Bằng chứng và phạm vi

RED0ce6a1f xác nhận thiếu module density; RED5a4afb1 xác nhận policy compact/visible còn thiếu. Test density dùng hàm planner thật và Store/View/Lifecycle thật, có normal bị thương, elite nguồn, boss nguồn, actor target/aggro/attack, boundary1240, vị trí render còn gần và actor nằm trong viewport. Không có spot thì không retire; snapshot không bị mutate. Cùng packet commit nhưng mất phản hồi được replay chính xác, không đổi source/RNG/generation/budget/deathproof và không hồi HP. Boss fixture nạp đủ credit trong kho in-memory rồi tạo boss qua store; ca này kiểm giữ boss khi dời pool, không mô phỏng cả chuỗi kiếm credit. Test boss riêng trong runner tiếp tục kiểm điều kiện xuất hiện.

97 script có file đạt,46 lịch sử thiếu,0 failed. Không coi missing hoặc phong/smoke baseline là pass. CHUAN-HOA/private-farm-density-tests.json ghi danh sách. Coverage chỉ module private-farm-density.js:100% dòng,97.67% nhánh,100% hàm, bằng lệnh node --import ./backend/test/register.mjs --experimental-test-coverage --test --test-coverage-include=src/game/private-farm-density.js backend/test/private-farm-density.mjs. Không suy rộng tỷ lệ này cho World hoặc toàn repo.

Reviewer JavaScript duyệt policy1240 cùng viewport guard, không còn finding áp dụng. Wrangler4.162.0 dry-run exit0,5065.09KiB/gzip642.57KiB. CHUAN-HOA/private-farm-density-verification.json ghi metadata kiểm chứng; dry-run không phải deploy.

Browser local đi bộ bằng World.clickGround từ972/1038 đến344/1656, cách actor nguồn1499.908 đơn vị; không teleport. Có17 normal actor đổi vị trí, tất cả actor cũ vẫn giữ snapshot nguồn/HP. Victim template4 cấp36/hệ2 giữ HP908 từ1110; rời145 về53 rồi quay lại vẫn cùngUUID/HP, cursor được tái dùng và stream mới. Sau ordinary animation kill, server ghi một death grant và sinh generation2; alarm/claim lên40→41, armor:53 rơi đất rồi nhặt một món vào túi; replay không thêm tài sản. 0pageerror/0lifecycleerror.

Lượt browser này có0 elite: không dùng nó để khẳng định đã thử elite/boss trên browser. Ca giữ elite/boss có bằng chứng ở test Store/View/Lifecycle và suite boss riêng. Fixture STR1000/EXP sát mốc và seed được chọn có item chỉ nhằm quan sát cả tuyến thưởng/nhặt; không đổi bảng nguồn và không phải thống kê droprate. Tool khôi phục RNG, đóng browser/server3039, save.json không đổi.

Chạy lại bằng node --import ./backend/test/register.mjs tools/kiem/private-farm-density.mjs. CHUAN-HOA/private-farm-density-browser.json chứa đường đi,17 UUID đã dời, source victim/replacement và lỗi trình duyệt.

## Ảnh mới — tất cả là local

private-farm-density-before.png ghi bãi trước khi đi; private-farm-density-moved.png ghi khu vực mới sau đi bộ; private-farm-density-picked.png ghi đồ trong túi ở cấp41. Các ảnh pool/city/return/ground cùng prefix cũng thuộc lượt này. Tất cả nằm trong CHUAN-HOA. Sau mỗi phase tiếp theo tiếp tục chụp ảnh mới và nêu rõ local/candidate/staging; không dùng ảnh này thay cho edge readback.

## Còn phải hoàn thiện trước phát hành

Density phía client đã có retire/reposition trong phạm vi trên. Còn geometry/collision/range/cadence, server movement/travel/mode authorization và regression toàn38 map; paid root/child/DOT/trigger/aura/effect/resource producers; capability bootstrap, error/retry UI, AI, reconnect/multitab/deadlogin/revive và các hồi quy NPC chức năng/wildlife thành/sharedQC/native server trên candidate.

Final session cần merge đủ dependencies, kiểm candidate và parity rồi mới deploy một lần, đọc lại version/assets/API và chụp ảnh edge mới. Không bật privateV2 chỉ vì phase này xanh. Rollback không được xóa actor/seed/budget, bỏ reader mana/payment/potion/cast/outbox/ground/position hoặc chấp nhận client-authoritative HP/loot. Phase này không migrate/reset dữ liệu cloud và không mở thêm nhiệm vụ.
