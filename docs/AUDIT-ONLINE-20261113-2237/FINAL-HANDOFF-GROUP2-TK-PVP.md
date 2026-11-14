# FINAL HAND-OFF nhóm 2 — checkpoint TK PvP bền vững

Ngày 14/11/2026, giờ Bangkok. GREEN **trong phạm vi checkpoint dưới đây**, chưa deploy, chưa xác minh edge. Goal tổng vẫn active. Luồng final giữ quyền triển khai staging; chat này không ghi remote. Không mở phase mới trước đợt bàn giao này.

## 1. Mã cần nhận

- Code: **`2b4f07c7605a66a79bad0014a807eb1ca7eac04f`** — `fix(tongkim): persist PvP health death and replay-safe match credits`.
- Nhánh hiện hữu: `audit/sn-mcv-combat-budget`. Nhánh riêng đã được tạo trong các phase trước, không đổi nhánh chia sẻ khi đang có luồng khác làm việc.
- Parent thực tế: `dde08f472c9d1bb99ccc600a55f6c2d4af0940d6`. Đây là commit RED của luồng nội dung, **không phải dependency của checkpoint TK**. Không nhập parent, khoảng commit hoặc toàn bộ HEAD chỉ vì code TK nằm sau nó.
- Dependency chức năng cuối: `54b50a4eabf8374dc488ade5752a8aa6e968ccc4` (actor), trước đó `88cbd0c4193756837b1acc7068e34230ed254ea0` (signed revive). Candidate đã có e101 dưới SHA f30c6bd theo đầu mối final; kiểm patch tương đương trước khi nhận, tránh nhập trùng.
- Sau khi đã có chuỗi GREEN trước: cherry-pick **đúng `2b4f07c7605a66a79bad0014a807eb1ca7eac04f`**, giải quyết xung đột có kiểm tra rồi chạy lại trên candidate. Không cherry-pick range.

Nếu candidate chưa có các dependency nhóm 2 sau e101, thứ tự explicit là:

1. `017c08e0ff8a60d940a1eb9f9f7bea0bc7cb371a` — RED entry dùng cùng các fix kế tiếp.
2. `af509a955edb61b6a4a5c78b49e86fdf2f7a56cd` — server signed entry.
3. `b5d1c4c57be892caf8572ede3cf486905e0c3a18` — client signed entry.
4. `f8fbb07b43cebf4749ed96bbcc3a3bc645ac3f86` — đóng unsigned aliases.
5. `694a76cabfdbb01444d2363b75882744408b29c5` — orphan recovery.
6. `21d56ba861c3f5465489440e886717343a1217ac` — TK relay admission.
7. `88cbd0c4193756837b1acc7068e34230ed254ea0` — TK signed revive.
8. `54b50a4eabf8374dc488ade5752a8aa6e968ccc4` — TK actor.
9. `2b4f07c7605a66a79bad0014a807eb1ca7eac04f` — checkpoint hiện tại.

Manifest các phase trước: [HANDOFF-GROUP2-GREEN-AFTER-E101.md](HANDOFF-GROUP2-GREEN-AFTER-E101.md). Mỗi patch cần được kiểm trên candidate, không mặc định toàn bộ source tree lịch sử là GREEN.

## 2. Hành vi đã hoàn tất

Đòn `tkn` người chơi → người chơi đọc lại hai nhân vật D1, phe, CID và đời nhân vật. Chỉ số/chiêu lấy từ snapshot server. Hai hàng nhân vật, máu/death token, cursor chống lặp và điểm hạ gục/bảng thành tích dùng một D1 batch có CAS và guard trận/phe. Ghi bảng thành tích lỗi thì toàn bộ tác động rollback. Hồi sinh thắng trước làm đòn từ đời cũ bị loại.

Client gửi registered stream + sequence đã lưu trước khi gửi, frame nguồn và CID/epoch đích; không tự đặt lại sequence khi storage hỏng. Gửi lại đúng đòn đã ghi chỉ trả snapshot hiện tại, không trừ máu/cộng điểm/status thêm. Snapshot xác nhận sửa HP trực tiếp, tránh áp dụng hấp thu/sát thương lần thứ hai hoặc phát thêm phạt tử vong. `healthStamp` ngăn nhịp HP cũ ghi đè đòn vừa commit, kể cả nhịp đã bắt đầu trước đòn và phải retry CAS.

