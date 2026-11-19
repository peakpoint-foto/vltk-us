# Kế hoạch khắc phục thẩm mỹ UI V5 (bản chốt sau 3 agent)

Nguồn: planner (kế hoạch nháp), explore (bản đồ code), vegeta (phản biện). Đã sửa 4 tiền đề sai của bản nháp và chuyển các quick-win thành việc đã xong.

## 0. Đã xong trong đợt này

| Việc | Commit | Ghi chú |
|---|---|---|
| Token ngữ nghĩa hết tự tham chiếu (`--v5-ok: var(--v5-ok)`) | `ffa9a9a` | Lỗi P0 do lần token hoá trước; test token giờ chặn token vòng + var chưa định nghĩa |
| Clamp nhãn thanh HP/MP (PC + mobile) | `b123d87` | Nhãn không còn vượt max; tỉ lệ thanh vốn đã clamp |
| Dời `#snh` xuống dưới thẻ nhiệm vụ, 1 dòng ellipsis | `b123d87` | Sửa “5hởn này” thật ra là 2 widget chồng nhau, không phải chuỗi dữ liệu |
| Nhãn 11px → 12px ngay tại khai báo gốc, bỏ block override trùng | `88493c2` | Hết serif <12px trong `ui-v5.css` |
| Regex lọc dòng tiến độ tiếng Việt (`\b` không match “Tiến độ:”) | `88493c2` | Hết in trùng dòng tiến độ trong thẻ nhiệm vụ C11 |
| Scrim nội dung task/xếp hạng/kết quả boss | `15e5867` | Chữ không còn nằm trực tiếp trên hoa văn |
| Landscape giữ vòng tròn kỹ năng (`border-radius: 50%`) | `15e5867` | Sửa blocker “vòng vuông” |
| Boss bar fallback `X/Y`, `tenBai` | `15e5867` | Hết `(undefined/undefined)` |
| Giao dịch: dải trạng thái không che lưới; S01 theo uid:slot | `7d138fd`, `4e570f6` | Nền tảng cho A5 |

Test hiện tại: **110 đạt / 4 trượt nền / 52 bỏ qua** (`thuoc-giai-doc`, `so-nhap-skill`, `nhapphai`, `drop-catalog`).

## 1. Nguyên tắc bằng chứng (A0 — làm trước mọi WP)

Vegeta bác đúng: kết luận từ `docs/proto/*.html` là bằng chứng giả (banphim, market, options). Từ nay:

1. **Chỉ chấp nhận ảnh runtime** từ `https://staging.vltk.us/play/?ui=v5...` hoặc server offline có tài khoản/nhân vật.
2. Mỗi ảnh phải kèm `metrics.json`: overflow, phần tử ra ngoài màn, console error, JS exception, overlap các widget `position:fixed`, wrap/clip chữ, asset 404, font thật nạp, hit size **sau scale**, gold pixel theo vùng.
3. Công cụ: **không** dùng `tools/kiem/*` (import `_round2_lab` không tồn tại). Viết `tools/ui-v5-matrix.mjs` tự chứa, dùng `puppeteer-core` + Brave có sẵn, chạy 1 lệnh.
4. Metric phải chứng minh **bắt được lỗi cố tình tạo** trước khi dùng làm cổng.

## 2. Work package còn lại

