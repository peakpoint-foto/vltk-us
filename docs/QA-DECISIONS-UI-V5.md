# Q&A chốt phương án — khắc phục thẩm mỹ UI V5

Mỗi câu: bối cảnh → phương án → chi phí/rủi ro → **đề xuất**. Số liệu lấy từ `docs/PLAN-UI-V5-AESTHETICS-REMEDIATION.md`, `docs/QA-UI-V5-AESTHETICS.md` và khảo sát code của explore.

## Bảng chốt nhanh (đề xuất)

| # | Vấn đề | Đề xuất | Chi phí |
|---|---|---|---|
| Q1 | Màu link | Gộp `--v5-link` vào `--v5-ok` | 0 |
| Q2 | Trade mobile | List-view 44px + hotfix nút tiền | 2–2.5 ngày |
| Q3 | Ngân sách vàng | Tối đa 3 vai/vùng, mỗi vai 1 điểm (tiêu đề/CTA/đang chọn) | 1.5–2 ngày |
| Q4 | Asset bản đồ | Pipeline webp staging cho 37/53/380; 225 dựng theo nhu cầu QA; không commit file lớn | 2–4 ngày/zone |
| Q5 | Bàn phím số | P2: sửa `win.json` về 186×239 + dời nút; cập nhật test | 0.5 ngày |
| Q6 | MP vượt max | Giữ clamp hiển thị (đã xong) + timebox 0.5 ngày tìm repro; không sửa server nếu không repro | 0.5 ngày |
| Q7 | Harness A0 | `puppeteer-core` + Brave, 1 lệnh, không phụ thuộc `_round2_lab` | 0.5–1 ngày |
| Q8 | Font nhãn nhỏ | `<14px` dùng sans `var(--font)`, `≥14px` Andada | 0.5 ngày |
| Q9 | Entry | **Không đụng** ngân sách vàng/font của entry | 0 |
| Q10 | Rollout | Bật mặc định sau A0/A2/A4/A5/A7/A6; map dùng fallback | 0.5 ngày |
| Q11 | Test/CI | Guard chạy tay trước release; test tĩnh trong suite | 0.5 ngày |
| Q12 | Quyền deploy staging | Cho phép deploy staging cho map/QA, không production | — |

---

## Q1 — `--v5-link` giữ riêng hay gộp?

**Bối cảnh:** `#4de84d` (link nhiệm vụ) và `#7bc47b` (`--v5-ok`) gần như cùng ngữ nghĩa “tốt/bấm được”, gây 2 sắc xanh cạnh nhau.

| Phương án | Ưu | Nhược |
|---|---|---|
| A. Gộp vào `--v5-ok` | Một sắc “tốt”; ít token; dễ đo | Link mất phân biệt rất nhẹ (đã có gạch chân `.bam`) |
| B. Giữ `#4de84d` | Giữ nguyên hiện trạng | Vi phạm “một màu thành công”; khó đo |

**Đề xuất: A.** Link đã có `text-decoration: underline` + offset, không cần khác màu. Sửa 1 dòng token + test.

---

## Q2 — Trade mobile: 44px bằng cách nào?

**Bối cảnh đo được:** ô lưới 28px native → ~25px render; `AddMoney/ReduceMoney` 12px → **10.8px**; nút footer 29px → 26px; khung 428px, viewport 487px (scale 0.9).

| Phương án | Nội dung | Chi phí | Rủi ro |
|---|---|---|---|
| **A. List-view 44px** (khuyến nghị) | Hotfix nút tiền 44px; chuyển 2 lưới thành danh sách row 44px, giữ `dataset.tha` + map row→cell trong `_cellAt`; handler không đổi | 0.5 + 1.5 ngày | TB: đụng `_cellAt`/kéo thả; cần QA 375/390/412 |
| B. Giữ lưới 28px + ADR | Hotfix nút tiền 44px; lưới chỉ để xem, nhặt bằng long-press 250ms + sheet hành động 48px | 0.5 ngày | Thấp; vẫn không đạt 44px cho lưới, phải ghi ADR |
| C. Ép landscape | Mở trade ở 1000×500 | 1 ngày | Cao: sản phẩm đang chặn xoay ngang |

**Đề xuất: A**, vì trade là luồng kinh tế, thao tác sai tốn tiền; 44px là chuẩn đã cam kết. Nếu cần ship nhanh: làm hotfix tiền (0.5 ngày) trước, list-view sau 1 sprint (B tạm thời + ADR).

