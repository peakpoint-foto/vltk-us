# QA & rollout — UI V5 (`uinew.pen`)

Nhánh: `feat/ui-v5`. Mặc định **tắt**; bật bằng `?ui=v5` hoặc `localStorage.vl_uiV5 = "1"`; tắt bằng `?ui=v4`.

## 1. Trạng thái work package

| WP | Nội dung | Commit |
|---|---|---|
| WP0 | Andada Pro self-host, token/component C01–C06, flag, test token | `578430c` |
| WP1 | HUD PC: thẻ nhiệm vụ C11, panel chat tối | `578430c` |
| WP3 | Shell 42 cửa sổ (`data-w5` + `PC_WINDOWS` đủ nhóm 1–5), S01/S02, sửa nền “Nhân vật” | `faa8955` + WP3b |
| WP4 | Auto 7 tab A01–A07, giữ key `hero.auto` | `2b3d298` |
| WP5 | 12 trạng thái S02 (`hoiV5`), info2/msgsel/describe/tienDo | `b55928a` |
| WP2 | HUD mobile + V4-flat: header/tab/action 44px, thẻ nhiệm vụ gọn, chat/map/settings/task/trade/landscape | `000bd4b` |
| WP6 | Entry E01–E07: nền tối + vàng, Andada Pro, pending đăng nhập/tạo nhân vật | `f921dcf` |
| WP7 | Sự kiện: Tống Kim `#tktt/#tkls/#tkcb/#tkkq`, Phong Hỏa `#phkq`, kết quả boss `btgkq` | (commit WP7) |
| WP8 | QA tĩnh + ảnh matrix + tài liệu rollout | (commit WP8) |

## 2. Test

```
node tools/chay-tat-ca-test.mjs
```

Test V5 đã đăng ký trong `tools/chay-tat-ca-test.mjs`:

| Test | Nội dung |
|---|---|
| `ui-v5-tokens` | token, C01–C06, C11, Andada Pro, flag, load order |
| `ui-v5-windows` | `data-w5`, 6 kích thước `PC_WINDOWS`, asset client, tiêu đề “Nhân vật” |
| `ui-v5-auto-tabs` | 7 tab, key `hero.auto` đọc/ghi + `chuanAuto` ổn định |
| `ui-v5-states` | `hoiV5`, 8 nhóm trạng thái S02, utility empty/pending/error |
| `ui-v5-mobile` | skin mobile, action 44px, thẻ nhiệm vụ, TREN/TAB/CO_MD, landscape |
| `ui-v5-entry` | theme E01–E07, pending, giữ `Net.login`/`Net.create` + ID form |
| `ui-v5-events` | skin Tống Kim/chiến báo/Phong Hỏa/kết quả boss, dữ liệu Vượt Ải/Dã Tẩu giữ nguyên |
| `ui-v5-hud` | top frame client, 7 tab chat, dải minimap, Tự đánh bật/tắt, ô dùng nhanh + hồi chiêu |
| `ui-v5-overlay` | chạy thật `htmlTrangThai` (escape), `viTriTrangThai` (dải 22px/đầy đủ/mặc định), `pcCua` (V4 300×447 vs V5 318×438) |
| `ui-v5-qa` | mọi selector scope `body.ui-v5`, hit 44/48px, flag mặc định tắt, 10 test đã đăng ký |

4 test trượt ngoài danh sách cho phép là lỗi môi trường có sẵn, không do V5:

- `thuoc-giai-doc`, `so-nhap-skill`, `nhapphai`: `ReferenceError: addEventListener is not defined` tại `src/game/net.js:235` khi import dưới Node 26 (test dùng `net.js`).
- `drop-catalog`: KNOWN_FAIL trong registry.

## 3. Matrix ảnh

Ảnh lưu tại `docs/qa/ui-v5/` (chụp bằng Brave headless, scale 1).