Điểm định kỳ dùng receipt UUID và delta nguyên tử; khi đã commit nhưng mất ACK, retry đọc receipt rồi cập nhật baseline RAM một lần. Đóng trận đợi đối soát pending/delta, chỉ ghi trạng thái và winner, sau đó đọc điểm D1; không ghi đè điểm hạ gục bằng tổng RAM cũ. Match ID và token được giữ xuyên await để finisher cũ không đóng hoặc sửa trạng thái của trận mới. HTTP close aliases chỉ admin (hoặc fixture TEST_MODE) và dùng score CAS.

Kiểm giao diện thật còn tìm được vòng `tkMo → tkVao → tkMo` làm client chạm giới hạn tin và bị đóng socket. Worker client nay không echo join cho thông báo phòng lặp; server tự nhập phòng tại authenticated vao, tick vẫn có đường xin lại khi thiếu trạng thái. Gateway giữ cơ chế riêng hiện hữu.

## 3. Phạm vi file code — đúng 29 file

Server/schema:

- `backend/schema.sql`, `backend/staging-migrations/0020_tk_score_writes.sql`.
- `backend/src/health-state.js`, `tongkim-pvp.js`, `tongkim-score.js`, `tongkim-actor.js`, `character-state-view.js`, `revive-state.js`.
- `backend/src/api/nhip.js`, `api/tongkim.js`, `phong/index.js`, `phong/tongkim.js`.

Client:

- `src/game/main.js`, `canonical-health.js`, `tk-attack.js`, `tkbot.js`, `tongkim.js`.

Tests:

- `backend/test/tk-pvp-fixture.mjs`, `tk-pvp-durable.mjs`, `tk-pvp-client.mjs`, `tk-score-schema.mjs`, `tk-pvp-browser.py`.
- `backend/test/tk-actor.mjs`, `tk-actor-client.mjs`, `tongkim-hit-admission.mjs`, `tongkim.mjs`, `tongkim-runtime.mjs`, `revive-runtime.mjs`, `travel-game-server.mjs`.

Hunk `luckyIcon` của luồng khác trong Main được giữ nguyên worktree và loại khỏi index/commit TK. Portal/wiki/CMS/asset-version/wrangler và các file chưa theo dõi không thuộc commit này. Dùng `git show --stat 2b4f07c` để đối chiếu, không `git add -A`.

## 4. Migration và cutover

**Áp dụng migration `0020_tk_score_writes.sql` trước khi bật worker mới.** Đây là bảng receipt cộng điểm định kỳ, FK tới `tk_tran`, index `(tran_id,luc)`. Migration additive, chạy lại không xóa receipt; không DDL tự chữa trong runtime. Kiểm schema/columns/index/FK trên DB đích và giữ snapshot/backup trước cutover. Chưa chạy migration remote trong chat này.

Triển khai Worker và client cùng thế hệ. Client cũ thiếu ticket/frame sẽ bị từ chối; client mới cần server hiểu packet mới. Kiểm cache/Assets và source hash trên edge sau cutover. Không reset `srv.tkAttack`, `srv.tkHealth`, travel/drink stream hoặc receipt chỉ để client cũ hoạt động.

Receipt định kỳ còn được giữ khi một delta có thể retry. Chưa có retention job; không truncate khi deploy. Đã có regression migration hai lần, cấu trúc tương đương fresh schema, UUID unique, delta dương/nguyên và FK hợp lệ.

## 5. Bằng chứng kiểm chứng

Bản kiểm cuối được export từ index đã lọc hunk Main của luồng khác tại `E:/ALL JX/NEWEST/.audit-release/combat-2825d01`. Không deploy hoặc test trực tiếp trên staging. Node v25.9.0; công cụ local esbuild/Miniflare qua:

```powershell
$env:AUDIT_TOOL_MODULES='C:/Users/Admin/AppData/Local/npm-cache/_npx/d77349f55c2be1c0/node_modules'
$env:TEMP='E:/ALL JX/NEWEST/.audit-release/tmp'
$env:TMP=$env:TEMP
node --import ./backend/test/register.mjs backend/test/tk-pvp-durable.mjs
```

Cùng command dạng trên cho từng suite: durable PvP **22**, PvP client **6**, schema migration **1**, actor **14**, actor client **6**, relay admission **13**, TK regression **11**, TK revive **8**, TK revive client **5**, revive client contract **PASS**, socket snapshot **7**, WS security **6** — tất cả exit0 trên export cuối. Các log focused được lưu `evidence-tk-pvp/pvp-final-*.log`.

Native:

