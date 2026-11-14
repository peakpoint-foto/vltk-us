# Phase 0 — Kiểm kê tích hợp JX1 web, 14/11/2026

Trạng thái: kiểm kê tĩnh và bàn giao đã đọc đủ 5 session. Chưa nghiệm thu gameplay, tài sản hoặc tải. Hình kèm là hình phân tích từ bằng chứng, không phải screenshot game.

## Mốc và kho mã

- Kho ngoài `E:/ALL JX/NEWEST`: HEAD b810c57 lúc kiểm, chứa source/tài liệu tham chiếu. Không nhập lịch sử này vào kho web.
- Kho game `E:/ALL JX/NEWEST/WEB VERSION`: nhánh audit/sn-mcv-combat-budget. HEAD 573d7da là test RED về thoát ải, có thay đổi chưa commit đang do session quái xử lý.
- Bản nền tích hợp sạch: 444bf10 (checkpoint hồi sinh đã có báo cáo), do công cụ ứng dụng tạo tại `C:/Users/Admin/.codex/worktrees/jx1-final-integration/WEB VERSION`. Không lấy bản sửa chưa commit hoặc HEAD RED làm nền.
- Kho hai phiên bản là worktree của kho NGOÀI, source web nằm trong tiền tố `WEB VERSION/`, không có Git repo lồng tại đó. Chỉ xuất checkpoint web theo đúng phạm vi đường dẫn và đối chiếu dependency, không cherry-pick nguyên commit gốc.
- Stack xác nhận từ backend/wrangler.toml: JavaScript client, Cloudflare Worker, D1, Durable Object Phong, R2 assets. Source/runtime server1 là tham chiếu công thức, không phải backend web đang chạy.
- Không tìm thấy AGENTS.md trong hai cây web được rà bằng rg --files --hidden (loại .git/node_modules). Git ownership của các worktree C được xử lý bằng safe.directory theo lệnh, không đổi cấu hình global.

## Bảng nguồn và tích hợp

| Session phụ trách | Nhánh/checkpoint đã đọc | File/phạm vi ảnh hưởng | Đã có | Còn thiếu | Bằng chứng | Phụ thuộc | Cách tích hợp |
|---|---|---|---|---|---|---|---|
| Tạo prompt kiểm tra tính đồng nhất | codex/audit-phase143-20261114, 497b41a; đang phase145/146 | AUDIT_DONG_NHAT..., HANDOFF_AUDIT_SERVER1_MAP19.md, docs/audit/evidence | Giải mã pickup opcode90/12byte; 24 ca codec, phân biệt AddItemOnBody/pickup | Native pickup thật và đầy đủ RNG/drop/công thức chưa phủ | Lịch sử 4 lượt; báo cáo phase143/hand-off | Phiên đo native của session | Chỉ dùng kết luận đã chứng minh làm nguồn; không nhập instrumentation native vào Worker |
| Tạo prompt audit logic và kinh tế | audit/online-economy-replay; 60e24dd B27; HEAD kiểm kê 88cc5e3 RED, sau đó b3f895c | backend/src/pve-native-*, phong/pve-*, api/cho,giao dịch,NPC; src/game/main,net,windows | Composer EXP và nhiều receipt/giao dịch đã kiểm riêng | E09 vẫn cho 195 EXP +118 bạc khi không có actor/hit ở zone19; native damage/death consumer còn đang nối | E09-B27-LIVE-CALC-AWARD.md, lịch sử B26/B27 | Owner HP/death/recipient, durable settlement | Không nhập RED hoặc bật authority từng phần; chọn checkpoint giao dịch sau review dependency; giữ E09 mở |
| Brainstorming hai phiên bản game | codex/brainstorm-two-realms-design-20261114; e5c1683 lực chiến, 4a3e1a0 tuần; HEAD a3e5655 RED | WEB VERSION/backend/{realm,economy,pve-runs,gear-power}, api/power; src/game/world,main; power-page | CTC/PHLT, quota VA, weekly proof, lực chiến API/UI đã kiểm riêng | M0–M6 chưa đủ; dead actor thưởng/heartbeat hồi sinh VA đang RED; hình học/loot/VD | docs/mvp/progress.md; bàn giao 4 lượt; test:power/pve/weekly | Cross-repo prefix; schema/account economy và native rooms | Xuất chỉ web checkpoint có hash; lực chiến cần cả core e5c parent; không nhập nhánh mới nhất toàn bộ |
| Tiếp tục tài liệu khắc phục quái | audit/sn-mcv-combat-budget, 444bf10; 573d7da RED | nhip, revive, travel, vuotai, viemde; main/travel-queue; activity-exit WIP | Public/ferry/PH revive receipt/CAS và client retry đã kiểm riêng | VA/VD/TK, nhịp bãi cũ đến muộn, F26/caller matrix còn mở | HOI-SINH-GIAO-DICH-SERVER.md, lịch sử 2 lượt | Run identity, travel epoch, D1/DO result proof | Dùng 444bf10 làm nền sạch; đợi checkpoint khép kín activity-exit, không sao chép WIP |
| Hoàn thiện map web client | phase/server1-map-npc-drop; 0a8ecd5 mana UI; HEAD 7ce6305 RED | private-farm-store/casts/mana, drink; main/resource-sync; data NPC/map | Bounded paid cast, mana authoritative cơ bản, map entry giữ 0/fraction đã kiểm riêng | Thuốc theo tick đang WIP; geometry/adapter/aura/epoch và fullgame gates còn mở; PRIVATE_FARM_V2 chưa bật | HANDOFF-PRIVATE-FARM-WIP.md, HANDOFF-PRIVATE-MANA-WIP.md; lịch sử 2 lượt | D1 prepaid -> DO command -> outbox; tài nguyên và client stream | Không bật feature gate; nhập chuỗi dependency đã kiểm, không chỉ UI hoặc payment helper |