| Ảnh | Viewport | Nội dung |
|---|---|---|
| `e02-login-1366.png` | 1366×900 | E02 đăng nhập V5: nền tối, khung panel, nút vàng 48px, Andada Pro |
| `e02-login-390.png` | 390×844 | E02 mobile: form 312px, không tràn, hit 48px |
| `p01-hud-1366.png` | 1366×900 | HUD PC + thẻ nhiệm vụ C11 |
| `p01-hud-1280.png` | 1280×800 | HUD PC co theo bề ngang, không cắt |
| `w-status.png` | 1366×900 | Nhân vật 318×438, nền client, tiêu đề “Nhân vật” |
| `w-items.png` | 1366×900 | Đồ dùng 214×474, neo phải |
| `w-skills.png` | 1366×900 | Võ công 205×376 |
| `w-task.png` | 1366×900 | Nhiệm vụ 433×440, nền client |
| `w-system.png` | 1366×900 | Hệ thống 213×180 |
| `w-options.png` | 1366×900 | Tùy chọn 205×252 |
| `s02-state.png` | 1366×900 | S02-1 “Không đủ Xu”: tiêu đề đỏ, thân muted, 2 nút |
| `w-exchange.png` | 1366×900 | Giao dịch 428×376 (nhóm 3) |
| `w-shop.png` | 1366×900 | Cửa hàng 211×430 (nhóm 4) |
| `w-market.png` | 1366×900 | Kỳ Trân Các 560×476 (nhóm 3) |
| `w-portrait.png` | 1366×900 | Chọn chân dung 428×376 (nhóm 2) |
| `w-banphim.png` | 1366×900 | Bàn phím 217×248 (nhóm 4) |
| `w-chotroi.png` | 1366×900 | Chợ Trời 579×524 (nhóm 5) |
| `s01-items-empty.png` | 1366×900 | S01 “Túi trống” phủ lưới ô đồ |
| `s01-trade-locked.png` | 1366×900 | S01 “Đối phương đã khóa”: dải trên đỉnh cửa sổ, **không che lưới** |
| `s01-trade-locked-items.png` | 1366×900 | Cùng trạng thái với vật phẩm thật ở hàng đầu: dải 32–50, lưới bắt đầu 53 — không giao nhau |
| `v4-status-unchanged.png` | 1366×900 | `?ui=v4`: Nhân vật 300×447 + nền cũ — chứng minh flag tắt không đổi |

## 3.1. Review

| Loại | Kết quả | Đã sửa |
|---|---|---|
| Routine reviewer | REQUEST CHANGES | Gate `PC_WINDOWS` theo flag (`pcCua`, bảng V4 riêng); commit; thêm test chạy thật `ui-v5-overlay`; sửa khóa cuộn `trothu`; bỏ `_danh` dead code; guard `H._nvV5Goc` |
| Reviewer-strong (entry/trade) | REQUEST CHANGES → sửa → xin review lại | Dải trạng thái đặt trên đỉnh cửa sổ (32–50, lưới từ 53) thay vì phủ lưới; phân biệt “chờ bạn xác nhận” vs “đã xác nhận”; cờ `dangTao` giữ khóa khi Hủy rồi mở lại màn tạo, nhả cờ khi request xong/lỗi |

## 4. Kiểm tra tương tác (D7)

- Flag off: mọi rule V5 không áp dụng; CSS cũ giữ nguyên (test `ui-v5-qa` kiểm scope).
- Flag on: `hover/focus-visible` cho nút entry, `:disabled` cho pending; `aria-pressed` cho chọn nhân vật/máy chủ/giới tính.
- Hộp thoại S02 luôn có nút thoát (`ok` mặc định “Đóng”, `hoiV5` chuyển `huy = null`).
- Mobile: action 44px, Tự đánh 44px, Báo lỗi dời xuống dưới; thẻ nhiệm vụ chạm mở Giang hồ.
- Không đổi handler/API: `Net.login`, `Net.create`, `doItem`, `hero.auto`, `ketQuaBoss` giữ nguyên (test đối chiếu).

## 4.1. Ghi chú kỹ thuật đã kiểm

- Vị trí cửa sổ V5 dùng hệ 1600×900: `left = ini.x` khi `pc.x = ini.x + 288` (đo tại 1366×900, 1280×800, 1920×1080 — `layoutPc` dùng `(innerWidth − 1600)/2` và `root.left = (innerWidth − 1024)/2`).
- `giupdohinh` không có `Main.img` (dùng `keyboardImage`/`wuxingImage` do JS vẽ) — runtime mở đủ 42 cửa sổ, chỉ cửa sổ này không có background tĩnh, đúng thiết kế.
- CI: runner mặc định trả exit 1 vì 4 test nền (`thuoc-giai-doc`, `so-nhap-skill`, `nhapphai`, `drop-catalog`). Chạy với `KNOWN_FAIL=thuoc-giai-doc,so-nhap-skill,nhapphai,drop-catalog` để exit 0; nhánh không sửa `src/game/net.js`.
- V4: `_ktcMua` giữ nguyên câu `bao` có `<color=yellow>` khi flag tắt; chỉ V5 mới dùng `hoiV5`.
- `Net.create` không có timeout (hành vi cũ): nếu máy chủ không trả lời, nút giữ “Đang tạo…” tới khi có phản hồi — nên thêm timeout client ở task riêng.
- Ảnh sự kiện: `docs/qa/ui-v5/events-overlays.png` (Tống Kim `#tktt/#tkls`, chiến báo `#tkcb`, xếp hạng `#tkkq`, Phong Hỏa `#phkq`) dựng từ đúng class/markup của `tongkim.js`/`windows.js` + CSS V5.

