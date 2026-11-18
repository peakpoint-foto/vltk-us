# Candidate-4 — staging nội bộ (không production)

Nhánh `codex/candidate-4-20261117` = candidate-3 + K1 (Kỳ Trân Các) + fix-nho + mục 2–5 của kế hoạch chốt 17/11. **Không có migration mới, không đổi `wrangler.staging.toml`** (trạng thái ở `hero.srv.ut`, `hero.bch`, `hero.srv.tanThu2`; `thuong_dn` đã có từ trước). Staging phải đang ở migration 0025.

## Có gì
| Nhóm | Nội dung | Xem |
|---|---|---|
| K1 | 69 món Kỳ Trân Các dùng được (server1), Tiên Thảo Lộ thường mất khi chết, chỉ số + may mắn vào máy chủ, Bảo rương đồ xanh mở được (không bán) | `docs/K1-KTC/README.md` |
| fix-nho | Ba Lăng = Hoa Sơn mob 11, hướng dẫn bang hội theo server1, chết→thoát→vào lại hồi sinh ở thành đã mở rương, Thần Tiên Tỷ Tỷ phát túi tân thủ | `claude/fix-nho-20261116-status.md` |
| Phần 2 | **Túi hồi** `ms:5131` (30 SL + 30 NL/giây, cấp < 60, không tiêu hao), **Thần Hành Phù** `ms:1266` (không hết hạn; menu thành/thôn · 38 bãi · đặt điểm hồi sinh), mục nhận riêng "Nhận Túi hồi và Thần Hành Phù" cho cả nhân vật cũ | commit b2e45ff |
| Ủy thác | Máy chủ cày thay khi vắng > 90 s lúc tự đánh ở bãi luyện công; Bạch Câu Hoàn Đặc Biệt (`ms:1157`) mở bán lại. **Công tắc `uy-thac` mặc định TẮT** | `docs/UY-THAC/README.md` |
| Nhận thưởng | Số đỏ nút Nhận thưởng (`ntc`) + báo mốc giờ online (`onlBao`) | `docs/NHAN-THUONG/README.md` |
| Nhóm A | Vòng sáng tân thủ (dưới cấp 100, trừ PK/chiến trường) + tăng ích tổ đội (bản quái chung) | `docs/NHOM-A/README.md` |

## Chạy (trên máy bạn, repo đã `git fetch`)
```
git checkout codex/candidate-4-20261117 && git pull origin codex/candidate-4-20261117
bash tools/deploy/staging-candidate-4.sh
```
Script: kiểm nhánh + SHA ≥ `24a60db` → `wrangler whoami` → dựng thư mục deploy (media pin) → sao lưu D1 → xác nhận **không có migration chờ** → kiểm secret → dry-run → gõ `DEPLOY` → kiểm tra cạnh. Dừng an toàn nếu có migration chờ lạ.

## Bật công tắc ủy thác (sau deploy, tài khoản quản trị)
Bảng quản trị → Công tắc → `uy-thac` → Bật (hoặc `POST /api/quan-tri/cong-tac {"ten":"uy-thac","bat":true}`). Tắt lại cùng cách. Khi tắt: không đo, không chốt, không thưởng.

## Checklist QA (tài khoản `qa219220_n14`, `audit_ui_161111`)
**A. Tân thủ / Thần Tiên Tỷ Tỷ**
1. Nhân vật cấp thấp: Thần Tiên Tỷ Tỷ → "Nhận Túi hồi và Thần Hành Phù" → nhận 1 lần; lần 2 báo đã nhận. Nhân vật cũ đã nhận túi phần 1 vẫn nhận được.
2. Cầm Túi hồi trong túi, cấp < 60: thanh SL/NL tự hồi ~30/giây, túi không bị trừ. Cấp ≥ 60: không hồi thêm.
3. Thần Hành Phù: chuột phải → 3 mục (thành/thôn, bãi luyện công, đặt điểm hồi sinh). Đi thành, đi bãi, đặt hồi sinh (chỉ ở thành/thôn), phù không mất. Ở Tống Kim / Phong Hỏa / bản đồ cấm: báo không dùng được. Cấp < 5: báo cần cấp 5.
4. Chết → thoát → vào lại: hồi sinh ở thành của rương đã mở.
## Trạng thái QA (cập nhật 17/11)

Checklist A–G dưới đây là **kịch bản cần chạy**, không phải bằng chứng đã đạt. Thực tế đã kiểm:

| Nhóm | Đã kiểm | Cách kiểm |
|---|---|---|
| A (1, 2) | PASS | `POST /api/tan-thu {viec:"nhan2"}` → 200, túi có `ms:5131` + `ms:1266`; gọi lại → 409 `da-nhan` |
| D (10) | PASS | bãi chưa đo → `khongDo=1`, `giay=0`, `conGiay` không đổi |
| D (8, 9 chia lô) | PASS | vắng 3 giờ, bãi đã đo → 1.999 kill/lượt, `conTiep=1`, nhịp sau chốt tiếp 1.999 kill |
| D (bãi vượt cấp) | PASS | lvl 60 ở bãi 341 → `quaCap=1`, không thưởng, không trừ giờ |
| E | Một phần | `GET /api/nhiem-vu` trả `{can:30,dem:0,daNhan:false}`; chưa kiểm UI số đỏ |
| B, C, F, G, A3–A4, D9 thật, D11–D12 | **CHƯA KIỂM** | cần nhân vật đăng nhập chạy trong game hoặc 2–8 tài khoản cho mục C |

