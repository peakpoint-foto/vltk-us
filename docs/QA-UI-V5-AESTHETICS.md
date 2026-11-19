# Đánh giá thẩm mỹ UI V5 — vòng 2 (2026-11-18)

Hội đồng: 3 agent độc lập — reviewer desktop, reviewer mobile/landscape, vegeta (phản biện).
Phạm vi: 20+ ảnh trong `docs/qa/ui-v5`, code `src/game/ui-v5.css` (624 dòng), `hud-pc.css`, `game.css`, `dienthoai.js`, `bosstg.js`.

## 1. Điểm

| Khu vực | Reviewer desktop | Reviewer mobile | Vegeta | Tổng hợp |
|---|---|---|---|---|
| HUD PC | 6.5 | — | 4 | 5.5 |
| Cửa sổ lõi (6) | 6 | — | 3.5 | 5 |
| Cửa sổ nhóm 2–5 | 5 | — | 3.5 | 4.5 |
| HUD/panel mobile | — | 6–6.5 | 4 | 5.5 |
| Giao dịch / trạng thái | — | 5 | — | 5 |
| Entry E01–E07 | 7.5 | 7 | 7 | **7.2** |
| Sự kiện / boss | 6 | — | — | 6 |
| Landscape | — | 7 | 1 (trước fix) | 5 |
| **Tổng** | **6.3** | **6.4** | **4.5** | **≈5.8 / 10 — CẦN CHỈNH** |

Điểm mạnh thống nhất: entry (login) là màn duy nhất “đạt V5 thật”; thẻ nhiệm vụ C11 gọn; khung sự kiện/Tống Kim rõ; có token + flag rollback.

## 2. Vấn đề đồng thuận (trước fix)

| # | Vấn đề | Mức | Nguồn |
|---|---|---|---|
| 1 | Landscape: rule V5 ép `border-radius: 8px` đè `50%` của game.css → vòng kỹ năng thành ô vuông | Blocker | Vegeta |
| 2 | Chữ nội dung nằm trực tiếp trên hoa văn in sẵn của task/xếp hạng/boss → tương phản kém | Blocker | Vegeta, desktop |
| 3 | 4 sắc xanh lá khác nhau cho cùng nghĩa “tốt” (#7bc47b, #4de84d, #7bff57) | Major | Vegeta |
| 4 | 6 nhãn 11px dùng serif (vi phạm D1 “<12px không dùng Andada”) | Major | Desktop, vegeta |
| 5 | Bàn phím số: ảnh nền 186px trong khung 217px → hở nền; nút Back đè lưới phím (ini gốc) | Blocker/Major | Desktop |
| 6 | Boss bar hiện `(undefined/undefined)` vì server gửi `x/y`, client đọc `X/Y` | Blocker | Desktop |
| 7 | Phong Hỏa `#phkq` đè khung xếp hạng | Major | Desktop |
| 8 | HUD mobile: giá trị MP vượt max (255/115), chuỗi nhiệm vụ “5hởn này”, minimap đen | Major | Vegeta, mobile |
| 9 | Giao dịch mobile: ô vật phẩm ~22px (<44) do thu nhỏ cửa sổ 428×376 | Major | Mobile |
| 10 | Chat/Hệ thống mobile “phẳng” hơn khung đá Nhiệm vụ/Giang hồ | Major | Mobile |

Ghi chú: một số ảnh desktop là harness tĩnh (`docs/proto/windows.html`) nên market/chợ trời/checkbox trống **không phải lỗi runtime** — cần chụp runtime trước khi kết luận.

## 3. Đã sửa ngay trong đợt này

| Fix | File | Ảnh |
|---|---|---|
| Landscape giữ vòng tròn kỹ năng | `ui-v5.css` rule `body.dt.dt-ngang.ui-v5 #jxhud .jx-bot > .dt-o { border-radius: 50%; }` | — |
| Scrim đọc chữ cho task/xếp hạng/kết quả boss (giữ viền tranh) | `ui-v5.css` `::before` inset 38/8/44 | `aesthetics/w-task-scrim.png` |
| Một sắc “thành công” cho HUD | `ui-v5.css` `.jx-lv,.jx-rank → var(--v5-ok)` | — |
| Nâng nhãn 11px → 12px (chip, nhiệm vụ, S01, hồi chiêu) | `ui-v5.css` | — |
| Token hoá màu ngữ nghĩa: `--v5-ok/err/info/hot/link/track/input` | `ui-v5.css` | — |
| Test token chặn hard-code màu ngữ nghĩa | `backend/test/ui-v5-tokens.mjs` | — |
| Bàn phím số: kéo nền client phủ kín khung | `ui-v5.css` `[data-w5="banphim"] background-size:100% 100%` | `aesthetics/w-banphim-stretched.png` |
| Boss bar fallback `X/Y`, `tenBai` | `src/game/bosstg.js` | — |
| Phong Hỏa xuống dưới, không đè xếp hạng | `ui-v5.css` `#phkq { bottom: 96px }` | — |
| Chat mobile cùng chất liệu panel + viền | `ui-v5.css` `.dt-chatp` | — |
| Entry: lỗi/chú thích cùng font V5 12px | `ui-v5.css` `.lg-err/.lg-note` | — |

## 4. Backlog ưu tiên (chưa sửa)

1. **Dữ liệu mobile sai**: MP > max, chuỗi “5hởn này”, minimap đen — bug dữ liệu/asset, không phải CSS.
2. **Giao dịch mobile <44px**: cân nhắc mở trade ở chế độ ngang hoặc scale 1.2× riêng cửa sổ exchange.
3. **Bàn phím số**: nút Back đè lưới phím do ini gốc — cần sửa ini hoặc ẩn Back, dùng Hủy.
4. **Ngân sách vàng**: giảm viền vàng từng ô kỹ năng/vật phẩm, chỉ giữ vàng cho tiêu đề + CTA + ô đang chọn.
5. **Chụp runtime market/chợ trời/options** để loại trừ artefact harness.
6. **Map 37/225 trên staging**: gói bản đồ thiếu gây nền đen; cần build/upload asset.

## 5. Kết luận

- **Chưa gọi là “đạt thẩm mỹ”**: điểm tổng hợp ~5.8/10; reviewer mobile/desktop đều kết luận CẦN CHỈNH, vegeta REJECT.
- Sau 9 fix ở mục 3, các blocker nhìn thấy (landscape vuông, chữ trên hoa văn, boss undefined, phkq đè) đã xử lý; còn backlog dữ liệu/asset và ngân sách vàng.
- Điều kiện tối thiểu để duyệt thẩm mỹ: (1) không còn chữ trên hoa văn không scrim; (2) ≤1 điểm vàng/vùng, một màu “thành công”, không serif <12px; (3) không còn chrome gãy (vòng vuông, 255/115, chuỗi hỏng) và test token phải chặn màu hard-code (đã bật).