## 4.2. Runtime QA trên server cục bộ (2026-11-17)

**Môi trường**
- Server: `node server-offline.mjs` (cổng 3000). Đã bổ sung cho QA: `POST /api/drink-stream` trả hợp đồng hiện tại (`drinks.v=2` + `character {cid,ver,epoch}` + `travel`), stub WebSocket `/api/ws` (bắt tay 101), header `Service-Worker-Allowed: /` cho `src/sw.js`.
- Tài khoản mặc định của server offline; nhân vật QA `QA V5` (Vô Môn Phái, cấp 1) lưu trong `save.json` (không commit).
- URL: `index.html?ui=v5&dt=1`. Điện thoại dọc 390×844 (CSS layout 487×1054 do cỡ giao diện 0,8); ngang 1000×500 (CSS 1250×625).

**Kết quả đo (automation Brave headless, `puppeteer-core`)**

| Hạng mục | 390×844 | 1000×500 |
|---|---|---|
| Tràn ngang | 0 (`scrollWidth = 487 = innerWidth`) | 0 (`1250 = 1250`) |
| Phần tử ra ngoài màn | 0 (`over = []`) | 0 (`over = []`) |
| Console error không phải 404 | **0** | **0** |
| JS exception | **0** | **0** |
| 404 | 201 đường dẫn asset (jxchar 64, map 64, npc 33, icon 13, tao_nv 11, fx 4, fonts Inter 3…) | cùng bộ |

Không có 404 nào thuộc `ui-v5.css`, `andada-pro-*.woff2` hay file V5 — font Andada Pro tải thành công.

**Ảnh runtime** (`docs/qa/ui-v5/runtime/`)
- `mobile-390-hud.png` — vào game thật: header (chân dung, tên, hệ, HP/MP, EXP, Xu), thẻ nhiệm vụ C11 “Sơ nhập … 3/3”, minimap, Tự đánh: Tắt, Báo lỗi, joystick, ô dùng nhanh, 5 thẻ.
- `mobile-390-chat.png` — chat toàn màn, 7 tab (Tất cả/Mật/Đội ngũ/Phòng/Bang hội/Môn phái/Khác), ô gõ + gửi.
- `mobile-390-map.png` — bản đồ lớn trong khung V5 (canvas đen vì asset bản đồ thiếu trong bản checkout này).
- `mobile-390-giangho.png` — Giang hồ: lưới 12 chức năng + “Việc cần làm”.
- `mobile-390-nhiemvu.png` — cửa sổ Nhiệm vụ client, chip “Về trả”, link NPC màu vàng.
- `mobile-390-settings.png` — Hệ thống: THOÁT / GIÚP ĐỠ / TÙY CHỌN.
- `mobile-390-taskcard.png` — chạm thẻ nhiệm vụ mở Giang hồ.
- `landscape-1000x500-hud.png` — màn ngang (bật `localStorage.vl_dtNgang=1`): header gọn, minimap, cụm ô bên phải, joystick/chat trái.
- `landscape-1000x500-nhiemvu.png` — Nhiệm vụ giữa màn, cột thẻ trái.
- `landscape-1000x500-blocked.png` — mặc định sản phẩm (16/11) **chặn xoay ngang**: “Xoay điện thoại về chiều dọc để chơi”.
- `v4-390-giangho.png`, `v4-390-chat.png` — đối chiếu V4: Giang hồ cũng phủ hàng ô dùng nhanh và có dòng “Nội 0/10…” đè — **lỗi có sẵn, không do V5**.

