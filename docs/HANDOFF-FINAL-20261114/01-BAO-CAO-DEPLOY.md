# Báo cáo tổng hợp và bàn giao JX1 Web — 14/11/2026

## 1. Kết quả thực tế của đợt này

**Đã triển khai staging QA và kiểm tra bằng game thật. Chưa hoàn tất tích hợp năm nguồn, chưa đủ điều kiện phát hành công khai/production.** Theo yêu cầu chốt ngân sách, dừng mở thêm phạm vi sau mốc triển khai và bàn giao này.

Địa chỉ: https://vltk-web-staging.khoa-vnd92.workers.dev/play/

| Mốc | Giá trị đã xác minh |
|---|---|
| Source cuối thực sự được deploy | `80d4680d9a5bfe63304f9c5ff77a35d4fc527763` |
| Source nền trước sửa banner | `b473bdd0a18f1336b603174106e2190c41009c32` |
| Worker version cuối | `bac65ffc-7bed-42ab-a611-218db147a7b0` |
| Deployment cuối | `b268d274-ea0f-43f2-bffa-d9de2af1853c` |
| Thời điểm | 2026-11-14 16:19:59 UTC, tức 23:19:59 giờ Bangkok/Việt Nam |
| Worker build SHA256 | `93ba7db6c38373ee291210fb4867d99044a7a50adcfd8310bcdb295e428b2dbf` |
| Công cụ | Wrangler 4.162.0 |
| Dung lượng Worker | 4379.47 KiB, gzip 665.32 KiB |
| Startup được CLI ghi nhận | 6 ms; không phải số đo tải gameplay |
| Static của lần deploy cuối | Không có file cập nhật; dùng lại payload đã ghim |
| Evidence-only successor | `d5e67ef6adcd03efb8d86d34f1e81c8fd376ef2b` |

Worker SHA là hash file build local; version/deployment lấy từ Cloudflare CLI. Không diễn đạt chúng thành việc tải ngược và xác minh toàn bộ Worker đang chạy. Client có kiểm byte và ảnh riêng, ghi rõ loại bằng chứng trong từng báo cáo.

## 2. Các nhánh và thư mục phải phân biệt

1. **Bản staging đã kiểm chứng:** `E:/ALL JX/NEWEST/.audit-release/staging-sn-hotfix-20261114`, nhánh `codex/staging-sn-hotfix-20261114`. Source ứng dụng khớp commit80d4680; các commit sau chỉ lưu tài liệu.
2. **Nhánh tích hợp đang WIP:** `C:/Users/Admin/.codex/worktrees/jx1-final-integration/WEB VERSION`, nhánh `codex/jx1-final-integration-20261114`. HEAD `620eb97a4b53c7d531db9f73e5ea92085bb3a0f5`; MERGE_HEAD `aa240eec326b6a5a3fd73efc5050dceb60da0101`. Tệp làm việc đã được giải quyết marker, nhưng index vẫn có 15 mục unmerged có chủ ý. **Không phải candidate GREEN, chưa commit merge, chưa deploy.**
3. `E:/ALL JX/NEWEST` và repo con `WEB VERSION` là hai Git repo khác nhau. Nguồn two-realms là lịch sử repo ngoài với tiền tố WEB VERSION; không cherry-pick cả lịch sử đó vào repo web.
4. Tài liệu/bằng chứng b473 đã commit ở `620eb97`; SN ở d5e67ef. Đọc cả hai để có lịch sử đầy đủ. Không coi HEAD của nhánh WIP là source đang chạy trên staging.

Các thư mục nguồn của năm chat được giữ nguyên. Không hủy merge hoặc reset WIP của chat khác.

## 3. Mã đã có trên staging

