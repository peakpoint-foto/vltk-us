# Thứ tự công việc tiếp theo của JX1 web

Tài liệu này giữ phạm vi còn thiếu sau đợt chốt có giới hạn thời gian. Mỗi mục phải đối chiếu RELEASE-MANIFEST.json để biết đã nhập phần nào. Không coi checkpoint local của nguồn là tính năng đã chạy trên staging.

## Nguyên tắc bắt đầu lại

Đọc báo cáo cuối đợt và manifest trước, kiểm fullSHA/branch, rồi chọn đúng một mục còn mở. Dùng lại giao diện và hệ thống đã có: auto, lọc đồ xanh, so sánh trang bị, gom túi, bản đồ/tìm đường, lịch hoạt động, Sơ nhập, ủy thác, đồ họa thấp, mộc nhân/DPS và lực chiến trên nhánh hai realm. Không xây một bản thứ hai cho các chức năng đó.

Mỗi mục kết thúc bằng thay đổi đã review, test có ý nghĩa, commit, log và ảnh của đúng môi trường. Với gameplay phải có ảnh game thực; với backend/tải dùng bảng/biểu đồ từ số đo thật. Ghi các mục không chạy được riêng. Dùng một hàng đợi deploy staging, để task khác làm local.

## 0. Bảo toàn bản đang chạy và bản đang tích hợp

- Lấy nguồn deploy/config/static/migration/flags từ manifest cuối đợt. Phân biệt sourceSHA, docsSHA và Worker version.
- Giữ bản staging đã kiểm để quay lui. Chỉ nhập checkpoint GREEN có đủ phụ thuộc, không lấy HEAD đang RED/WIP của nguồn.
- Nếu main còn merge hoặc hồi quy rộng còn lỗi, hoàn tất phân loại/sửa trước; không đưa main đó lên chỉ vì65suite trọng tâm đã qua.
- Kiểm lại các sửa trước đó còn nguyên: `/ws` đi qua xác thực/allowlist; `serverTransfer`; corpse guard không hồi sinh theo HP client; receipt/epoch khi chuyển bãi; banner SN count; bảo toàn tài sản/nhiệm vụ khi reload/revive.

Đích đạt: một candidate có manifest đầy đủ và điều kiện sử dụng cụ thể. Nếu chưa đủ mở công khai, giữ QA allowlist.

## 1. Đóng E09 và quyền quyết định combat/phần thưởng

Ưu tiên phát hành cao nhất. Reprobe trên main đang tích hợp lúc16:32UTC ngày14/11 với PRIVATE_FARM_V2 tắt, nhân vật chưa enroll, map19/template11/level30: không tạo actor, không có hit, vẫn ghi195EXP+118ngân lượng. Probe ở map319 không tái hiện; điều đó không chứng minh toàn hệ thống an toàn. Log/JSON đã lưu trong evidence của bàn giao.

Phần cần làm:

1. Chốt owner cho actor, generation/UUID, vị trí, HP, hành động được nhận, thời gian, tài nguyên, tử vong và người nhận thưởng. Hợp nhất hợp đồng giữa private farm, quái chung và resolver hai realm.
2. Hoàn thiện luồng hành động hợp lệ từ client → server trừ tài nguyên → hit/death → receipt → EXP/ngân lượng/vật phẩm/nhiệm vụ → lưu. Các planner/công thức nguồn thuần chưa phải executor đã nối.
3. Nối client render/reconcile bằng snapshot/ACK có CID, epoch, revision và paid-cast identity. Giữ ý định đang chờ khi mất phản hồi; chiêu con không trả phí lặp hoặc gây sát thương không thuộc cast được nhận.
4. Chứng minh game vẫn chơi được bằng hành động hợp lệ, rồi loại khả năng client tự khai kill để nhận tài sản. Không chỉ chặn hết thưởng hoặc bật một cờ cho qua probe.
5. Kiểm fake actor/template/level/kind/crit, replay, out-of-order, đổi nhân vật, nhiều tab, mất ACK và restart. Quota/reward receipt phải được tiêu đúng một lần.
6. Qua D1 và DO phải có recovery/outbox/receipt rõ; không gọi hai lần ghi ở hai store là một giao dịch nguyên tử.

Đích đạt: probe giả không mint; lượt đánh/nhặt/quest thật vẫn hoạt động; tài sản và trạng thái giữ đúng qua retry/restart trên candidate cụ thể. Giữ V2/v3 đóng cho đến khi các cửa này đạt.

## 2. Hợp nhất tài nguyên, chết và hồi sinh