| WP | Nội dung | Loại | Ngày | Phụ thuộc |
|---|---|---|---|---|
| **A0** | Harness runtime + metrics.json (thay harness tĩnh) | Bắt buộc | 0.5–1 | — |
| **A2** | `#snh` runtime verify; MP clamp đã xong; thêm dev-warn khi `mp>mpMax`; **không** chạm resource-sync | Nhẹ | 0.5 | A0 |
| **A3** | Pipeline asset map: builder `full/index.json` (đang thiếu trong repo), tile/mini cho 37/53/225/380 dạng **webp**, test coverage tile/mini; 37 zone còn lại ra backlog | Đầu tư | 2–4/zone | A0 |
| **A4** | Bàn phím số: chốt **P2** — `win.json` Main 186×239, dời digits/00/Clear/Back theo `img.w`; bỏ rule stretch; cập nhật test `ui-v5-windows` | Nhẹ | 0.5 | A0 |
| **A5** | Trade mobile: hotfix `AddMoney/ReduceMoney` 12px → hit 44; chốt ADR list-view 44px (1.5 ngày) hoặc chấp nhận lưới 28px có ghi chú “drag cell ≠ tap target” + long-press | Đầu tư | 2.5–3 | A0, reviewer-strong |
| **A6** | Ngân sách vàng: định nghĩa “vùng”, chốt ≤1 hay ≤3, đo **pixel** (hue 35–50°, S>35%), bỏ vàng hover/viền mặc định; giữ tiêu đề + CTA + đang chọn | Đầu tư | 1.5–2 | A0 |
| **A7** | Font: sàn 12px đã xong; còn chọn family sans cho nhãn 12–13px (`--v5-font-ui`), test tràn khi đổi | Nhẹ | 0.5 | A0 |
| **A8** | Guard: overlap widget, wrap/clip, text trùng, asset/font nạp, gold pixel, DPR 1/2/3; thêm vào checklist PR (không vào `chay-tat-ca-test`) | Đầu tư | 3–5 | A0, A2–A7 |
| **A9** | Rollout: bật mặc định sau khi A0–A8 đạt; rollback `?ui=v4` | — | 0.5 | tất cả |

Tổng còn lại: **11–17 ngày người**, song song 2 executor ~7–9 ngày lịch.

## 3. Chi tiết quyết định

### A2 — dữ liệu mobile
- “5hởn này” = `#snh` (`sannhim.js:126`) xuống 2 dòng, đè `.dt-v5nv`; đã dời `#snh` xuống 132px + nowrap. Cần xác nhận runtime 390.
- MP: chỉ clamp hiển thị (đã xong). **Không sửa** `resource-sync.js`/`canonical-health.js` khi chưa có repro + reviewer-strong; thêm `console.warn` dev-only khi `mp>mpMax` để bắt nguồn.

### A3 — bản đồ (sửa tiền đề sai)
- `qc-authority` hash `map.json`, **không** hash `full/index.json`; commit map 225 không làm hỏng test. Lý do không commit: 12MB jpg + sai chuẩn (repo dùng webp).
- Repo hiện **chỉ 80/100/162** có tile+mini; 37/53/380 chỉ có `objects.json`; 225 không có gì.
- Việc đúng: khôi phục builder `full/index.json` (không có trong repo), convert sang webp, test Node “zone thành/thôn/chính phải có ≥1 tile + mini”. Không gộp 37 zone còn lại vào task thẩm mỹ.

### A4 — bàn phím số
- Toạ độ ini sai thật: `Back x=131..208` chồng cột digits 3 (113..151); `Clear 74..151` chồng `00` và `9`.
- `windows.js` đã ẩn `Back`/`00` khi runtime → ảnh harness gây hiểu nhầm. Chốt **P2**: Main 186×239, dời digits `x=8/47/86`, `00 x=60`, `Clear x=139`, `Back x=126`; bỏ stretch.

### A5 — trade mobile (không né 44px)
- Số thật: ô lưới 28px native, render ~25px; `AddMoney/ReduceMoney` 12px → 10.8px (nguy hiểm); nút footer 29px → 26px.
- Hotfix bắt buộc: `AddMoney/ReduceMoney` + footer thành vùng chạm ≥44px (CSS `::after`), trước mọi thứ khác.
- ADR: list-view 44px (1.5 ngày) **hoặc** giữ lưới 28px với ghi chú “drag cell ≠ tap target” + long-press 250ms. Không được ghi “đã đạt 44px” nếu chọn giữ lưới.