```powershell
node --import ./backend/test/register.mjs backend/test/tongkim-runtime.mjs
node --import ./backend/test/register.mjs backend/test/revive-runtime.mjs
```

Lần cuối trên export: TK native **10 PASS**, revive native **9 PASS**, exit0. Bao gồm HTTP auth/D1 thật, hai WS, invalid terminal join FIFO, exact replay, signed revive và Worker restart trên cùng persisted disk. Cố ý trigger rollback in ra `native revive rollback` rồi test xác nhận dữ liệu không đổi; đây là fault injection dự kiến. PvP lethal HP/death/ranking/cursor sống qua restart và replay readonly.

Browser thật:

```powershell
$env:AUDIT_REVIVE_FIXTURE='tk-pvp'
node --import ./backend/test/register.mjs backend/test/travel-game-server.mjs
# Dùng đúng URL READY của fixture vừa mở:
python backend/test/tk-pvp-browser.py http://127.0.0.1:PORT/
```

**PASS trên export cuối**. Main/World/Net thật của nạn nhân, tài khoản nguồn khác thật qua WS authenticated, registered attack stream. Fixture local chuẩn bị dữ liệu sức đánh cho ca kết liễu; không phải quyền sửa chỉ số của người dùng production, không chứng minh range/cast.

Kiểm đòn thường giảm HP theo server thay vì số `v=1`; canonical UI/D1 trùng nhau; nhịp thiếu stamp không heal ngược; lethal tạo đúng một ha/chet; replay lúc chết và sau hồi sinh không tác động lần hai. Mỗi replay đợi terminal FIFO barrier của nguồn, kiểm HTTP200 và cursor bền khớp sequence trước khi đọc trạng thái. Không dùng ngủ250ms làm bằng chứng.

Đợi timer hồi sinh thật, server commit rồi chặn ACK200 để giả lập mất phản hồi: giao diện giữ corpse/pending; reload replay cùng receipt, về đúng doanh phe, HP/MP và z/x/y trùng D1, clear441/death, epoch tăng đúng một. Cả hai phiên socket được lưu và không có close1008/1011. Browser pageerror rỗng. Fixture đã nhận stop và native runtimes dispose; không để listener test phục vụ từ chat này.

### Hash của build đã kiểm

| Thành phần | SHA-256 |
|---|---|
| Worker bundle | `7eb929517149f9f9cf5743f6633a865c79e8fafc4b46f0d6cedcbecf1867d4b0` |
| Main export | `18c71c9e36b3dda1740601efe4c1426b393d169723e8a42e14f079f3008aabdf` |
| TongKim | `e27502c89eb6912d440253a5b3d34754c6e468c90b2f4c70ce638e960caec9ac` |
| tkbot | `51fe0f3fb7e13c9ae12efde84a1f4312fddf221bbc96105fd893e79bc0238811` |
| tk-attack | `b1580e74206ab819f75c9dea60b7c598fc2518b8550ea4a9a9d8d0b91f9fd528` |
| canonical-health | `e62bcaf90d171d63951fa7e7447d88b299d8eaf9af9034948b96d38cb48660ad` |

Hash này nhận diện export đã kiểm, không hứa candidate sau cherry-pick sẽ cùng Worker hash khi nền portal khác. Final phải build/test/hash lại candidate và lưu kết quả edge của chính candidate đó. Lượt browser worktree đầu có Main89d0148b chứa hunk ngoại lai; **không dùng lượt đó làm bằng chứng bàn giao**, ảnh/JSON cuối lấy từ export Main18c71c9e.

### Ảnh thật cùng lần browser cuối

- [Trúng đòn](evidence-tk-pvp/tk-pvp-hit.png).
- [Tử vong, HP0](evidence-tk-pvp/tk-pvp-death.png).
- [Server hồi sinh nhưng mất ACK, UI giữ corpse](evidence-tk-pvp/tk-pvp-unknown.png).
- [Reload xác nhận hồi sinh](evidence-tk-pvp/tk-pvp-revived.png).
- [Snapshot/packet/assertions JSON](evidence-tk-pvp/tk-pvp-browser.json).

Ảnh là game loopback thật, không phải staging. HUD room ha/chet/điểm legacy không thay thế bảng thành tích D1; dùng assertions/ranks trong JSON để kiểm đúng một lần. Legacy bot có thể phát tin RAM hạ gục; đây là giới hạn nguồn sát thương chưa thống nhất ở mục dưới.

## 6. Review