**AC:** mỗi nút/row ≥44×44 sau scale; `elementFromPoint` 4 góc trả đúng; kéo thả 2 lưới vẫn đúng ô; reviewer-strong duyệt.

---

## Q3 — Ngân sách vàng: ≤1 hay ≤3 mỗi vùng?

**Bối cảnh:** `ui-v5.css` có 66 chỗ dùng vàng; tài liệu QA ghi ≤1/vùng, planner ghi ≤3/vùng (mỗi vai 1).

| Phương án | Nội dung | Ưu | Nhược |
|---|---|---|---|
| A. ≤1/vùng | Chỉ 1 điểm vàng (tiêu đề hoặc CTA) | Rất sạch, phân cấp mạnh | Mất tín hiệu “đang chọn”/CTA phụ; dễ phải dùng màu khác |
| **B. ≤3 vai, mỗi vai 1** (khuyến nghị) | Tiêu đề 1, CTA chính 1, đang chọn 1; còn lại trung tính | Giữ đủ tín hiệu, vẫn có kỷ luật | Cần bảng vùng rõ, dễ lách nếu không đo |
| C. Giữ hiện trạng | Không sửa | 0 ngày | Không giải quyết “vàng tràn lan” |

**Đề xuất: B.** Đo bằng **pixel** (hue 35–50°, S>35%), không grep. Bỏ vàng ở hover/viền mặc định/progress; giữ tiêu đề, CTA, tab/ô đang chọn. **Không đụng entry.**

---

## Q4 — Asset bản đồ: commit hay chỉ staging?

**Bối cảnh:** hash `qc-authority` chỉ khoá `map.json`, không khoá `full/index.json` (tiền đề “commit map hỏng test” là sai). Repo chỉ có tile/mini cho 80/100/162; 37/53/380 thiếu; 225 không có; chuẩn repo là **webp**.

| Phương án | Nội dung | Chi phí | Rủi ro |
|---|---|---|---|
| **A. Staging-only webp** (khuyến nghị) | Build webp 37/53/380, upload staging; 225 dựng theo nhu cầu QA; không commit file lớn | 2–4 ngày/zone | TB: pipeline builder `index.json` đang thiếu, phải viết |
| B. Commit webp 37/53 | Đưa vào repo để mọi máy có | +1 ngày | Repo phình; cần test coverage tile/mini |
| C. Hoãn | Dùng fallback minimap xám + tên bãi | 0.5 ngày | Map vẫn đen; QA không đánh giá được cảnh |

**Đề xuất: A + fallback** (nền `--v5-bg` + tên bãi khi thiếu ảnh). Không commit 225 (12MB, jpg sai chuẩn). Thêm test Node: zone thành/thôn/chính phải có ≥1 tile + mini.

---

## Q5 — Bàn phím số: P2 hay CSS?

**Bối cảnh:** toạ độ ini sai (Back 131..208 chồng cột 3; Clear chồng 00/9). `windows.js` ẩn Back/00 khi runtime, ảnh harness gây hiểu nhầm. Nền 186×239 trong khung 217×248.

| Phương án | Nội dung | Chi phí | Rủi ro |
|---|---|---|---|
| **A. P2 sửa dữ liệu** (khuyến nghị) | `win.json`: Main 186×239; digits x=8/47/86; 00 x=60; Clear x=139; Back x=126; bỏ stretch; cập nhật test `ui-v5-windows` | 0.5 ngày | TB: `win.json` sinh từ ini, lần build sau có thể ghi đè → cần ghi chú/tool |
| B. CSS-only | Dịch `Back/Clear/00` bằng `[data-n=...]` | 0.25 ngày | Art vẫn méo 17% |
| C. Ẩn Back | Bỏ chức năng xoá 1 ký tự | 0 | Mất tính năng |

**Đề xuất: A.** Sửa đúng gốc, giữ đủ chức năng; chấp nhận rủi ro build lại và ghi vào `CONTEXT.md`.

---

## Q6 — MP vượt max: chỉ clamp hay truy gốc?

**Bối cảnh:** đã clamp hiển thị. Nghi vấn gốc ở `world.js refreshStats` nhánh `hp<=0`; chưa có ảnh repro (21 ảnh đều `x/x`).

| Phương án | Nội dung | Chi phí | Rủi ro |
|---|---|---|---|
| **A. Timebox 0.5 ngày** (khuyến nghị) | Clamp (đã xong) + `console.warn` dev-only khi `mp>mpMax`; cố tạo repro; nếu có thì tách nhánh server + reviewer-strong | 0.5 | Thấp |
| B. Sửa luôn `resource-sync/canonical-health` | Đồng bộ lại mana | 1–2 ngày | Cao: 5 test `private-mana-*`, state server |
| C. Bỏ qua | Chỉ clamp | 0 | Bug gốc còn, có thể tái phát |