**Chặn / chưa chụp được (cần backend thật)**
- **Giao dịch**: bấm “Giao dịch” trong Giang hồ không mở khung vì server offline không có đối tác/phiên giao dịch; ảnh `mobile-390-giaodich.png` ghi lại trạng thái này. Trạng thái S01 đã kiểm bằng harness (`s01-items-empty.png`, `s01-trade-locked-items.png`).
- **Tống Kim / boss thật**: offline không có `/api/tong-kim`, boss thế giới hay quản trị trận; “Hoạt động” chỉ mở Hướng dẫn hoạt động với dữ liệu “chưa rõ” (`mobile-390-hoatdong.png`). Cần backend/D1 thật để chụp “dữ liệu thật hiển thị đúng”.
- **Asset bản đồ/nhân vật**: checkout này thiếu `assets/web/jxchar`, `assets/web/map`, một phần `npc/icon` → cảnh và bản đồ đen; không ảnh hưởng lớp UI V5.

## 4.3. QA trên staging thật (`staging.vltk.us`, 2026-11-17)

**Triển khai**
- Nhánh `feat/ui-v5` deploy lên Worker `vltk-web-staging` (`npx wrangler deploy --config backend/wrangler.staging.toml`), version `7e01a48f-5495-4012-9905-eb7d821a1d9c`; `/src/game/ui-v5.css` trả 200, `main.js` có flag `vl_uiV5`.
- `.assetsignore` chặn `uinew.pen`/`uinew-assets/` khỏi asset công khai.

**Tài khoản QA (staging allowlist)**
- `qa219220_n14` — nhân vật `QA Combat N14` (cấp 100, Biện Kinh), tạm bật `admin=1` để mở/kết thúc trận Tống Kim, **đã trả `admin=0`**.
- `finalqa_20261114` — nhân vật `FinalQA`, dùng làm đối tác giao dịch.
- Mật khẩu 2 tài khoản QA được đặt lại cho đợt kiểm này (PBKDF2-SHA256 100k vòng, salt mới); chủ dự án nên đổi lại nếu cần.

**Kết quả đo**

| Hạng mục | 390×844 | 1000×500 (landscape, `vl_dtNgang=1`) |
|---|---|---|
| Tràn ngang | 0 (`487 = 487`) | 0 (`1250 = 1250`) |
| Phần tử ra ngoài màn | 0 (`over = []`) | 0 (`over = []`) |
| Console error ngoài 404 | **0** | **0** |
| JS exception | **0** | **0** |

404 trên staging là asset thiếu sẵn (map/npc/icon), không có `ui-v5.css`/Andada Pro.

**Ảnh runtime staging** (`docs/qa/ui-v5/runtime/`)
- `staging-mobile-390-hud.png` — vào game thật: header, thẻ nhiệm vụ “Săn Kim Bảo Phái … 0/3”, minimap, Tự đánh, joystick, ô dùng nhanh.
- `staging-mobile-390-chat.png`, `staging-mobile-390-map.png`, `staging-mobile-390-giangho.png`, `staging-mobile-390-nhiemvu.png` (nhiệm vụ “Sơ nhập” + chip “Về trả”), `staging-mobile-390-settings.png`.
- `staging-trade-390-pending.png` — giao dịch thật với `finalqa_20261114`, S01 “Chờ đối phương”.
- `staging-trade-390-locked.png` — đã bấm Đồng ý, S01 “Chờ xác nhận”.
- `staging-tongkim-390-battle.png` — vào chiến trường Tống Kim thật (zone 380), bảng `#tktt` V5: Tống/Kim, nguyên soái, bot sống, phe bạn.
- `staging-tongkim-1280-result.png` — cùng trận đã kết thúc: “Kết quả — Tống thắng”, 227 vs 106, “Về Biện Kinh 0:27”; HUD PC + C11 nhiệm vụ.
- `staging-landscape-1000x500-hud.png`, `staging-landscape-1000x500-nhiemvu.png` — màn ngang trên staging (bật `vl_dtNgang=1`): bảng Tống Kim dời xuống dưới dòng FPS/Mạng, không đè cụm ô kỹ năng; tràn 0, console error ngoài 404 = 0.