- Nền clean444bf10 và các sửa đường đi/hồi sinh hiện có; không lấy HEAD RED của nhánh khác.
- HUD Sơ nhập đọc Task1000/1065 từ nhân vật đã lưu, tách nhóm trong bảng nhiệm vụ. Nút hướng dẫn đi qua chức năng tìm đường/NPC thực, không tự cấp vật phẩm, thưởng hoặc chọn phái. Đã kiểm desktop/mobile và reload ở bước thịt tươi.
- Luồng thoát/hồi sinh VA/VD, travel receipt, CID, epoch và replay đã được nhập từ checkpoint hoàn chỉnh e101dcd, giữ các kiểm tra authority của candidate.
- E63 Phúc Duyên và E64 tẩy tủy đã nhập; giữ CAS/CID và serverTransfer của candidate. Đã có kiểm strict/local D1 và bất biến đi/về không đổi tài sản/lịch sử ngoài giao dịch hợp lệ.
- Cách ly gameplay HTTP và cả `/ws`, `/api/ws` bằng tài khoản QA thực trong cookie/D1. Sửa bare `/ws` trước đó bị route portal xử lý thành404.
- Sửa banner Săn Nhím: projection server cung cấp `so` từ tổng actor của đợt và `con` từ actor còn sống/chưa bị bắt, dùng cùng snapshot với `ds`. Không lấy quota ngày làm số nhím sống. Không đổi thưởng, receipt, quota, schema hoặc actor để làm ảnh.

Commit SN nguồn được nhập theo thứ tự RED2121866 → GREEN155e4a2 → docs021b26a, thành các commit hotfix44130bb → af2ae09 →80d4680. Source cuối có đầy đủ test RED/GREEN và review độc lập.

## 4. Cách ly QA và giới hạn vận hành

| Binding | Giá trị |
|---|---|
| Worker | vltk-web-staging |
| D1 | vltk-web-staging / cd2055f2-e56a-44ef-b6d4-a8a48ff16a36 |
| R2 | vltk-media-staging |
| Durable Object | Phong |
| STAGING_SAFE_MODE | 1 |
| STAGING_ALLOWED_ACCOUNTS | qa219220_n14,finalqa_20261114 |
| STAGING_COMBAT_QA_ACCOUNT | qa219220_n14; giữ singleton vì QA control Viêm Đế dùng so sánh chính xác |
| PRIVATE_FARM_V2 | Không đặt/tắt |

Public login/registration vẫn giữ chính sách hiện có; tài khoản ngoài danh sách không được vào protected gameplay. Test trên edge đã thấy anonymous401, tài khoản ngoài có cookie hợp lệ403 cho API và hai WS alias, kể cả giả header X-Uid/X-Tk.

**Giới hạn socket cần biết:** bản hotfix đang chạy có kiểm session/allowlist định kỳ; nhánh queued combat dùng actor snapshot riêng. Kiểm allowlist ngay trong cùng D1 actor snapshot đã được bổ sung, RED→GREEN và review trong nhánh WIP, **chưa deploy**. Không tuyên bố bản staging hiện tại ngắt tức thì mọi queued message khi vừa thay allowlist.

Không gửi mật khẩu QA, cookie, file SQL đầy đủ hoặc dữ liệu nhân vật đầy đủ vào Git/tài liệu public. Các dữ liệu đó ở thư mục private được ignore.

## 5. Bằng chứng game thật

### Bản b473 trước hotfix banner

- Smoke 19 mục: đăng nhập thực, World/HUD sẵn sàng sau loading, Task1000=10 và thịt0/3 giữ sau reload, desktop/mobile, chặn người ngoài, không pageerror.
- Lần nhận nhiệm vụ thật đã thành công rồi gặp lỗi Unicode ở log console. File `phase-1-b473bdd-staging-acceptance-logging-error.json` giữ cả hai sự kiện. Lượt smoke thành công sau đó ghi rõ không nhận lại nhiệm vụ; không reset lịch sử để tạo lại bằng chứng.
- Hồi sinh 7 mục: đặt riêng nhân vật QA13 thành HP0 bằng CID/version CAS, không đổi tài sản/task; bấm UI hồi sinh thật, nhận HP20/204, xóa marker chết, tăng đúng một epoch. Replay packet không tăng epoch/tài sản. **Đây là corpse fixture có kiểm soát, chưa chứng minh chết do combat thật.**
- Xa phu 9 mục: đi bộ thật tới Xa phu, chọn hội thoại thành thị và chuyển Ba Lăng53→Biện Kinh37; tài sản/task giữ nguyên, epoch tăng một; replay không chuyển thêm lần nữa.
- Trạng thái QA cuối: nhân vật13 còn sống HP20/204, Biện Kinh37, Task1000=10, thịt0/3. Không reset/xóa nhân vật.

