# K1 — Kỳ Trân Các bán vật phẩm máy chủ không cho dùng

Nhánh `fix/k1-ktc-20261116`, gốc `codex/candidate-3-20261116` (`b8ac78d`). Chỉ push nhánh mới; deploy staging do chủ dự án chạy.

## Lỗi
- Client dùng mọi vật phẩm qua `POST /api/do {act:"dung"}` (`main.js dungVat`). Worker chỉ xử lý thư Sơ nhập và Tử Mẫu Lệnh;
  mọi món khác trả 409 "Vật phẩm này chưa có cách sử dụng trên máy chủ". `muaKtc` vẫn bán.
- Probe trên code candidate-3 (Worker thật, workerd + D1 cục bộ): 65/65 món bán bằng Xu mua được (2.520 Xu), chỉ 1 món dùng được.
- Nguyên nhân gốc: client viết cho máy chủ Node cũ `may-chu/do.js` (dự án game-moi) — phần công dụng vật phẩm không được port sang Worker.
- `server-offline.mjs` trả `{ok:true}` cho `dung` mà không làm gì nên thử offline trông như dùng được.

## Sửa
| Commit | Nội dung |
|---|---|
| `feat(k1): công dụng vật phẩm…` | `backend/src/vat-dung.js` + `vat-dung.json` (`tools/chuan-hoa/vat-dung.mjs --sinh/--kiem`), nối vào `api/do.js`; trạng thái vật phẩm lưu hạn ở `hero.srv.buffHet`, trả `hero.buff` (giây còn lại) ở `/api/do` và `/api/nhip`; nhịp nhân kinh nghiệm theo Tiên Thảo Lộ |
| `fix(k1): ngừng bán…` | `thanh.js` từ chối `muaKtc`/`muaPd` món chưa cài; `svInfo().luat.ktcAn`; `windows.js` ẩn các món đó |
| `fix(offline)…` | offline trả 409 cho `dung` |
| `test(k1)…` | `backend/test/k1-vat-dung.mjs`, `backend/test/k1-ktc-runtime.mjs` |

## Luật đã cài (nguồn: `server clone/server1/script`)
| Loại | Script server1 | Luật |
|---|---|---|
| Sách võ công (28) | `item/skillbook.lua` | đúng phái, cấp ≥ 80, chưa có chiêu → học chiêu (cấp 1; cấp 0 với 351/390/391/394/332). Không tốn điểm kỹ năng |
| Đại Thành Bí Kíp 90 / 120 | `item/dachengmiji_90.lua`, `_120.lua` | hỏi chọn chiêu đã học có cấp < 20 → cấp 20 (bảng 90 riêng, không có 351/390/391/394/332) |
| Bí quyết kỹ năng 120 | `task/lv120skill/item/lv120skillbook.lua` | có phái, cấp ≥ 120, chưa học chiêu 120 → chiêu 120 cấp 1 |
| Võ Lâm Mật Tịch | `item/wulin-miji.lua` | cấp ≥ 80, tối đa 15 lần → +1 điểm kỹ năng (`hero.mt`) |
| Tẩy Tủy Kinh | `item/xisui-jing.lua` | cấp ≥ 80, tối đa 15 lần → +1..5 tiềm năng theo cấp 80–89 |
| Thiết La Hán | `item/tie-luohan.lua` | cấp ≤ 130; kinh nghiệm theo bậc cấp + số ngẫu nhiên; tối đa 150.000.000/ngày |
| Tiên Thảo Lộ / Đặc Biệt | `item/xiancaolu.lua`, `xiancaolu_special.lua` | x2 kinh nghiệm 1 giờ / 8 giờ; không dùng chồng; bản Đặc Biệt thay bản thường |
| Các hoàn, Thiên Sơn Bảo Lộ, Quế Hoa Tửu | dữ liệu `ky-tran-cac.json` | trạng thái có hạn; hoàn làm mới được; nhóm Nội loại trừ nhau |
| Mã bài ngựa, Nhạc Vương Kiếm lễ bao | `item/market_pack.lua` | nhận ngựa / món hạn 43200 phút (30 ngày) |
| Thiết La Hán Lễ Bao, Hồi thiên tái tạo lễ bao | dữ liệu | 10 Thiết La Hán; rút số viên thuốc (hỏi số, bao còn lại giữ số viên) |
| Phúc Duyên Lộ, Pháo Hoa / Hoa hồng | dữ liệu | +điểm Phúc duyên; hiệu ứng |
| Huân công bài Tống Kim | `item/jungongpai.lua` | 2/3/5 triệu kinh nghiệm, 30/40/30 % |

Khác dữ liệu game-moi, theo server1: Thiết La Hán chặn trên cấp 130 và 150 triệu/ngày (game-moi: cấp 180, 10 lần/ngày); ngựa/lễ bao có hạn 30 ngày.

## Còn ẩn khỏi Kỳ Trân Các (máy chủ từ chối mua)
- ~~**Bạch Câu Hoàn Đặc Biệt** `ms:1157`~~: đã mở bán lại cùng ủy thác (17/11/2026, xem `docs/UY-THAC/README.md`).
- **Kim Tê** `qk:979`: sửa độ bền đồ Hoàng Kim — máy chủ chưa có độ bền (`hao`).
- **Phi Phong** `ms:15`: ngoại trang (`item/mantle.lua`) — chưa có hệ ngoại trang.
- **Bảo rương đồ xanh** `ms:1884`: luật game-moi (phân bố 3–6 dòng) khác server1 (`vng_event/.../lambaoruong.lua`, hộp sự kiện) — cần chốt luật.

## Chưa làm / giới hạn
- Món có công dụng nhưng không bán (chỉ rơi / thưởng): `choHoangKim`, `phuQuy`, `leBaoVa`, `biBaoVd`, `ruongDaTau`, `tkDoi`, `tkHoi` vẫn trả 409 khi dùng.
- Huân công bài: server1 kiểm hạn dùng theo tham số món (ngày hôm sau); món web không mang tham số hạn → chưa kiểm.
- Hiệu lực chỉ số của trạng thái (máu tối đa, công kích, tốc đánh, kháng, may mắn) do client áp. Máy chủ chỉ nhân kinh nghiệm (`/api/nhip`); trần sát thương máy chủ (`tinhChiso`) chưa cộng các trạng thái này, may mắn chưa vào bảng rơi. Bãi riêng V2 (`private-farm`) chưa nhân kinh nghiệm.
- Món đã mua trước bản sửa: giữ trong túi, dùng được khi deploy (không hoàn Xu).

## Kiểm chứng (16/11/2026)
- `node --import ./backend/test/register.mjs backend/test/k1-vat-dung.mjs` → 31 PASS.
- `AUDIT_TOOL_MODULES=<node_modules có miniflare+esbuild> node backend/test/k1-ktc-runtime.mjs` → 80 món có giá: 4 ẩn (409 khi mua), 68 dùng được và bị trừ, 8 món nộp NPC; Tiên Thảo Lộ qua HTTP trả `hero.buff`.
- `node tools/chay-tat-ca-test.mjs`: gốc `b8ac78d` và nhánh K1 **giống hệt** (70 đạt / 78 trượt, cùng danh sách; các ca trượt do thiếu file test lịch sử hoặc thiếu dữ liệu server1/Windows trong môi trường chạy). `cua-hang-thanh`, `cua-hang-mua` (đụng `thanh.js`/`do.js`) chạy với dữ liệu server1: đạt.
- `node tools/chuan-hoa/vat-dung.mjs --kiem` → khớp nguồn.
- Chưa chơi thử trên staging.
