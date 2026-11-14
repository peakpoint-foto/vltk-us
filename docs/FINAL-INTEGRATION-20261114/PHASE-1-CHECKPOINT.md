# Phase 1 — Checkpoint tích hợp đầu tiên, chưa kết thúc phase

## Kết quả và tác động

Candidate game web riêng tại `C:/Users/Admin/.codex/worktrees/jx1-final-integration/WEB VERSION`, nhánh `codex/jx1-final-integration-20261114`. Runtime gameplay kiểm ngày 14/11/2026 là **f30c6bd4ad2af984cad8b968cc2468edd5568806**; nền gốc **444bf10**.

Người chơi đã có mục Sơ nhập trong HUD desktop và cửa sổ Nhiệm vụ trên mobile. Nó hiển thị tiến độ Task1000/1065 đang có, điều kiện cấp/thịt và hướng dẫn NPC; bấm chỉ đặt đích đi bằng World.clickNpc. Không tự nhận thưởng, chuyển bước hay chọn môn phái. Khớp NPC bác sĩ theo script thực của Ngô thần y thay vì chỉ tên mô tả Chủ dược điếm. Bước420 ghi rõ phần túi thư còn hoàn thiện, không đánh dấu toàn chuỗi đã xong.

Đồng thời đã nhập trọn checkpoint thoát ải/hồi sinh VA–VD từ session quái, gồm backend, client queue và các alias. Không nhập checkpoint vào ải af509a9 đang chưa khép client/caller.

## Manifest nguồn

| Candidate | Nguồn | Nội dung | Trạng thái bằng chứng |
|---|---|---|---|
| 444bf10 | Session quái, audit/sn-mcv-combat-budget | Nền public/ferry/PH revive | Kiểm lại trên candidate các suite revive API/client/queue |
| 1af6404 | Session final | RED HUD Task1000 | 10 ca đỏ được chạy trước sửa |
| aa19c46 | Session final | HUD readonly + navigation + tests + local browser fixture | 11 ca đạt, 100% line/91.14% branch helper; JS/Python review |
| 8eb5d70 | 573d7da session quái | RED run-bound exit/revive | Nhập với commit sửa ngay sau; không chọn RED làm bản triển khai |
| f30c6bd | e101dcd session quái | Atomic D1 exit/history/revive/receipt; alias/client/replay | 10 suite exit0; native HTTP/D1/DO/restart/ownership/fault rollback; browser HUD kiểm lại |
| Chưa nhập | 497b41a audit native | Tham chiếu source/codec | Chỉ dùng nguồn phân tích; không có source Worker để nhập |
| Chưa nhập | 406d062 kinh tế B28 | Damage/reflection/contribution draft | E09 vẫn mở; durable consumer/settlement chưa được chứng minh |
| Chưa nhập | 05ab225 hai phiên bản; e5c1683 lực chiến | Realm economy/quota/weekly/VA/power | Cần tách web prefix khỏi kho ngoài, kiểm toàn dependency/schema/collision |
| Chưa nhập | c0b4ff9 map/private | Paid command replay/mana/transport | PRIVATE_FARM_V2 còn gate geometry/resources/adapter/fullgame; không bật từng phần |

Không sửa/stage/sao chép file gameplay đang WIP của các session khác. Nhập hai checkpoint cùng repository web bằng cherry-pick đúng hash; không nhập lịch sử kho ngoài. Các ảnh lịch sử trong commit nguồn chỉ là tài liệu nguồn, KHÔNG dùng làm bằng chứng candidate.

## Bằng chứng đúng candidate

10 script sau **được chạy lại trên f30c6bd**, đều exit0: sonhap-hud, revive-api, revive-client, travel-queue, activity-travel, activity-client, activity-stale-pulse, activity-atomic, vuotai, viemde. Log riêng `f30c6bd-<suite>.log`, summary `f30c6bd-tests.json` trong cùng thư mục báo cáo. Không cộng số test nhánh khác.

