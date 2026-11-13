# Phase E43 — chống gửi lặp lượt uống

Nhánh: `audit/online-economy-replay`. Base đã gồm snapshot nguồn `ea220a0` và bản sửa ngân sách combat dùng chung `6e70503`. Phase được kiểm trong worktree riêng; không đổi nhánh của các chat đang làm ở thư mục gốc. Không push/deploy, không sửa server1.

## Hành vi đã sửa

- Một lượt uống giữ tuple `[UID, số lượng, nonce máy chủ, sequence, CID]` qua pulse, sort, lỗi mạng và reload. Replay giữ nguyên túi; hai lượt uống thật hoặc hai tab vẫn tiêu đủ lượng hợp lệ.
- Máy chủ giữ tối đa8nonce/CID trong `srv.drinks`; cấp nonce mới qua endpoint đã xác thực và CAS/CID. Nonce đã bị thu hồi không được tái đăng ký; packet đời nhân vật cũ không tiêu đồ đời mới. Cursor và túi cùng transaction, bao gồm ground claim và marker thưởng.
- Client lưu intent trước dự đoán và giữ đến ACK. Pulse gửi30intent; mọi `Net.doItem` gửi hết tối đa256intent trước thao tác đổi chồng/UID. Khi reload, ACK canonical loại intent đã commit, còn intent chưa gửi được giữ trên nonce cũ còn hoạt động.
- Phản hồi muộn không được lùi admission revision hoặc cursor. Lỗi ghi ACK xuống bộ nhớ trình duyệt không trừ dự đoán hai lần; phục hồi khi ghi lại được. Phản hồi có refresh giao dịch lấy túi, HP/MP, ACK cùng snapshot và kiểm CID.
- Giữ helper xóa luck441 khi hồi sinh theo đối chiếu server1 `DoRevive -> ClearStateSkillEffect`; bảo toàn assertion hồi sinh đang có trong regression, không bỏ kiểm để làm xanh.

## Kiểm chứng

| Bộ | Kết quả |
|---|---|
| drink-replay.mjs | 12/12, gồm replay, concurrent, gap, CID, rollback, snapshot trade và40intent trước mergeUID |
| drink-queue.mjs | 13/13 và integration Net.doItem thật |
| drink-conservation.mjs | 15/15 |
| drink-replay-runtime.mjs | 5/5, HTTP/cookie/Worker/D1 thật cục bộ và workerd restart trên cùng dữ liệu đĩa |
| inventory-runtime.mjs | 12/12, gồm lỗi marker trộn uống/nhặt/thưởng và hai yêu cầu đồng thời |
| room-reward-runtime.mjs | 2/2 |
| drink-browser.py | 5/5 Chromium, mất phản hồi sau commit thật, reload, hai tab, lỗi lưu ACK |

Regression liên quan đã đạt: activity-atomic16, room-reward-atomic14, room-reward-budget, inventory-conservation26, warehouse-password11, durable-ground9, kho17, gioihan8, trade-assets13, trade-ui, trade-net, npchang13, phucduyen9, chuanhoa58, shared-combat-budget. Không cộng lần chạy lặp thành ca mới.

Review độc lập JS/TS và Python đã hoàn tất. Ba phát hiện ACK/snapshot client và một phát hiện dọn fixture được sửa và kiểm lại. Fixture chỉ nghe loopback8796; kiểm HTTP stop200 và listener đã nhả, xác nhận không còn tiến trình Node thuộc fixture. Script mới không thêm endpoint thử vào Worker production.

## Chạy lại

Từ `backend/test`, dùng Node hiện hỗ trợ `node:sqlite`:

```powershell
node --import ./register.mjs drink-replay.mjs
node --import ./register.mjs drink-queue.mjs
node --import ./register.mjs drink-conservation.mjs
node --import ./register.mjs drink-replay-runtime.mjs
node --import ./register.mjs inventory-runtime.mjs
python C:/Users/Admin/.agents/skills/webapp-testing/scripts/with_server.py --server "node --import ./register.mjs drink-browser-server.mjs" --port 8796 -- python drink-browser.py
```

Runtime tests cần Miniflare/esbuild; có thể đặt `AUDIT_TOOL_MODULES` vào thư mục node_modules đã cài. Bộ room-reward-runtime có `AUDIT_MINIFLARE`. Browser cần Python Playwright và Chromium. Hai metadata game sinh sẵn `assets/web/skill/skills.json` và `assets/web/map/map.json` được lưu để regression chuanhoa chạy lại được. Fixture replay/runtime riêng dùng schema khai báo, không tự chữa schema. Các media lớn vẫn thuộc kho asset hiện hữu.

`current-final-*.log` là kết quả mới. `drink-replay-before.log`, `drink-snapshot-before.log`, `current-pulse-replay-open.log` lưu lỗi trước sửa; probe OPEN cũ không phải security PASS. `phase-e43-source-after.csv` ghi fingerprint nguồn đã kiểm.

## Giới hạn còn mở

Web v2 cần client/server cùng phiên; gói uống cũ bị từ chối409 để giữ tài sản. Không nâng cấp production trong phase này. Browser fixture kiểm luồng/Net/Queue và dữ liệu thật, chưa kiểm đồ họa và toàn World của game.

E09 vẫn tái hiện ở fixture lvl30/map19: nhận195EXP dù không có hit evidence, xem `current-economy-probe.log`. Còn phải hoàn tất quyền xác nhận kill/combat, các writer cấp đồ legacy, đối soát dữ liệu cũ và balance/kinh tế dài hạn. Phase này không chứng minh sẵn sàng online toàn diện; goal vẫn active.