Bản candidate-5 áp luật mới: thưởng 30 %, 2 giờ miễn phí/ngày, trần 6 giờ/ngày, BCH `ms:1157` +4 giờ, trần 4.000 kill/ngày, mỗi lượt tối đa 2.000 kill, không fallback tốc độ bãi khác, Thần Hành Phù dùng được ở 341/342.

**B. Vòng sáng tân thủ (cấp < 100)**
5. Ở thành và bãi luyện công: thanh trạng thái có "Vùng sóng tân thủ", SL/NL hồi ~50/giây, chạy nhanh hơn ~30 %. Không báo "hồi ảo" trong nhật ký cảnh báo.
6. Vào Tống Kim / Phong Hỏa: vòng biến mất (không hồi 50, không +30 % chạy). Cấp ≥ 100: không có.
**C. Tăng ích tổ đội** (2–3 tài khoản cùng đội, cùng bãi **quái chung**)
7. Icon "Tướng ích tụ đội" hiện; tốc chạy/tốc đánh +5 %/người; hồi +2/người; EXP +5 % ở mốc 2/4/6/8. Ở bản **riêng** (không chung): không có tăng ích.
**D. Ủy thác + Bạch Câu Hoàn** (bật công tắc)
8. Tự đánh (Space) ở một bãi luyện công ≥ 2 phút liên tục rồi đóng tab/thoát. Chờ > 90 s (thử 2–3 phút; cần tối thiểu 30 kill / 60 s đã đo). Vào lại: bảng tổng kết (số quái, EXP, tiền, đồ giữ/bán), nhân vật được cộng thật. Giờ còn lại hiển thị.
9. Quay lại ngay lần 2 mà chưa tự đánh: không có biên nhận thứ hai.
10. Bãi chưa đo đúng bãi đó: báo lý do, không trừ giờ (bản candidate-5: không còn lấy mẫu bãi khác). Bãi quái vượt cấp quá 20: báo quá cấp, không thưởng, không trừ giờ.
11. Quá 2 giờ miễn phí: báo hết giờ + gợi ý Bạch Câu Hoàn. Mua Bạch Câu Hoàn Đặc Biệt ở Kỳ Trân Các (10 xu), dùng: +4 giờ; rê chuột thấy giờ còn; trần 6 giờ/ngày, trần 4.000 kill/ngày, mỗi lượt chốt tối đa 2.000 kill. (Dùng công cụ thử `quan-tri/uy-thac` để thử nhanh không phải chờ.)
12. Tự đánh nhưng **không** thoát (còn online): không ủy thác. Đánh tay (Space tắt) rồi thoát: không ủy thác.
**E. Nhận thưởng**
13. Nút Nhận thưởng có số đỏ đúng số phần đang chờ (đăng nhập, mốc cấp, online, phúc duyên); nhận xong số giảm ở nhịp kế. Đủ mốc 1 giờ online (cấp ≥ 150): một dòng tin "Online nhận thưởng…".
**F. Kỳ Trân Các (K1)** — mua và dùng vài món (Tiên Thảo Lộ, hoàn, Bảo rương đồ xanh mở được); Phi Phong, Kim Tê, Bảo rương đồ xanh **không bán**.
**G. Hồi quy** — đánh quái 5 phút vẫn ăn EXP (F1); mở Minh Chủ, Tự làm, Nhặt chia sẻ không lỗi 500.

## Chưa làm / ẩn (ghi để QA không báo nhầm)
- **Phi Phong** `ms:15`: ẩn, chờ chủ dự án chọn 1 kiểu áo khoác từ danh sách ảnh (kho ảnh áo khoác không có trong repo web).
- **Kim Tê**: ẩn (chưa có hệ độ bền). **Bảo rương đồ xanh**: mở được, không bán.
- **Thần Hành Phù**: 2 mục "Tìm Boss Đại/Tiểu Hoàng Kim" ẩn (chưa có hệ boss). Icon đang dùng tạm icon Thổ Địa Phù (thiếu `chaotingzhaoshu`). Tên hiển thị túi hồi "Túi hồi tân thủ" do mình đặt (server1: "Tân Thủ Đan").
- Chỉ số trạng thái ngoài sát thương (máu tối đa, kháng…) vẫn do client áp.
- Ủy thác: số tinh anh/thủ lĩnh (50/250) lấy từ trợ giúp client; sự kiện tháng, Tiên Thảo Lộ không tính vào ủy thác.
- `travel-authority-runtime.mjs` không chạy được trong môi trường Claude (lỗi `convertV4MiniflareOptions` của miniflare probe) — lỗi môi trường, cũng xảy ra ở nhánh gốc.

## Test (workspace Claude, `--import ./backend/test/register.mjs`)
`uy-thac` 13 · `uy-thac-nhip` 11 · `ntc-onl` 7 · `nhom-a` 7 · `nho-phan2` 7 · `nho-phan2-runtime` 16 (Worker thật) · `k1-vat-dung` 31 · `k1-phan2` 15 · `k1-ktc-runtime` 3 (Worker thật) · `e09-khong-bang-chung` 8 · `tan-thu`, `ba-lang`, `death-relog`, `travel-catalog`: PASS.