`activity-travel-runtime.mjs` chạy Worker HTTP/auth/D1/DO native local: VA healthy exit cross-alias/restart, death rollback/retry, receiptA không đóng/heal runB, VD missing room giữ lượt, WS actual owner-bound zero-progress exit, old result isolation, foreign CID/account denial. Exit0. Dòng `D1_ERROR: native activity history rollback` là fault injection được assert hoàn tác, không phải lỗi bị bỏ qua.

Bundle SHA256 runtime: `f009458939dcf59d48832cd1abc94e00cd1329f5a5c3b96225286755cfc8b045`. Log `f30c6bd-activity-travel-runtime.log`. Lượt đầu bị quyền đọc esbuild từ worktree do app tạo; chạy lại với quyền phù hợp thành công, không sửa code để che lỗi.

Chromium thật trên Miniflare local của candidate sau rebuild:

- Nhân vật fixture mới cấp1 Task1000=0; chụp trước, bấm hướng dẫn đặt đích Long Ngũ. So sánh live hero, đợi ACK PUT lưu thành công rồi đọc D1: Task1000, EXP, ngân lượng, túi không đổi.
- Fixture server đưa trạng thái10/thịt2; reload thực, HUD desktop và cửa sổ Nhiệm vụ mobile390x844 hiển thị2/3.
- Browser pageerrors0. Đây là fixture có chủ đích để kiểm đọc tiến độ, không là bằng chứng đã kiếm thịt/hoàn thành cả chuỗi.
- Hash các response **trình duyệt đã tải**, đối chiếu lại byte file candidate: main.js `01b931d857f418ddb48c753350672f7b0e8b49ff22465252a719fd6333e7fef8`; sonhap-hud.js `ddbd38151fabd3a65a202db5cb7a997b64239e588a176a8e6a7ced602837bd2a`; world.js `ad2a020803274925bc0bea8911de7cb330a999bd1c65150e8f5ba97c44de04be`.
- JSON browser ghi HEAD thực f30c6bd riêng với base444bf10. Ảnh không chỉnh sửa. Source client/Worker từ candidate; media bị Git loại từ trước được đọc fallback chỉ dưới thư mục assets hiện hữu, không lấy source client/backend nhánh khác.

Sửa bằng chứng sau review hình: lượt ảnh desktop tiến độ đầu còn lớp chuyển cảnh100%. Đã bổ sung điều kiện `.zl.on` phải ẩn và tiến độ2/3 vẫn đúng, chạy lại browser trên cùng hash main/helper/world và xem trực tiếp ảnh mới. Dùng `phase-1-f30c6bd-sonhap-progress-desktop-ready.png` cùng JSON `phase-1-f30c6bd-sonhap-browser-ready.json` làm bằng chứng cuối; ảnh cũ không chứng nhận UI đã sẵn sàng. Ảnh mobile cửa sổ nhiệm vụ đọc được2/3. Không coi việc sửa bằng chứng là phát hiện lỗi logic nhiệm vụ.

## Đạt/chưa đạt/chưa kiểm

Đạt phạm vi hẹp: HUD projection/navigation, server progress reload, desktop/mobile task detail; bộ kiểm nêu trên và native activity exit recovery. JS review đã duyệt HUD/fixture sau sửa doctor; Python review đã duyệt sau bổ sung live-state/save ACK/source provenance. Review phần nhập e101 đang được kiểm thêm trước bước tiếp.

Review phần nhập e101 đã kết thúc: không finding trong phạm vi settlement/exit và HUD; reviewer tự chạy9file liên quan đều đạt. Các kết quả native/browser ở trên do session final trực tiếp chạy, không dùng review tĩnh thay thế.

Chưa nghiệm thu đầy đủ Phase1 hoặc ưu tiên B: chưa đủ đóng góp5session, tân thủ end-to-end vũ khí/chiêu/thuốc/auto/nhận thưởng/nhập phái, lost response khi nhận thưởng, hai realm, fullgame source geometry/death, A lịch/quota/catalog và C combat/auto chưa sửa. Một test lịch sử so-nhap-skill.mjs không có trong base; đã ghi thiếu, không tính đạt.