Reviewer JS đã kiểm pair-CAS/cursor/lostACK/closure/client và delta sửa join loop; không còn finding chặn trong phạm vi. Reviewer SQL xác nhận stable receipt, additive batch, score CAS, pin match/token và drain pending; không còn actionable finding. Reviewer Python xác nhận barrier200/cursor và ghi sự kiện socket qua cả reload; hai finding kiểm thử đã sửa và rerun browser cuối đạt.

## 7. Rollback và phần còn mở

Giữ schema receipt và toàn bộ cursor/epoch/death đã ghi. Không xóa bảng/JSON, không phục hồi snapshot cũ lên DB đang có tiến trình mới. Nếu edge smoke fail, đầu mối final chặn truy cập trận bằng quy trình bảo trì hiện hữu, đối soát active match và pending receipts, rồi dùng cặp worker/client tương thích đã kiểm hoặc roll forward fix. Revert source2b riêng không chứng minh tương thích dữ liệu và không được coi là kế hoạch rollback tự động an toàn. Cần xác minh trên staging thuộc final trước mở lại. Chưa có rollback drill remote của checkpoint này.

**Chưa đạt full server-authoritative combat**: chỉ player→player base-hit `tkn` mới dùng HP/death/cursor/kill score bền. Bot/NPC/DoT/heal vẫn có đường legacy; HP RAM2m riêng, status/crit khai từ client, cast/MP/cooldown/range/AI ledger chưa thống nhất. Client có stamp hiện tại vẫn dùng giới hạn HP report legacy; stamp chỉ chặn báo cáo cũ, không chứng minh heal hợp lệ. Bot/NPC score delta chưa có outbox bền qua crash trước lúc save; retirement pending cũ và retention vẫn cần vận hành. HTTP payout sau close còn nhiều bước, chưa có bảo đảm thưởng exactly-once toàn trận.

Raw TK run/entry/exit/traps và đường vòng rời bãi chưa đóng đủ; timer8s chưa là bảo đảm toàn game. Không dựa vào test này để tuyên bố tầm đánh hợp lệ: nguồn/đích fixture ở doanh, range là gate còn mở. HUD bảng ha/chet và mô hình corpse legacy cần đồng bộ riêng.

Tải mục tiêu100người ×60vòng1Hz chưa đạt: mốc cuối trước checkpoint này **failed11vòng/65.63s**; không hạ mục tiêu, không suy diễn từ focused tests. Assets/edge/cache, soak đúng candidate cuối, restore drill và các gate phát hành khác vẫn mở. Không tự đánh dấu goal complete.

Bước tiếp theo sau bàn giao: final nhận explicit patch/migration, kiểm candidate/edge theo quyền sở hữu; nhóm2 tiếp tục mô hình nguồn sát thương thống nhất và signed TK lifecycle trong phiên có đủ ngân sách. Không bắt đầu thêm trong đợt chốt này.

## 8. Bổ sung kiểm ghép sau bàn giao

Đã kiểm đúng9patch trên bản sao commit final620eb97, không sửa worktree/index/branch final: tree `d2f4c4069a975ddd8e9f791b0f4909a50fcb7f2b`, Worker `aef54413e10bca31d0130a8c4507574b5c79317729be76f5c8bd3e48f08f2678`. 15focused +4native/QA exit0; gate QA và `/ws` của final còn hiệu lực. Chi tiết/ảnh bảng đo/log tại [KIEM-GHEP-GROUP2-TREN-FINAL-620EB97.md](KIEM-GHEP-GROUP2-TREN-FINAL-620EB97.md). Đây là composite export local chưa nhập nhánh final, chưa kiểm actualMain browser/edge/tải100; không thay thế ảnh gameplay nguồn hoặc quyền staging của final.

## 9. Điểm dừng bàn giao và WIP mới

Theo phương án chốt ngân sách đã duyệt, đã ngừng kiểm mới và lưu phần chuẩn bị browser composite riêng tại [WIP-BROWSER-COMPOSITE-20261114/README.md](WIP-BROWSER-COMPOSITE-20261114/README.md). Nhánh `codex/wip-tk-composite-browser-20261114`, commit **5c38a1973722ec28605a2091951990802156a2e2**, chỉ là driver test **chưa chạy/chưa GREEN**; không nhập vào deployment. Copy assets local đã bị dừng và export có marker không dùng nghiệm thu. Có patch/fullfile/hash/nextstep để tiếp tục trên cloud hoặc phiên sau. Không có deploy hay ảnh browser mới; goal chưa complete, tạm dừng sau hand-off.