### Hotfix SN80d4680

- Focused contract5 mục và các bộ sannhim/sn-admission/sn-quota/sn-storage đều đạt trên nhánh hotfix.
- Game thật ở Biện Kinh: desktop hiện “còn6/6 con”, thời gian đợt và quota “hôm nay0/3”. Mobile hiện6/6, không undefined/NaN; phần cuối banner bị cắt theo chiều ngang, **chưa đóng vấn đề bố cục mobile**.
- Có19 quan sát pulse của cùng một cảnh, tất cả con6/so6 và so=ds.length. Đây không phải19 testcase độc lập.
- Không pageerror. Byte main.js/sannhim.js lấy riêng từ edge khớp local; không gọi đó là browser-loaded hash của bản hotfix.
- Ảnh desktop/mobile được xem thủ công và reviewer độc lập xác nhận; driver nên bổ sung điều kiện visible/nonempty cho các lần sau.

Ảnh và JSON gốc nằm trong `docs/FINAL-INTEGRATION-20261114/sn-status` của hotfix và thư mục visualizations01a1da56. Ảnh b473 ở checkpoint620eb97. Ảnh của bản source/local khác không được dùng thay proof edge hiện tại.

## 6. D1, media và rollback

Backup trước migration:83087bytes, SHA256 `9b80ffefcd803378b6c3722ac2cf315943c771be653473cffe96d2e529e7785d`. Restore SQLite độc lập:56tables, quick_checkOK, foreign-key errors0. Đây chỉ là bằng chứng backup D1; chưa có restore nhất quán xuyên DO/D1/R2.

Migration0017_phong_hoa_vuot_ai.sql đã diễn tập hai lần, giữ fingerprint56 bảng cũ rồi áp staging thành công. SHA256 `b751254784c29ab6a7cae313eab2b8aa3434cfba5345057019d44d654da9f64a`. Không dùng số18 của nhánh realm. `viem_de.ngay` legacy nullable được giữ nguyên; quan sát0NULL, không rebuild/xóa lịch sử để sửa DDL.

Payload staging: `E:/ALL JX/NEWEST/.audit-release/coordinator-staging-payload-20261114-20461b7`. Manifest22993assets/2340790840bytes, SHA256 `f1a3554fd9e4c04ca23859d4099b4d5e2a3f17b133865751c779b6b58237fbf5`. Không cộng số path được CLI đọc với số blob upload. Không có cập nhật static ở lần hotfix cuối.

`rollback-closed.toml` trong thư mục báo cáo đã được cập nhật để trỏ **worktree hotfix80d4680**, không trỏ worktree đang merge. Giữ `/ws` trong run_worker_first, media đã ghim và readers hiện tại; allowlist rỗng. Đây là cấu hình containment đã chuẩn bị, chưa kích hoạt. Khi cần dùng: đối chiếu source hotfix không đổi, dry-run đúng file cấu hình, rồi chỉ deploy cấu hình này theo xử lý sự cố; kiểm HTTP/WS và phiên đang mở sau đó. Không coi việc đổi env là bằng chứng ngắt tức thì mọi socket.

Không rollback mù về version5506 hoặc xóa DO/receipt. Không restore SQL cũ đè tài sản mới. Giữ reader receiptState/actorView v2, checkpoint, outbox và dữ liệu pending; sửa tiến về trước hoặc đóng QA trước khi xử lý tiếp.

## 7. Năm nguồn: đã nhập và còn chờ

| Nguồn | Đã nhập vào staging | Còn chờ |
|---|---|---|
| Native/server1 audit | Dùng làm đối chiếu; không đưa probe PC thành instrumentation Worker | Các checkpoint native tiếp theo; chưa có proof Lua-drop đầy đủ |
| Economy/replay | E63/E64: source44d4fb7/b94b329 và các RED prerequisite, giữ hợp đồng CAS candidate | PH/economy các checkpoint mới, room-total replay và Dã Tẩu WIP chưa nhập |
| Two realms | Chưa nhập toàn gói | Checkpoint7529c708a391ee8e88e5169cca9e1d2e81cdd480, handoff92f578c,79dependency/623file web; phải áp đúng repo ngoài/prefix và review Lực chiến đã có để tránh viết trùng |
| Monster/revive/activity | Checkpointe101dcd thoát/hồi sinh VA/VD cùng dependency | Combat/TK/client authority mới và HEAD wiki/CMS RED chưa nhập |
| Map/NPC/mana/private | Các phần nền đã có trong444bf10; không triển khai cả private chain | Merge aa240eec đang WIP; các checkpoint0a0410a và ACK/child-cast mới của nguồn phải đối chiếu handoff sau, không tự coi đã nhập |