Đã có các sửa cục bộ trong đợt tích hợp: giữ corpse guard trước HP echo, hủy potion tail khi còn chết, không hồi tài nguyên trong dead time, tăng revision khi revive, và dùng cùng authoritative max cho fraction/response. Re-review13ca revive API cùng helper state đã đạt trên file được ghim; xem manifest để biết đã commit/deploy chưa.

Tiếp tục kiểm xuyên hệ thống:

- Private mana và resolver realm không cùng sửa một số MP theo hai cách. Nhịp cũ không hoàn lại MP server đã trừ; client không trừ dự đoán thêm lần nữa sau ACK.
- Chiêu bị chặn, hủy animation, chậm gióng đòn, chiêu con, projectile/DOT và đổi bãi vẫn gắn đúng identity/tài nguyên/epoch.
- HP, potion, cooldown, corpse token, destination và receipt được cập nhật cùng ý nghĩa trong API và phòng.
- Dùng ca chết do combat thật; seeded corpse chỉ là fixture. Kiểm cả revive mất ACK, reload, replay và cache client cũ.
- Với kỹ năng tăng MP tối đa, áp fraction theo profile server thực tế; không quay lại dùng legacy max vì test cũ.

Đích đạt: chuỗi combat→death→revive→combat chạy được, tài sản/nhiệm vụ không đổi ngoài quy tắc và không phát sinh thuốc/MP từ trước khi chết.

## 3. Nhập các checkpoint nguồn còn chờ

Dùng tài liệu bàn giao mới nhất của từng nguồn, không ghép toàn bộ lịch sử khác root:

| Nguồn | Cần xác minh trước khi nhập | Kiểm lại sau nhập |
|---|---|---|
| Native/server1 | Chứng cứ nào là runtime, static hoặc no-event; phạm vi ngoài repo web | Source hash và công thức đang dùng, không coi no-event là drop proof |
| Quái/revive/TK | Nhánh gameplay riêng, fullSHA và deps; tránh HEAD CMS dùng chung | D1 HP, lethal, score, duplicate hit, mất ACK revive, socket room loop |
| Map/HP–MP | Base aa240, resource ACK/cast hooks mới có GREEN/review hay còn RED | Stream/CID/epoch, same-zone flags, payment, chiêu con, geometry, browser |
| Kinh tế | Migration chain, shared helpers và thứ tự E-checkpoint; DãTẩu state producer | Atomic consume/history/reward, túi đầy, rollback, concurrency, replay/restart |
| Hai realm | Chỉ lấy cây WEB VERSION/phần có chứng cứ; policy, migration và resource adapter | Realm isolation, ngân lượng/xu/EXP, daily/week, resolver costs/awards |

Tách native source data/asset prerequisites khỏi code runtime. Các test thêm sau checkpoint aa240 không tự có trong checkpoint ấy. Nếu test được release yêu cầu mà vắng, ghi missing và lấy đúng commit phụ thuộc; không tính là pass.

## 4. Ưu tiên A — lịch hoạt động và số lượt thật

Đã đối chiếu tĩnh, chưa hoàn tất bằng giao diện:

- Client/API từng lệch `L.t`/`L.toi` và `luc`/`homNay`, giờ chuỗi so với mảng, catalog thiếu nhóm được giao diện tìm và version/ETag chưa thống nhất.
- Thống nhất ngày VN/UTC theo admission và mô hình reset đã chốt; không chỉ đổi đồng hồ hiển thị. Kiểm qua00:00VN,00:00UTC và tuần mới.
- Vượt Ải có khác biệt đếm lịch sử slot và admission account/realm; không đếm hai lần.
- SN phải hợp nhất published và pending receipt/quarantine đang chờ đối soát, không chỉ COUNT bảng hoặc đọc hero cache.
- Chưa chứng minh nguồn quota thì hiển thị chưa rõ/không áp dụng phù hợp, không tự gán0/lượt tối đa. Policy đóng hoạt động phải hiện đóng.
- Trạng thái lịch mở cửa không đồng nghĩa được server nhận vào.

Đích đạt: đăng ký/hoàn thành hoạt động, mất ACK, reload, đổi ngày/tuần, hai slot, hai realm đều hiển thị đúng dữ liệu server; không gợi ý tham gia khi API từ chối. Tham khảo hai artifact PRIORITY-A-CONTRACT-CHECK/EVIDENCE trong bằng chứng gốc.

## 5. Ưu tiên B — khép kín tân thủ bằng chuỗi hiện có

