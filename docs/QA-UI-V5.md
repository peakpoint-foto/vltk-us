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

## 5. Rollout

1. QA: mở `index.html?ui=v5` và `game.html?ui=v5`, chạy matrix trên.
2. Nếu ổn: đặt `localStorage.vl_uiV5 = "1"` cho từng máy khi test nội bộ; chưa đổi mặc định production.
3. Bật mặc định (sau khi duyệt): đổi điều kiện trong `src/game/main.js` thành bật trừ khi `?ui=v4`.
4. Rollback tức thì: `?ui=v4` hoặc `localStorage.removeItem("vl_uiV5")`; không có migration dữ liệu.

## 6. Việc còn lại ngoài phạm vi đợt này

- Ảnh matrix cho màn mobile đang chơi (chat/map/settings/task/trade) cần dữ liệu server thật; đã kiểm bằng test tĩnh + CSS, chụp runtime khi có môi trường.
- E01/E03/E04/E05/E06 dùng chung theme entry ở trên; ảnh riêng chụp khi có dữ liệu nhân vật thật.
