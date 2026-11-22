# Bàn giao thủ lĩnh bãi luyện qua main lifecycle

Ngày14/11/2026. Code checkpoint0a0410a18c310c8dc630c891e049f3a3116611e0, nhánh phase/server1-map-npc-drop trong E:/ALL JX/NEWEST/.codex-worktrees/server1-map-npc-drop. Phase nối producer thủ lĩnh có sẵn trên server vào client opt-in; chưa mở privateV2 cho người chơi.

## Trạng thái và dependency

Đã commit mã, test và ảnh local.98 script hiện có đạt,46 lịch sử thiếu,0 failed. Nhóm3 chưa nhập candidate/deploy checkpoint này và chưa có edge proof mới. PRIVATE_FARM_V2 vẫn absent/off, main không tự tạo controller. Session final01a1da56-27f9-7333-877f-d9dd7fc4dbe3 chịu một luồng tích hợp/deploy staging chung.

Manifest CHUAN-HOA/group3-dependencies.json chứa96 commit sau base f60db042dbb107ee3125d8e56089c7a8d9e11c81, delta200 file đến code checkpoint. Tài liệu/manifest là commit bàn giao kế tiếp. Lấy đủ ancestry theo HANDOFF-GROUP3-INTEGRATION.md; không cherry-pick riêng helper hoặc dòng tick. Các sửa NPC chức năng, Dã Tẩu, revival, training guide/native levels/drop, mana/cast/payment, durable reward/epoch/view/lifecycle/density vẫn là dependency.

## Thay đổi trong phase

src/game/private-farm-density.js bổ sung kế hoạch boss x/y từ snapshot server: bossEvery phải là số nguyên dương an toàn, bossCredit nguyên an toàn đạt ngưỡng và không có boss sống trong actors. Boss được dành spot hợp lệ trước các slot normal còn trống. Cùng các giới hạn620/spacing/bounds/walkability/clear của planner; không có chỗ thì không gửi boss intent và không tiêu credit. Actor đang sống vẫn được bảo vệ bởi viewport/target/aggro/attack/elite/boss như phase density trước.

Return shape vẫn có spawn/retire, thêm boss:{x,y} khi tìm được chỗ. Không có tpl/level/series/HP/drop/credit từ client. src/game/private-farm-lifecycle.js nay gửi command khi có normal spawn hoặc boss, nên full normal pool vẫn sinh được boss-only. Transport giữ pending packet/stream/seq khi mất ACK; server replay không sinh lại UUID hoặc trừ credit lần nữa. View hiện có nhận boss đúng slotcapacity, roleboss1 và HP nguồn.

Không đổi server schema, boss catalog, public API hay flag. Server vẫn kiểm credit và quyết định identity/role/native level-series/drop/Treasure/HP; client planner không tạo authority. Counter250, roster boss và native baseHP×6 là chính sách encounter của bản web hiện có, không phải mô phỏng lịch spawn boss native. Catalog cũ đã có ngoại lệ fixed-map140/31 do thiếu combat placement; phase này không thay dữ liệu đó.

Boss sống không bị retire/reposition và không biến mất khi rời map. Đổi stream/World tái dùng actor trong kho máy chủ, giữ woundedHP/source và không gửi birth intent mới. Kill normal khi boss còn sống không bank lượt cho con tiếp theo; boss chết cần kiếm lại credit. Các quy tắc này ở server, không dựa bộ đếm kills của World.

## Kiểm chứng

RED06a7563 quan sát planner dùng spot duy nhất cho normal và thiếu boss request. Sau sửa, private-farm-boss-client kiểm unearned249/earned250, malformed counters, boss sống, boss-first ở vùng hẹp, không có spot và boss-only. Fixture dùng Store/View/Lifecycle thật: một normal death hợp lệ đưa249→250, mất phản hồi sau birth commit, retry packet giống hệt, một boss duy nhất, giữ source/HP qua travel, no banking khi sống và no immediate respawn khi chết. Một fixture bị chặn walkability giữ đủ credit rồi sinh boss khi mở được chỗ.