Đọc fullSHA/dependency manifest của từng nguồn trước khi tiếp tục. Không lấy HEAD động hoặc cherry-pick riêng helper/main.js rồi bỏ mất reader/payment/claim dependency.

## 8. Nhóm3 WIP: những gì đã sửa và điều kiện chưa đạt

Đã giải quyết nội dung15 xung đột, giữ receipt/actor v2, checkpoint poison, geometry, CID, signed travel, HUD và QA guards; thêm drop store/native elite/atomic loot claim. Đã sửa các va chạm thực:

- Pulse giữ cờ mode đã commit, không dùng s.c để tự chuyển quyền; signed transfer ghi mode đồng nhất ở hai view.
- May mắn loot lấy từ cùng snapshot D1 mới của nhân vật, không giữ trang bị cũ trên socket.
- Dọn quái thường không giải phóng vé elite để quay lại ngẫu nhiên; test cleanup→cold restart→spawn giữ vé cũ.
- HP correction gỡ dead latch mà không cho packet máu cũ hoàn MP; mana revision áp sau cập nhật cấp/chỉ số.
- Hồi sinh đã xác thực settle khi còn chết để hủy tail thuốc, dùng max native khi managed, áp GH10%, cập nhật rev/t và snapshot. Test13 mục gồm skill166:120 sai→326 đúng; skill274:120 sai→180 đúng; replay không ghi lại.
- Catalog và terrain tái sinh:48điểm đến,10thành/thôn,34provider,58zone terrain. Kiểm12118016cell khớp GameMap. Trích lại nguồn Xa phu PC vào file mới, giữ báo cáo lịch sử và đối chiếu nguyên trạng các thành cũ.

**Kết quả chạy cuối:**136script có mặt,127đạt,9khôngđạt. Ba tên test không có ở checkpoint ghim:private-farm-lifecycle/private-farm-density/private-farm-boss-client. Không tính missing là PASS. Log từng script ở `group3-final-checks`; dry-run Worker exit0,7161.84KiB/gzip1005.10KiB, **chưa deploy**.

Chín script chưa đạt:chuanhoa, farm-combat-budget, map-native-record-levels, native-boss-spawns, native-spawn-series, quai-chung-cap, quai-chung-he, quai-chung-migrate, so-nhap-thanh.

Phân loại first failure: các bài native/QC đòi spawn/combat ở map2/19/75/140/145 trong khi gate chỉ cho319; so-nhap-thanh thay viTri nhưng bỏ srv.vt ở53. Không mở gate để làm xanh. Các giả định activation rộng phải kiểm riêng với helper dữ liệu và map thực sự được cho phép. `chuanhoa` có giả định nhịp/hồi sinh cũ; lỗi thuốc còn phải chẩn đoán, chưa miễn trừ toàn suite.

Còn mismatch thật: HUD hiện xem420 là chưa hoàn thiện, trong khi backend nguồn mới có thư420/430. Phải chọn phạm vi và đồng bộ projection trước khi gọi nhóm3 hoàn chỉnh. PRIVATEV2 vẫn tắt; geometry/cast-child/payment/ACK/multitab/full combat gates chưa đủ proof.

## 9. Bản lưu phục hồi WIP

Đã lưu ngoài Git:

- `GROUP3-WIP.patch`:324722240bytes; SHA256 `feedebfbc92ffa35bc54b5ed98326f5b293e31358193781f64c50a33cdfd4aa1`.
- `GROUP3-WIP-FILES.zip`:240385536bytes; SHA256 `2b436fb5dca5c4e21d87bfb4cada7eddb5588e58dd349944e704152343c08172`.
- `GROUP3-WIP-MANIFEST.json`:3259đường dẫn khác HEAD, base/MERGE_HEAD, hash từng file, thời điểm và hướng dẫn restore. Số này gồm toàn delta ancestry, không phải3259 file do root tự viết.

