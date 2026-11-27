# A-F10 — Kiểm kê asset phục vụ đánh giá bản quyền (27/11/2026)

Mục đích: cung cấp dữ kiện cho người đánh giá pháp lý. **Tài liệu này không kết luận quyền sở hữu.** Số liệu lấy từ `git ls-files` trên `main` (`cf8ac58`), đo bằng kích thước file trong worktree.

## 1. Tổng quan

| | Giá trị |
|---|---|
| File được theo dõi trong `assets/` | 2.769 |
| Dung lượng | ≈ 165,8 MB (`du` thư mục: 159 MB) |
| Giấy phép riêng cho `assets/` | **Không có** (không `LICENSE`/`NOTICE`; `package.json` có `"private": true`, không khai `license`) |
| Ngoại lệ có giấy phép rõ | Font Andada Pro (`assets/ui/fonts/OFL-Andada-Pro.txt`, SIL OFL). Handjet cùng thư mục **chưa có file giấy phép kèm theo** — cần tra thêm (cũng là OFL theo thông lệ Google Fonts, [INFERENCE]) |

## 2. Theo thư mục

| Thư mục | File | MB | Bản chất (theo mã nguồn/ghi chú trong repo) | Mức cần xem xét |
|---|---:|---:|---|---|
| `assets/web/map/` | 2.536 | 143,25 | Mảnh bản đồ 19 bãi (`full/<id>/`): 667 `.webp` + 1.833 `.png` + JSON vật thể. Dựng từ dữ liệu bản đồ client gốc bằng `tools/giai-ma-map/` | **Cao** — hình ảnh bắt nguồn từ client gốc |
| `assets/data/pve-native/` | 39 | 12,07 | JSON vùng/quái chuẩn hoá từ bản đồ máy chủ gốc (`nativePath` là đường dẫn trong pak gốc, tên tiếng Trung) | Trung bình — dữ liệu dẫn xuất; **nguồn chưa ghi `_nguon`** |
| `assets/web/npc/` | 4 | 5,29 | `npc.json` + **3 file `.spr` nguyên định dạng client gốc** (`passerby/didung`, `hoangbaocau`, `tieudaotusocap`) | **Cao** — file thô định dạng gốc |
| `assets/data/` (không gồm `pve-native`) | 37 | 2,55 | JSON bảng chỉ số/vật phẩm/cửa hàng/bãi. Một số file khai `_nguon` trỏ tới `server clone/server*/settings/...` hoặc `script/...` (dữ liệu cấu hình máy chủ gốc) | Trung bình |
| `assets/web/icon/` | 128 | 0,37 | 121 PNG icon trang bị/thuốc (`item/equip` 100, `item/medecine` 14, `questkey` 4, `songjin` 2) + `icon.json` ánh xạ `bảng:dòng` settings gốc → file | **Cao** — icon từ client gốc |
| `assets/web/skill`, `item`, `jxchar`, `vocong`, `roi`, `sound`, `fx` | 9 | ≈1,3 | Chỉ JSON mô tả (tên/ánh xạ/văn bản kỹ năng, vật phẩm). `item/text.json`, `skill/tip.json` có thể chứa văn bản gốc | Trung bình |
| `assets/ui/` | 15 | ≈0,35 | Font (6 `.woff2` + OFL), `win/img/nut_toi.png`, JSON giao diện, 5 SVG | Thấp — trừ ảnh nút/UI nếu lấy từ client |

Theo định dạng: `.webp` 69,24 MB (667), `.png` 67,96 MB (1.955), `.json` 25,13 MB (132), `.spr` 3,41 MB (3), `.woff2` 0,09 MB (6), `.svg` (5), `.txt` (1).

## 3. Công cụ giải mã (`tools/giai-ma-map/`, 74 file)

README trong thư mục nói rõ: đọc `*.pak` của client (`Client_VLTK/data`, đổi bằng `JX_CLIENT_DATA`) và server (`server1/pak/maps.pak`), giải nén UCL NRV2B, đọc `.spr`, `*_region_c.dat`, trích NPC từ `region_s.dat` và từ Lua `script/global/autoexec.lua`. Công cụ chỉ đọc, **không đi kèm dữ liệu game gốc** (đường dẫn trỏ ra ngoài repo: `E:/ALL JX/NEWEST/server clone/server1/...`). `.assetsignore` loại `_giai-ma-map/`, `_bak_truoc_sua/` khỏi gói asset.

Bản thân việc đảo kỹ thuật định dạng cũng là một điểm để người đánh giá pháp lý xem (tuỳ thẩm quyền).

## 4. Dữ liệu dẫn xuất ngoài `assets/` (cùng nguồn gốc)

`backend/src/*.json` (drop, quái, vật phẩm, cửa hàng...) có `_nguon` trỏ `settings/*.txt`, `script/*.lua` của máy chủ gốc (33 JSON trong `assets/` + `backend/src` khai `_nguon`; ví dụ `buysell.txt`, `goods.txt`, `npcs.txt`, `skills_table.lua`). Đây là dữ liệu gameplay/cân bằng, không phải hình ảnh; vẫn thuộc phạm vi "nguồn gốc từ máy chủ gốc".

## 5. Đã tách khỏi repo

`docs/**/*.png|webp` (185 ảnh minh hoạ/ảnh chụp, A-F11) đã chuyển ra `E:/vltk-docs-images/` (PR #124), nhưng **vẫn còn trong lịch sử git**; clone đầy đủ vẫn chứa chúng.

## 6. Việc người đánh giá/chủ dự án cần quyết

1. Quyền sử dụng client/máy chủ gốc (nguồn tài nguyên) — giấy phép/thoả thuận nếu có.
2. Có tiếp tục phân phối `assets/web/map`, `assets/web/icon`, `assets/web/npc/spr` công khai (GitHub, Cloudflare) hay không; nếu không, phương án thay thế: tài nguyên tự vẽ/được cấp phép, hoặc chỉ phục vụ sau đăng nhập.
3. Bổ sung `LICENSE`/`NOTICE` cho `assets/` (kèm giấy phép Handjet) theo kết quả đánh giá.
4. Có viết lại lịch sử git (xoá `docs` ảnh, và assets nếu cần) hay không.

## 7. Giới hạn của bảng này

- Phân loại "bản chất" suy từ mã nguồn, README, `_nguon`, tên đường dẫn; **không** so khớp từng file với client gốc.
- 39 file `pve-native` và 37 file `assets/data` không đều có `_nguon`; nguồn từng file chưa được xác minh.
- Mức "Cao/Trung bình/Thấp" là sắp xếp ưu tiên để xem xét, không phải đánh giá pháp lý.