Test private-farm-boss hiện có tiếp tục kiểm đủ250 deaths để kiếm boss và kiếm lại,38 source bosses/21 template overlaps, source drops kể cả zero-roll, sourceHP/role/slot40, replay/lostcommit/backpressure/cold/retire/receipt/daily semantics. Không dùng test client nhỏ thay cho các bất biến server đó.

98available/46missing/0failed theo CHUAN-HOA/private-boss-client-tests.json; không tính missing hoặc phong/smoke baseline là pass. Reviewer JavaScript không còn finding áp dụng. Coverage transcript private-boss-client-coverage.txt: density/lifecycle đều100% dòng và hàm, nhánh98.33%/89.53%; chỉ hai module này, không toàn repo. Wrangler4.162.0 dry-run exit0,5065.09KiB/gzip642.57KiB; metadata ở private-boss-client-verification.json. Dry-run không phải deploy.

## Browser và ảnh mới — LOCAL

Tool tools/kiem/private-boss-client.mjs chạy game thật với Worker/D1/DO in-memory riêng, dùng main lifecycle. Fixture chỉ seed249 prior credit; browser không thực hiện249 kills đầu. Sau đó World.clickMob/animation hạ một normal thật đưa credit đến250 và main tự gửi đúng một birth packet chỉ chứa tọa độ. Hồ ly template9, level39/hệ2, slot40 có HP7290. Một ordinary intent xác nhận trên máy chủ làm HP7088; đi145→53→145 giữ nguyên UUID, source,7088HP và vị trí, stream mới/cursor cũ, không birth trùng.

Nhân vật tiếp tục đánh animation đầy đủ từ7088HP đến chết, không sửa HP boss trong browser. Server có đúng hai death grants (normal và boss), boss grant2809EXP. Alarm/claim nâng cấp40→41; source armor:53 trên đất được đối chiếu g=pve:bossGrantId:0, rồi World.clickDrop đưa một món vào túi. Alarm/claim replay không thêm EXP, gold hoặc vật phẩm; boss không tự sinh ngay lần nữa.0pageerror/0lifecycleerror, save.json không đổi, tool đóng server3039/browser và khôi phục RNG.

STR1000/EXP gần mốc và seed được chọn có item chỉ là dữ liệu thử để quan sát cả tuyến. Không sửa catalog hoặc tài khoản thật và không dùng selected seed để khẳng định thống kê droprate. Browser JSON private-boss-client-browser.json ghi role/source/HP/streams/grant/item; tổng tin thưởng trong ảnh còn gồm normal grant, không nhầm tổng này với2809EXP của riêng boss.

Chạy: node --import ./backend/test/register.mjs tools/kiem/private-boss-client.mjs. Ảnh trong CHUAN-HOA: private-boss-client-born.png (7290HP), private-boss-client-return.png (7088HP sau travel), private-boss-client-city.png, private-boss-client-dead.png, private-boss-client-ground.png và private-boss-client-picked.png. Tất cả là ảnh LOCAL mới, không thay cho ảnh candidate hoặc edge sau deploy. Sau mỗi phase tiếp tục báo kèm ảnh mới và ghi môi trường.

## Điều kiện còn lại trước rollout

Paid root/child/DOT/trigger/aura/effect/resource producers, server geometry/range/cadence/movement/travel/mode authorization, capability bootstrap/error-retry UI, AI/reconnect/multitab/deadlogin/revive và hồi quy toàn38 maps/city wildlife/NPC chức năng/sharedQC/native server trên candidate vẫn cần hoàn thiện. Không mở thêm questchain; goal tổng giữ nguyên và active.

Final session merge đầy đủ dependency, xử lý xung đột theo ngữ nghĩa, kiểm candidate/parity rồi mới deploy một lần. Đọc lại version/assets/API và chụp ảnh edge thật. Rollback không được bỏ reader payment/mana/potion/cast/outbox/ground/roomreward/position, reset boss credit/UUID/budget hoặc tạo lại actor để reroll. Không migrate/reset dữ liệu cloud trong phase này.