Ưu tiên resume ngay worktree hiện có. Nếu phải phục hồi, tạo worktree riêng ở620eb97, kiểm hash patch/zip rồi áp patch; overlay file mới từ zip theo manifest khi cần. Giữ ancestry aa240eec khi commit merge về sau. Archive không thay thế toàn baseline media chưa track. Đừng áp lên các worktree nguồn hoặc nhánh staging.

## 10. Việc tiếp theo, theo thứ tự

1. Giữ staging80d4680 làm mốc QA hiện tại; đồng bộ bốn commit SN+evidence vào candidate sau khi đóng merge, không nhập lại cả file cũ đè nhánh mới.
2. Chốt phạm vi gate QC319 và PRIVATEV2-off; sửa fixture đúng authority, chẩn đoán thuốc chuanhoa, đồng bộ HUD420/430. Chạy lại các bộ đỏ, sau đó regression phù hợp; không lặp vô hạn các bộ đã đạt khi source không đổi.
3. Review và commit nhóm3 chỉ khi GREEN theo phạm vi được ghi rõ. Cần ảnh game local desktop/mobile đúng candidate mới, không dùng ảnh staging cũ làm bằng chứng nó đã chạy.
4. Chuẩn bị payload media mới cho ba thành80/100/162. Payload staging cũ thiếu ba thư mục này. Local đã bổ sung media còn thiếu từ nguồn nhóm3 vào worktree riêng và nối đường dẫn PC/Client để kiểm; đó không phải static manifest phát hành đã xác minh. Phải tạo overlay bất biến, hash đầu vào/đầu ra, loại backup/private/symlink trước deploy.
5. Sau đó mới chọn các GREEN dependency của realm/economy/TK theo manifest; không lấy WIP623file chỉ để đủ số nguồn. Giữ thứ tự single-owner deploy.
6. Ưu tiên A: lịch/ngày Việt Nam, quota server gồm pending+published receipt, CID/slot/realm, refresh304 và mobile. Chưa có code hoàn chỉnh; tránh hiển thị0/2 khi chưa có policy/executor.
7. Ưu tiên C: tái dùng skCan/skMsg và lỗi server thực; bổ sung lý do chờ auto/loot/follow/rest theo nhánh đã chạy. Không gọi atkPlan để suy đoán vì nó có side effect; không suy hit/miss từ aggregate nhipBo, không xóa pending/refund để che lỗi mạng.
8. Chạy toàn vòng chiến đấu/chết/hồi sinh/drop/nhặt/NPC/nhiệm vụ, hai realm, reconnect/replay; tiếp theo mới kiểm100–200 người chơi hoạt động và soak. Chưa có số đo tải đó trong đợt này.
9. E09/F26 còn mở. Reprobe local WIP zone19/template11/lvl30 không actor/hit vẫn cộng195EXP+118gold; exit0 của characterization không phải securityPASS. QA guard không sửa công thức. Không bật PRIVATEV2 chỉ để che E09.
10. Chuyển Cloud theo tài liệu readiness kèm theo: repo web chưa có remote, chưa tạo environment JX1; cần private repo được chọn, pin công cụ, restore media/native reference, chạy fresh-clone checks. Không tự push hoặc cấp production secrets.

## 11. Lệnh và đầu mối tiếp tục

Test thông thường từ repo web: `node --import ./backend/test/register.mjs backend/test/<suite>.mjs`. Các runtime Miniflare cần `AUDIT_TOOL_MODULES` trỏ dependency đã cài; các test sprite có thể dùng `JX_STATIC_PAYLOAD` trỏ payload bất biến. Node đã dùng25.9.0; không có package/lockfile đủ để tuyên bố cài fresh clone tái lập thành công.

Runner ghi log cuối: `E:/ALL JX/NEWEST/.audit-release/final-20261114/group3-final-checks.py`. Chạy lại phải ghim đúng source/reference, giữ danh sách missing và không gọi staging trong fixture local. Các junction Windows server clone/Client_VLTK chỉ là cấu hình local, không tự chuyển sang Cloud.