**Đề xuất: A.** Không chạm server khi chưa có repro artifact; nếu hết timebox mà không repro, đóng bằng clamp + issue.

---

## Q7 — Harness A0: công cụ nào?

**Bối cảnh:** `tools/kiem/*` import `_round2_lab` không tồn tại; Playwright thật ở `/Users/mac/node_modules`; `tools/*` bị gitignore.

| Phương án | Nội dung | Chi phí | Rủi ro |
|---|---|---|---|
| **A. puppeteer-core + Brave** (khuyến nghị) | Script tự chứa `tools/ui-v5-matrix.mjs`, 1 lệnh, xuất `metrics.json` | 0.5–1 ngày | Thấp |
| B. Playwright global | Sửa import sang `/Users/mac/node_modules/playwright` | 0.5 ngày | Phụ thuộc máy cá nhân, không portable |
| C. Không harness | Chụp tay | 0 | Không đo được, lặp lại lỗi cũ |

**Đề xuất: A**, kèm “chứng minh bắt được 3 lỗi cố tình tạo” trước khi dùng làm cổng (veto).

---

## Q8 — Font cho nhãn 12–13px?

**Bối cảnh:** D1 nói serif chỉ từ 14px; nhãn 12–13px hiện dùng Andada.

| Phương án | Nội dung | Ưu | Nhược |
|---|---|---|---|
| **A. Sans cho <14px** (khuyến nghị) | `--v5-font-ui: var(--font)` cho chip/số/hit label; Andada ≥14 | Đúng D1, dễ đọc | Trộn 2 font có chủ đích |
| B. Andada 12px | Giữ một font | Đồng nhất | Serif 12px nhoè, vi phạm D1 |
| C. Sans toàn bộ | Bỏ Andada | Rõ | Mất nhận diện V5 |

**Đề xuất: A.** Ghi ngoại lệ rõ trong test font.

---

## Q9 — Entry có nằm trong ngân sách vàng/font?

**Bối cảnh:** entry là màn đạt nhất (7.2/10), ít lỗi.

**Đề xuất: Không đụng entry** trong A6/A7 (chỉ sửa nếu lỗi cụ thể). Giữ làm chuẩn tham chiếu.

---

## Q10 — Điều kiện bật mặc định?

| Phương án | Điều kiện | Thời điểm |
|---|---|---|
| **A. Cổng tối thiểu** (khuyến nghị) | A0 + A2 + A4 + A5 hotfix + A7 + A6; map dùng fallback; A5 list-view có thể sau | ~5–6 ngày |
| B. Cổng đầy đủ | Tất cả A0–A8 + map 37/53 | 11–17 ngày |
| C. Bật ngay | Giữ default v4, không bật | — |

**Đề xuất: A.** Trade list-view và map asset không chặn UI; nhưng trade hotfix tiền **phải xong** trước khi bật.

---

## Q11 — Test/CI

**Đề xuất:** test tĩnh (token, scope, font, regex) vào `chay-tat-ca-test.mjs`; harness runtime chạy tay trước release + trên PR chạm `ui-v5.css` (không đưa browser vào suite Node). Baseline pixel chỉ cho màn tĩnh (login, 6 cửa sổ lõi), màn động so metrics.

---

## Q12 — Quyền deploy staging

**Đề xuất:** cho phép deploy **staging** cho CSS/map/QA (đã thực hiện nhiều lần), không đụng production/`wrangler.toml` production. Nếu map >25MB/file, dùng R2/MEDIA thay vì assets.

---

## Tổng chi phí theo phương án đề xuất

| Cụm | Ngày |
|---|---|
| A0 harness | 0.5–1 |
| A2 (clamp xong) + A7 font | 1.0 |
| A4 P2 | 0.5 |
| A5 hotfix + list-view | 2.0–2.5 |
| A6 vàng (đo pixel) | 1.5–2 |
| A3 map 37/53/380 staging | 2–4 |
| A8 guard đầy đủ | 3–5 |
| A9 rollout | 0.5 |
| **Tổng** | **11–16 ngày** (2 executor: 7–9 ngày lịch) |

Nếu chọn “cổng tối thiểu” (A0/A2/A4/A5-hotfix/A6/A7): **4–5 ngày** rồi bật mặc định; phần còn lại làm sau.
