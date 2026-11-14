# F26 — checkpoint thoát ải và hồi sinh VA/VD

Sau client revive444bf10 và RED573d7da. Đây là một checkpoint trong F26, không phải hoàn tất goal. Staging vẫn do luồng khác phụ trách; không push/deploy ở checkpoint này.

## Thay đổi đã kiểm chứng

`/travel` hỗ trợ `activity-exit` cho người sống và `revive` cho corpse VA/VD. `revive-info` trả opaque activity token chỉ đọc; intent mang activity/run cùng CID, registered stream, seq, source zone/epoch; revive còn cần death token. Public/ferry/PH fingerprint cũ được giữ khi không có activity fields, để packet pending của checkpoint trước tiếp tục replay được.

VA entry cấp UUID cho run mới; legacy VA/VD thiếu UUID dùng SHA256 của CID và record có kiểm cấu trúc. Không ghi token từ client vào run. VA không cho entry đè lên run đang có, kể cả completed chưa settle; cả VA và VD không cho corpse mở run mới thay cho hồi sinh. VA entry/progress dùng CID/version CAS và response frame. Handler exit/death cũ của `/vuot-ai`, `/viem-de` đã bỏ, thay bằng alias vào cùng giao dịch; alias unsigned bị từ chối.

`activity-exit.js` chỉ lập kế hoạch. Caller ghép close run, count, resource/reward, health/clear state nếu revive, position/epoch, receipt và history trong cùng batch/CAS. VA giữ công thức completion reward hiện có từ D1 ket; nay không còn lưu nhân vật trước rồi ghi lịch sử sau. VD death không hỏi phòng và không trả thưởng như trước; healthy exit hỏi đúng DO owner UID/slot/CID/raw run/phong, giữ nguyên run khi không liên lạc được, thiếu hoặc sai kết quả. Healthy exit không hồi máu hoặc clear441; revive theo Web10% stats và clear441 một lần. Replay trả trạng thái hiện tại, không phát lại reward message hay settle lần hai; receiptA không đóng hoặc heal runB.

Main deathBox, VA manual/auto exit và ViemDe.goi đều dùng durable adapter. Sau canonical pulse mới lấy run/death info; so source zone/epoch đã chụp trước flush để không chọn nhầm run mới. Lưu packet trước gửi và giữ nguyên khi unknown. Info đọc không được dùng làm ACK của mutation mới. Tick autoexit không chạy trên corpse; completed VA còn tồn tại được dựng lại để settle. Stale response bị CharacterView từ chối thì consumer không tiếp tục goto.

## Cuộc đua phát hiện bằng browser

Browser từng thấy World480 trong khi D1 bị nhịp cũ53 ghi lại sau HTTP entry. `activity-stale-pulse.mjs` tái hiện độc lập cả VA/VD: actual API entry rồi old-world pulse từng trả200 và làm mất landing. Nhip hiện chặn trước health/source/reward/presence khi requested zone là VA/VD khác bãi D1, hoặc nguồn là VA/VD còn run và client yêu cầu sang bãi khác. Strict đã qua và browser mới không còn lỗi này.

Đây là guard có phạm vi rõ ràng, **chưa khóa raw zone change toàn game**. Legacy orphan ở bãi VA/VD không còn dang chưa có signed recovery đầy đủ; outbound legacy đó, public/TK và ma trận caller còn phải hoàn tất trước guard cuối. Entry hiện vẫn là API entry có run/CAS, chưa dùng shared durable entry intent; cần kiểm/bổ sung barrier flush pending combat và entry lost-ACK/run-A replay ở bước kế tiếp, không suy việc exit đã xong thành entry đã được chứng minh toàn bộ.

## Bằng chứng và cách chạy

Clean export từ Git index: `E:/ALL JX/NEWEST/.audit-release/combat-2825d01`. Worker SHA256 `f009458939dcf59d48832cd1abc94e00cd1329f5a5c3b96225286755cfc8b045`.

| Kiểm tra | Kết quả / phạm vi |
| --- | --- |
| activity-travel.mjs | 11 nhóm: revive/healthy exit, resources/history, alias, legacy, rollback, run A/B, alive/dead, UUID/entry |
| activity-client.mjs | durable packet/health ACK/reload và actual consumer contract |
| activity-stale-pulse.mjs | actual VA/VD entry không bị old-world pulse undo |
| activity-atomic.mjs | 16 nhóm, giữ các invariant cũ về reward/run/CID/teammate/concurrency/rollback |
| server-transfer.mjs | 13 nhóm; fixture death nay có source, marker và server-issued stream hợp lệ |
| vuotai.mjs / viemde.mjs | 5 / 13 nhóm hồi quy; tests tiến độ VA hiện có không được coi là proof combat authority |
| revive-api / revive-authority | 10 / 6 nhóm; probe raw private zone giờ bị từ chối trước health |
| activity-travel-runtime.mjs | 5 nhóm full Worker HTTP/auth/D1: cross-alias duplicate, persisted workerd restart, rollback, runA/B, actual authenticated VD WS admission, old-room exclusion, corpse exit, CID/account |
| activity-runtime / activity-schema-runtime | 2 / 4 nhóm native transaction và declared fresh schema |
| inventory / presence / travel native | 12 / 3 / 4 nhóm hồi quy, cùng Worker hash |
| activity-game-browser.py va,vd | actual entry consumer, reload corpse, real death-dialog click,200 then lost ACK,3 stable intervals,reload; new UUID run and healthy exit with second lostACK/reload; exactly2 histories and no extra resource/health grant |