Readiness Cloud: `C:/Users/Admin/.codex/visualizations/2026/11/14/01a1da35-1ada-7662-a92a-269fd68bc230/CLOUD-CONTINUATION-READINESS.md`. Gói cloudguide chi tiết do chat điều phối01a1da35 tổng hợp cùng bàn giao nguồn cuối; đối chiếu các SHA chuyển động trước khi dùng.

Đây là chốt mốc staging QA và tài liệu phục hồi, không phải hoàn tất phases0–6. Không có production deploy, không có chứng nhận public readiness, không có kết quả tải200CCU trong báo cáo này.

Hướng dẫn thao tác Cloud và prompt tiếp tục chi tiết đã lưu thêm tại E:/ALL JX/NEWEST/.audit-release/final-20261114/CLOUD-NEXT-STEPS.md; đã đối chiếu trang Cloud environments chính thức ngày14/11/2026. Chưa tạo hoặc publish môi trường.


## 12. Cập nhật các bàn giao nguồn cuối đợt — chat điều phối đối chiếu

Các mốc mới trong bảng dưới là checkpoint local của từng nguồn, chưa được đưa lên staging80d4680. Không thay bảng “đã nhập” phía trên bằng các mốc này. FullSHA, nguồn gốc, đường dẫn và note được lưu ở04-SESSION-MANIFEST.json.

| Nguồn | Checkpoint code cuối đã bàn giao | Trạng thái và phần cần lưu ý | Báo cáo nguồn trong bộ tài liệu |
|---|---|---|---|
| Native/server1 | ea1380c3af8bcbeaa7ef0e546c6e084b049e5d7f | Gói tham chiếu155/156; chưa quan sát callback Lua thực trong cửa sổ155; có docs/static cập nhật013cf65 | source-handoffs/native-FINAL-HANDOFF.md |
| Quái/revive/TK | 2b4f07c7605a66a79bad0014a807eb1ca7eac04f | PvP HP/death/score/replay đã kiểm local; cần đủ chuỗi saue101; parent CMS không phải dependency | source-handoffs/combat-FINAL-HANDOFF.md |
| Map/resource/cast | 58512658f2dd9fb06f17a256d50b46a995292e5a | Resource reply94ea857, paid attack5851265;24commit/71file sauaa240; fullV2/activation vẫn mở | source-handoffs/map-FINAL-HANDOFF.md |
| Kinh tế | fc7d92dcc0a8df0201855737e745f831da343293 | E72 completion DãTẩu; E70/E71 và client quote/outbox là dependency; persistence bổ sung ở190870f | source-handoffs/economy-FINAL-HANDOFF.md |
| Hai realm | 392a0019cb008f388ef8d00bdb314cd03add6979 | H3a resolver giới hạn; native MP echo guard; H3/H4/M0–M6 còn mở; chỉ WEB VERSION subtree | source-handoffs/realms-FINAL-HANDOFF.md |

Các kết quả riêng được chủ nguồn trình bày trong handoff; không cộng chúng với test final để tạo con số nghiệm thu tổng. Root đã đọc/đối chiếu các báo cáo và pin, nhưng chưa tự chạy lại toàn bộ suite nguồn trên candidate tích hợp mới.

Bộ hướng dẫn tiếp theo:02-CAC-BUOC-TIEP-THEO.md. Hướng dẫn code cloud:03-HUONG-DAN-CODE-CLOUD.md. Các bản sao source handoff có thể còn dẫn sang dữ liệu tại worktree gốc; chúng là chỉ dẫn dependency, không phải bản sao toàn bộ code/media/native archive. Phải cấp dữ liệu đó riêng trước khi chạy lại trên cloud.

Ảnh phân tích kiểm kê mới ở images/kiem-ke-ban-giao-20261114.png. Ảnh game hotfix nguyên bản ở images/phase-1-80d4680-staging-sn-desktop.png và mobile.png; không chỉnh sửa nội dung ảnh. Chúng chỉ chứng minh phạm vi gameplay đã mô tả, không chứng minh200CCU.