**Boss thế giới (`btgkq`) — đã chụp khung kết quả thật**
- Dựng bản đồ bãi 225 từ client gốc `/Volumes/JXSERVER FULL/ALL JX/Client_VLTK` bằng `tools/giai-ma-map/dung-ban-do-tam.py 225 '西北北区\\沙漠迷宫\\沙漠山洞1'` (11520×5760, 69 tile, 1349 vật thể), thêm `maps['225']` vào `full/index.json` và deploy staging. Bản đồ chỉ dùng cho QA, **không commit** (file lớn + hash bản đồ bị khoá trong `qc-authority`); rebuild bằng lệnh trên rồi deploy.
- Boss sinh thật (Đơn Tư Nam 200.000; Tuyền Cơ Tử/Đường Bất Nhiễm 1.800.000; Trương Tông Chính 20.000.000) — `staging-boss-bar-zone225.png`.
- Sửa lỗi thưởng (`4e570f6`): `boss.js` ghi sát thương + hàng chờ thưởng theo **uid:slot** (ổn định), giữ `tenByUid` để hiển thị, không trả khoá nội bộ ra client; `/nhip` lấy `uid`/`ten` từ hiện diện. Test `backend/test/boss-reward-uid.mjs`.
- Ảnh `staging-btgkq-1280.png`: khung `btgkq` thật — “Xếp hạng”, “QA Combat N14”, “Bạn: hạng 1/0 — 100% sát thương”, “Thưởng xếp hạng 30.000.000 kinh nghiệm”, ô thưởng, nút Đóng; HUD V5 + bản đồ 225 hiển thị.
- Đã dùng hook QA staging để hạ boss tức thời; hook đã **gỡ khỏi mã** trước khi commit.
- Lưu ý: reviewer-strong chỉ ra phần thưởng boss hiện chỉ là thông báo/khung, chưa ghi EXP bền vững vào nhân vật — hạn chế có sẵn, cần task riêng (receipt/claim) nếu muốn cộng thật. Durable Object giữ code cũ tới khi bị evict, nên đổi room name khi cần test bản mới.
- Tống Kim đã có kết quả thật (`staging-tongkim-1280-result.png`).

## 4.4. Bản đồ QA (A3) và rollout (A9)

- Đã dựng webp staging-only cho 37/53/380/225 bằng `tools/ui-v5-map-build.mjs`; deploy staging bằng `tools/deploy/ui-v5-staging.sh` (tự build/meta, deploy, rồi trả `full/index.json` về HEAD bằng trap). Script hỗ trợ `--reuse` (chỉ vá index) và `--skip-deploy` để kiểm.
- **Không commit** file bản đồ (≈95MB) và không commit `full/index.json` đã vá; script deploy tự revert index. Lần deploy thường sẽ **xoá map khỏi staging** → dùng `tools/deploy/ui-v5-staging.sh` khi cần QA map.
- Đo mobile 390: `.dt-v5nv` = (4,88)-(158,115), `#btg` = (100,116)-(387,158) → **không giao** (cách 1px), metrics `boxes` ghi lại; overlap pair đã gồm boss bar + FPS.
- `hud.js drawMinimap` nền fallback `#14201a` thay vì đen khi thiếu ảnh.
- A9: `main.js` bật V5 mặc định (`?ui=v4` hoặc `localStorage.vl_uiV5=0` để tắt); test `ui-v5-qa` cập nhật. Người duyệt: chủ dự án (Q10, 18/11/2026).
- 4 test trượt nền: `thuoc-giai-doc`, `so-nhap-skill`, `nhapphai` (import JSON attribute trên Node 26) và `drop-catalog` (thiếu icon data) — không file nào trong nhánh sửa.
- Metrics sau A0/A8: desktop 1366, mobile 390 (inner 487), landscape 1000 (bật `vl_dtNgang`) đều `minFont 12`, `serifSmall 0`, `overlap []`, `offscreen []`; ảnh `matrix-*.png`.

## 5. Rollout

1. QA: mở `index.html?ui=v5` và `game.html?ui=v5`, chạy matrix trên.
2. Nếu ổn: đặt `localStorage.vl_uiV5 = "1"` cho từng máy khi test nội bộ; chưa đổi mặc định production.
3. Bật mặc định: **đã bật** trong `src/game/main.js` theo quyết định Q10 (chủ dự án, 18/11/2026) — V5 mặc định, `?ui=v4` để tắt. Production chỉ nhận khi release nhánh này.
4. Rollback tức thì: `?ui=v4` hoặc `localStorage.setItem("vl_uiV5","0")` rồi tải lại; không có migration dữ liệu (bỏ `removeItem`, vì bây giờ xoá khoá sẽ bật lại V5).

## 6. Việc còn lại ngoài phạm vi đợt này

- Ảnh matrix cho màn mobile đang chơi (chat/map/settings/task/trade) cần dữ liệu server thật; đã kiểm bằng test tĩnh + CSS, chụp runtime khi có môi trường.
- E01/E03/E04/E05/E06 dùng chung theme entry ở trên; ảnh riêng chụp khi có dữ liệu nhân vật thật.