Node tests: `node --import ./backend/test/register.mjs backend/test/<name>.mjs`. Native cần `AUDIT_TOOL_MODULES=C:/Users/Admin/AppData/Local/npm-cache/_npx/d77349f55c2be1c0/node_modules`, TEMP/TMP trong `.audit-release/tmp`. Python Playwright dùng Chromium headless. Fixture server: đặt `AUDIT_REVIVE_FIXTURE=va` hoặc `vd`, chạy `travel-game-server.mjs` trên export, dùng URL READY cho `python backend/test/activity-game-browser.py <url> va|vd`. Tất cả chỉ loopback; fixture mark death trực tiếp trong D1, **không chứng minh nguồn sát thương hoặc thực chiến gây chết**. VD healthy exit test native có socket thật với room admission; browser entry dùng consumer hiện có, không phải click đủ hội thoại NPC entry. Không nhận là đã soak30phút hoặc đã qua mọi nhánh autoexit.

Nguồn HTTP browser khớp byte Git index:

| File | SHA256 |
| --- | --- |
| src/game/main.js | 6a42b3c48f4dd1b291ee9895c460f78ffc12f1c57a108bdf6c4d7c028da86dc4 |
| src/game/travel-queue.js | f6bb8be12edf7007aff41ed9be418bf8007a7dad52149f18017a196a522fd4c5 |
| src/game/viemde.js | 90b24ecbeafa4517737afeb5113ba2996056ebff8eb2c8a1e62cbe0a52af1048 |

JSON bằng chứng cục bộ: `.audit-release/tmp/activity-va-browser.json`, `activity-vd-browser.json`; ảnh source/corpse/revived/exit cùng prefix. Foreign luckyIcon hunk của Main vẫn để ngoài index. JS, SQL và Python review không còn finding sau sửa thời hạn polling.

## Sửa độ tin cậy của bộ kiểm browser

Tái hiện độc lập trong môi trường này: `page.wait_for_function('async () => false',timeout=500)` trả ngay thay vì timeout. Vì vậy các async saved-state poll cũ không tự chứng minh điều kiện đã đạt; những assertion trạng thái thực và bằng chứng native là chứng cứ riêng. Không dùng kết quả wait đó làm green gate.

Đã thay bốn chỗ wait async trong travel/pld/revive drivers bằng `browser_saved_state.py`: fresh HTTP đọc D1 fixture, Python predicate, HTTP timeout theo ngân sách còn lại và kiểm hạn trước nhận true. Hai regression kiểm False/False/True buộc đọc lại, và late true sau hạn phải thất bại. Driver activity chờ `.zl.on` ẩn trước hành động vì World được gán trước khi zoneLoad kết thúc; đây là đợi trạng thái UI thật, không bỏ assertion hoặc tăng sleep để xanh.

Đã chạy lại terminal exit0 trên clean artifact hiện tại: public/XaPhu/phù/return (hai lostACK,3epoch,5→4phù,đi bộ NPCreturn), ferry (boarding+return lostACK,Northreload,4000phí,3epoch; backdate fixture26phút để kiểm auto-cap, không phải soak25phút), publicrevive (lostACK/reload,oldreceipt/deathB rồi reviveB), và cả VA/VD death+healthyexit. SourceMain của JSON kết quả đều là hash6a42b3c4 ở trên. Artifact cục bộ `travel-browser-result.json`, `ferry-browser-result.json`, `revive-browser-53.json` và `activity-*-browser.json` nằm trong `.audit-release/tmp`; không ghi đè các bản bằng chứng lịch sử đã đặt tên theo hash cũ trong docs.

## Ảnh minh chứng

Nhân vật fixture ở bãi thật, ảnh không chỉnh sửa. VD corpse HP0 giữ441; sau giao dịch về Biện Kinh HP88/880 và buff đã clear. Các ảnh có HUD phụ Săn Nhím hiển thị undefined/undefined sau về thành: đây là lỗi quan sát được, chưa sửa tại checkpoint thoát ải và phải kiểm tiếp; không che ảnh hoặc coi toàn giao diện đã đạt.

![Trọng thương trong Vượt Ải](evidence-activity-revive/activity-va-corpse.png)

![Hồi sinh Vượt Ải về Ba Lăng](evidence-activity-revive/activity-va-revived.png)

![Trọng thương trong Viêm Đế](evidence-activity-revive/activity-vd-corpse.png)

![Hồi sinh Viêm Đế về Biện Kinh](evidence-activity-revive/activity-vd-revived.png)

## Bàn giao tiếp và rollback

Chưa có migration mới; dùng history/schema đã khai báo. Commit cùng backend/client/test adapter, không cherry-pick riêng alias yêu cầu intent mà thiếu client queue. Không xóa ledger/cursor/history khi xử lý lỗi. Rollback phải dùng cặp backend/client tương thích, bảo toàn dữ liệu và không mở lại nhánh nhận HPdương hồi sinh không xác nhận. Không đưa artifact này lên staging từ chat này.

Còn bắt buộc: TK local respawn/room generation, signed legacy orphan và entry barrier/receipt, nguyên nhân death/health/combat/skill, quyền tiến độ VA/xongDot và accepted kills, item Hành nhân (search source Web chỉ thấy nhãn Main, chưa có server grant/debit), ma trận cổng/caller và rawzoneguard toàn game. Giữ mục tiêu100người/60vòng1Hz (profile trước vẫn failed11vòng/65,63s), Assets/edge/operational/restore và AI/dự đoán/tầm đánh; không thu hẹp hoặc đóng goal từ checkpoint này.