HUD Sơ nhập đã xuất hiện trên staging, bước nhận nhiệm vụ và tiến độ0/3 giữ sau reload. Đây chưa phải trọn chuỗi tân thủ.

Dùng nhân vật mới thực sự, đi Long Ngũ/Võ sư/thương nhân/nhập phái theo Task1000 hoặc mô hình đã thống nhất. Kiểm vũ khí/chiêu tương thích, thuốc, auto, giết/nhặt thịt, giao nhiệm vụ, thưởng, cấp độ, cửa hàng và nhập phái. HUD phải chỉ bước/điều kiện/tiến độ/đường đi theo server; bấm chỉ đường không tự hoàn thành hoặc cấp thưởng.

Đích đạt: đi hết luồng trên đúng candidate, đăng nhập lại giữ bước và tài sản, replay không nhận thêm; ảnh desktop/mobile từng mốc trọng tâm. Không dựa vào seeded quest state để tuyên bố đã chơi hết.

## 6. Ưu tiên C — giải thích combat và auto từ nguyên nhân thật

Đã có skCan/skMsg, chặn sai vũ khí/horse/unlearned/CD/tài nguyên, range/safezone và đổi mục tiêu. Không viết lại các cơ chế này.

Bổ sung trạng thái cho các nhánh đang im lặng và hiển thị nguyên nhân của đúng quyết định: chờ đòn, hết mục tiêu, không đến được, nghỉ/ngồi/hurt, thiếu thuốc, túi đầy, điều kiện về thành. `atkPlan` có tác dụng phụ nên không gọi thêm từ HUD chỉ để lấy lý do. Không suy ra hit/miss native từ aggregate heartbeat vốn không có per-hit identity. Warning vị trí phải phân biệt đường/vật cản/anchor với tốc độ.

Tách dự đoán client và phản hồi đã ACK; không xóa pending/refund để làm thông báo biến mất. Gộp lặp, ưu tiên mục tiêu đang chọn, không phủ chữ lên mọi quái. Đích đạt: ca tái hiện thật desktop/mobile cho từng nhóm nguyên nhân, bám đúng source server/client và giữ combat formula chung. Tham khảo PRIORITY-C-CAUSE-CHECK/EVIDENCE.

## 7. Kiểm liên thông và hai phiên bản

Sau khi các mục trên đạt mới nghiệm thu toàn game: nhân vật mới, đánh→nhặt→nhiệm vụ→thưởng→lưu, chuyển bãi chung/riêng, Vượt Ải/Viêm Đế/Tống Kim/Phong Hỏa trong policy, giao dịch/chợ/thư và vật phẩm chuyển đổi. Kiểm hai tài khoản, nhiều tab, đổi nhân vật, mất mạng/ACK và restart.

Công Thành Chiến và Phong Hỏa giữ đúng chính sách kinh tế đã chốt; không vô tình mở đường ngân lượng→xu qua luồng legacy/chợ/thư. Realm cần cách ly dữ liệu và phòng theo thiết kế. Những hoạt động chưa có producer hoặc policy đang đóng phải ghi rõ; UI có menu chưa đủ chứng minh chơi được.

## 8. Tải, chi phí, thử kéo dài và phục hồi

Chỉ chạy trên môi trường kiểm thử thuộc quyền kiểm soát. Mức50/100/150/200 phải là phiên và hành động gameplay hợp lệ, có cảnh đông/combat; đo actual tick, p50/p95/p99, lỗi, hàng đợi, CPU, D1 reads/writes và chi phí từ workload thực. Không dùng FPS hoặc HTTP200 để kết luận200CCU.

Chạy soak trên candidate đã chốt; kiểm backup/restore D1, DO và media theo cơ chế thật. Restore SQLite backup trước đây đạt quick_check/FK không tự chứng minh restore xuyên toàn bộ dịch vụ. Đích đạt: log gốc, biểu đồ từ số đo, ảnh/báo cáo gắn build, quy trình phục hồi được diễn tập.

## Điều kiện kết thúc toàn bộ kế hoạch

Chỉ gọi hoàn tất khi manifest đã chứa đủ phần đã duyệt, E09/F26 và lỗi liên thông quan trọng đã đóng, A/B/C đã chơi/kiểm thực tế, hai realm đúng policy, tải/soak/phục hồi có số đo và runbook. Nếu thiếu, kết luận rõ mức sử dụng: QA nội bộ, thử giới hạn hoặc chưa đạt phát hành. Việc chốt đợt30phút giúp bảo toàn tiến độ; không thay đổi những điều kiện này.