Tất cả 5 session active lúc đọc. Số bài test trên đây thuộc bàn giao của từng nhánh, KHÔNG cộng thành test bản tích hợp.

## Ba ưu tiên Trúc Kiếm Hành — xác minh lại source

1. A: backend/src/api/lichhd.js thực sự trả `{ds,homNay:{},ngay,luc}`; huongdan.js đọc L.t, L.toi và x.gio dạng mảng trong khi lich.js xuất chuỗi gio. Cần sửa hợp đồng, đọc quota thực và dùng gate từ cùng authority của API tham gia; không chỉ alias trường.
2. B: sonhap.js đã giữ Task1000/1065/1066 và thoại/phần thưởng; nhiemVuDs() chưa thêm Task1000. Chuỗi có bước420 tự ghi phần túi thư đang hoàn thiện. HUD phải dẫn đúng bước và hiển thị hạn chế này; không tạo thưởng/chuỗi thứ hai.
3. C: auto.js/world.js đã có xử lý. Cần đọc nguyên nhân thực trước khi thêm thông tin, dùng sự kiện hiện có và phân biệt dự đoán client/ACK server. Không tạo bộ tính combat thứ hai.

## Chủ sở hữu và điểm nối cần chốt

| Trạng thái | Quyền quyết định | Bản tích hợp hiện tại |
|---|---|---|
| Save, ngân lượng, vật phẩm, Task1000 | Worker/D1, CAS + receipt theo từng handler | Chưa kiểm toàn bộ trên candidate |
| Shared/private actor HP, hit, death | DO/authority tương ứng; client chỉ dự đoán | Các nhánh đang có mô hình khác nhau, chưa hợp nhất |
| Mana đã quản lý | D1 ledger privateMana, client revision/CID | Chỉ có trên nhánh map; producer thuốc/rest còn mở |
| Cross D1/DO | Prepay receipt + command identity + durable outbox/recovery | Không có giao dịch nguyên tử xuyên hai hệ; prepaid bị từ chối sau trả tiền còn là hạn chế |
| Realm Xu/weekly/quota | Realm policy và D1 account ledger | Chỉ có trên nhánh hai phiên bản; cấm đường đổi Xu PHLT cần kiểm mọi caller |

## Phạm vi và điều kiện tiếp tục

- Phase1: manifest clean base; chọn nhóm import theo phụ thuộc và kiểm phạm vi/collision. Mỗi nhóm phải có diff, test và review trên candidate. Dừng nhập phần đang RED, tiếp tục A/B/C độc lập khi hợp đồng không phụ thuộc phần đó.
- Phase2: ca kill không actor phải từ chối, resource/cooldown/hit/death/award/save/relogin cùng một lần; replay, CID/slot, lost ACK, cạnh tranh và restart. E09/F26 là gate, không lấp bằng mô tả.
- Phase3: A quota/day/week/reload/lost response/both realms; B Task1000 readonly HUD + tân thủ thực; C actual causes desktop/mobile. Ảnh phải từ candidate.
- Phase4: browser thật nhiều account/tab/mất mạng/session/restart trên cùng artifact; không lấy test nhánh thay thế.
- Phase5: local owned environment, 50/100/150/200 active authenticated gameplay; đo nhịp thực/p50/p95/p99/error/queue/storage và giới hạn CPU/cost có thể quan sát. Không suy edge từ local. Soak/backup/restore còn chưa chạy.
- Phase6: chỉ có thể chốt phát hành sau khi gate trên hết mở; giữ schema/receipt khi rollback, không deploy production.

## Backlog ngoài phạm vi

Lệnh mua, đấu giá, game cờ, hoạt động phụ mới và khinh công trên cây giữ backlog. Tái sử dụng auto, lọc xanh, tooltip so sánh, gom túi, map/pathfinding, lịch, Sơ nhập, ủy thác UI, đồ họa thấp, mộc nhân/DPS và lực chiến.

## Giới hạn và quyết định hiện tại

Phase0 đủ để bắt đầu bản nền tích hợp và ưu tiên sửa nối độc lập. Chưa đủ điều kiện nhập toàn nhánh, chạy tải chứng nhận, mở thử hoặc phát hành. Chưa có screenshot game từ candidate và chưa có số đo tải; hình phase0 chỉ biểu diễn các dữ kiện đã đọc. Không production deploy, không sửa hoặc dừng session khác.