### A6 — ngân sách vàng
- Định nghĩa “vùng” = 1 cửa sổ/sheet/cụm HUD. Chốt ngưỡng (đề xuất ≤1/vùng; tài liệu cũ ghi ≤3 — phải thống nhất trước khi sửa).
- Đo pixel, không grep: đếm pixel hue 35–50°, S>35% trong vùng ảnh; so trước/sau.
- Bỏ vàng: hover ô, viền ô kỹ năng mặc định, chip, progress bar (dùng `--v5-ok`/`--v5-info`), viền avatar. Giữ: tiêu đề, CTA chính, tab/ô đang chọn. **Không đụng entry** (màn đạt nhất).

### A8 — guard thật
- Overlap pairwise: `#snh`, `#phtt`, `#btg`, `.dt-v5nv`, `.dt-bd`, `#tktt`, `#tkls`.
- Text: `scrollHeight>clientHeight`, `getClientRects().length>1` với `nowrap`, so `textContent` cha/con để bắt in trùng.
- Asset/font: `img.naturalWidth===0`, resource 404, `document.fonts.check("12px 'Andada Pro'")` + glyph tiếng Việt.
- Hit size tính **sau transform scale**; PC ≥38px, nút V5 ≥48px; mobile ≥44px trừ ngoại lệ có ADR.
- DPR 1/2/3 + zoom 115%; chụp 2 frame (t0, +300ms) và `prefers-reduced-motion` để tránh flaky.

## 4. Thứ tự thực hiện

```
A0 (0.5–1d)  →  quick-win A2/A7 + A4 P2 (1d)
             →  A5 hotfix tiền (0.5d) → A5 ADR/list-view (1.5d)
             →  A3 pipeline 1 zone (2–4d)
             →  A8 guard đầy đủ (3–5d) → A6 pixel budget (1.5–2d) → A9
```
- A4/A6/A7 cùng sửa `ui-v5.css` → chạy tuần tự, không 2 executor cùng file.
- A2 nhánh server (nếu có repro MP) tách riêng + reviewer-strong.
- A5 bắt buộc reviewer-strong (giao dịch), dù chỉ CSS hit area.

## 5. Điều kiện “đạt thẩm mỹ” (không đổi)

1. Không chữ trên hoa văn không scrim; tương phản đo pixel ≥4.5:1 (chữ thường) / ≥3:1 (chữ lớn, viền chức năng).
2. ≤1 điểm vàng mỗi vai (tiêu đề/CTA/đang chọn) mỗi vùng; một màu “thành công” duy nhất.
3. Không serif dưới 14px; mọi chữ ≥12px (sau scale).
4. Không chrome gãy: overlap widget = 0, wrap/clip = 0, `undefined` = 0, giá trị vượt max = 0, vòng kỹ năng không vuông, banphim không hở nền.
5. Ảnh runtime cho: HUD PC 1366/1280/1920, mobile 390/360, landscape 1000×500, entry 1366/390, market/chotroi/options/banphim/exchange/shop, Tống Kim + kết quả boss.
6. Test: `node tools/chay-tat-ca-test.mjs` chỉ 4 fail nền; guard A8 chứng minh bắt được lỗi cố tình tạo.
7. `?ui=v4` không đổi (so ảnh `v4-status-unchanged`).

## 6. Veto (từ vegeta)

1. Không có ảnh + `metrics.json` runtime cho item → **không được sửa**.
2. Chạm `resource-sync.js`, `canonical-health.js` hay state mana server khi chưa có repro + reviewer-strong → **veto**.
3. `tools/ui-v5-matrix.mjs` không chạy 1 lệnh trên máy sạch hoặc không chứng minh bắt được lỗi cố tình tạo → **không đưa vào DoD**.

## 7. Quyết định cần chủ dự án

1. `--v5-link`: gộp với `--v5-ok` hay giữ `#4de84d`? (đề xuất gộp).
2. A5: list-view 44px (1.5 ngày) hay chấp nhận lưới 28px + ADR long-press?
3. Ngân sách vàng: ≤1 hay ≤3 điểm/vùng?
4. Cho phép pipeline map (build webp + deploy staging) cho 37/53/225/380 — không đụng production.