Chưa kiểm: tải50/100/150/200, p50/p95/p99 gameplay, CPU/query/chi phí edge, soak, backup/restore, edge assets/session, production. Không có suy luận đủ200người từ FPS/HTTP.

## Staging và trình tự tiếp theo

Đã có chỉ đạo mới cho phép chuẩn bị staging sau checkpoint. Cấu hình tìm thấy trong candidate `backend/wrangler.staging.toml`: Worker **vltk-web-staging**, D1 **vltk-web-staging** ID `cd2055f2-e56a-44ef-b6d4-a8a48ff16a36`, R2 **vltk-media-staging**, DO **Phong**, assets directory `../`, migrations_dir `staging-migrations`. Đây là đối chiếu file, chưa xác nhận binding/deployment đang chạy hoặc ai đang sử dụng staging. Không in secret/token.

Không deploy candidate này ngay: legacy E09 và các caller F26 chưa đóng; việc PRIVATE_FARM_V2 không bật chỉ bảo vệ luồng private mới, không tự chặn đường thưởng legacy. Cần chứng minh flag/config thực sự chặn tất cả luồng chưa an toàn trước staging. Session điều phối nhận bàn giao và xác nhận quyền staging; session final là đầu mối triển khai bản chung. Không có deployment ID vì chưa triển khai.

Preflight thực tế: Wrangler4.162.0 dry-run cấu hình staging exit0, 737assets, Worker4378.00KiB/gzip664.51KiB. Bộ assets trong worktree sạch chỉ38files/5,327,413byte, trong thư mục game nguồn22,994files/2,340,913,009byte. Dry-run không chứng minh gói assets đủ; cần payload media đã pin/kiểm tương ứng trước upload. `.assetsignore` loại backend/docs/test/log/secret pattern, đã đọc trực tiếp. Biến `STAGING_COMBAT_QA_ACCOUNT` có trong config nhưng không tìm thấy consumer trong index/nhip/phong của candidate: không coi nó là cổng chống E09.

Đã đọc deployment metadata staging bằng Wrangler, không sửa. Mới nhất trong snapshot: deployment `f4dfa2c6-d8d9-44f0-a76b-1a924607e6ee`, version100% `5506e256-e7d7-489b-96cd-9b71f6d7a88d`, thời điểm2026-11-14T07:52:51.622281Z. Raw metadata `staging-deployments-before.json`. Đây là bản đang có trước công việc final, không phải bản final đã deploy. Cần đọc lại ngay trước thay đổi để phát hiện ai đã đổi môi trường.

Đã đọc BAN-GIAO-XUNG-DOT-STAGING.md và HANDOFF-VI-TRI-VA-STAGING.md: lịch sử deploy xen kẽ từng gây qc-storage-version. Candidate reader hiện nhận v1, v2 receiptState/actorView; chưa có snapshot row hiện tại hoặc kiểm rollback bằng bundle đích. Không chỉ chọn một version cũ rồi coi rollback an toàn. Tài liệu cũ cũng ghi tải30người/60giây chỉ31vòng, p95~2997.88ms và thất bại; không dùng làm số đo candidate hoặc suy100–200người.

Thứ tự dependency: native reference -> schema/reader -> state/movement/revive/resources -> combat/death/settlement -> realm/economy/quota/power -> client A/B/C. Nhận commit xanh nhỏ, không dùng HEAD RED hoặc nhập cả nhánh. Trong lúc chờ, tiếp tục đọc hợp đồng A/C và chuẩn bị kiểm độc lập; chưa có thay đổi backend lịch hoặc combat explanation trong checkpoint này.

## Rollback hiện tại

Candidate chưa deploy, không cần chạm dữ liệu thật. Giữ cả cặp backend/client của e101 khi chạy bản thử. Không xóa receipt/cursor/history, không reset slot/người chơi để làm test xanh. Mọi rollback tương lai phải giữ schema/reader cho ledger đã từng được ghi; không mở lại đường HPdương hồi sinh legacy. Snapshot DB/DO, migration manifest và deployment rollback phải được kiểm trước staging; chưa được chứng minh ở checkpoint này.
