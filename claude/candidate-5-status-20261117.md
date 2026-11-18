# Candidate-5 — trạng thái deploy staging (17/11/2026)

## Đã làm

| Việc | Kết quả | Bằng chứng |
|---|---|---|
| Deploy staging | version `f3d096b0-f6ad-4a2a-988b-5c823f654dc5`, deployment tạo 2026-11-17T01:07:35Z | `wrangler deployments list`, thư mục `/Users/mac/vltk-deploy-20261117-080611` |
| Source SHA | `0c881ac35c3b5c9900ddb89d88e61591cb77127b` (`codex/candidate-5-20261117`) | `deploy.log` mục "source SHA" |
| Media pin | 25662 file đã có + 23 file mới, `Total Upload 8563.98 KiB` | `deploy.txt` |
| D1 backup trước deploy | `d1-before.sql` + `d1-before.sha256` | thư mục deploy |
| Migration | không có migration chờ (0 dòng `.sql` trong `d1-pending.txt`); `0025_missing_tables.sql` đã áp | `d1-migrations.txt`, `d1-pending.txt` |
| Allowlist | config đã dùng `STAGING_ALLOWED_ACCOUNTS = "qa219220_n14,finalqa_20261114"` (bỏ `audit_ui_161111`) | `wrangler.staging.toml.used` dòng 43 |
| Dọn tài khoản audit | `audit_ui_161111` (id 22) + nhân vật đã xoá; users 22 → 21 | `SELECT COUNT(*)` trên D1 staging |
| Công tắc `uy-thac` | TẮT (không có dòng `cong_tac` trong `cau_hinh`) | `SELECT COUNT(*) FROM cau_hinh WHERE khoa='cong_tac'` = 0 |

## Edge checks sau deploy (script mục 9)

| Kiểm | Kết quả | Mong đợi |
|---|---|---|
| `GET /play/` | 200 | 200 |
| `POST /api/nv/0` (anon) | 401 | 401 |
| `GET /ws` (không Upgrade) | 426 | 426 |
| `GET /ws` + header Upgrade (HTTP/1.1) | 401 | 401 |
| `POST /api/dang-ky` (người ngoài) | 403 | 403 |

## Kiểm bổ sung (agent)

| Kiểm | Kết quả |
|---|---|
| `/` `/play/` `/tin-tuc/` `/dang-nhap/` `/huong-dan` | 200 (sau redirect 303→slash) |
| `/game.html` | 307 (chuyển sang `/play/`) |
| `main.js` đã deploy | có "Kỳ Trân Các" (2), "Túi hồi" (1), "Thần Hành Phù" (3), "Vùng sóng tân thủ" (1), "Tướng ích tụ đội" (1), "Bạch Câu Hoàn" (2), "Ủy thác" (4) |
| Fix T004 trong `net.js` | đã có `typeof addEventListener` (1) |
| Module backend trong bundle deploy | `tui-hoi.js`, `than-hanh.js`, `uy-thac.js`, `congtac.js` (có `uy-thac`) |
| API anon | `/api/nhiem-vu`, `/api/quan-tri/cong-tac`, `/api/nv/0`, `/api/uy-thac` đều 401 |
| Đăng nhập tài khoản đã xoá | 401 "Sai tên hoặc mật khẩu" |
| Đăng nhập ngoài allowlist (`finalout_20261114`) | 401 (allowlist kiểm **sau** khi đúng mật khẩu, theo `backend/src/staging-access.js`) |

## Chưa kiểm được (cần phiên đăng nhập)

Checklist A–G trong `docs/FINAL-INTEGRATION-20261114/DEPLOY-STAGING-CANDIDATE-4.md` mục A–G cần nhân vật đăng nhập (mật khẩu tài khoản QA chỉ nằm ở private file ngoài repo). Các mục chưa chạy: 1–4 (Túi hồi/Thần Hành Phù/hồi sinh), 5–6 (vòng sáng tân thủ), 7 (tăng ích tổ đội), 8–12 (ủy thác + Bạch Câu Hoàn, cần bật công tắc), 13 (số đỏ Nhận thưởng), F/G (Kỳ Trân Các, hồi quy).

Muốn chạy tiếp: cung cấp mật khẩu `qa219220_n14` (hoặc một tài khoản trong allowlist) qua biến môi trường, không ghi vào repo.

## QA in-game bằng HTTP (17/11, tài khoản `audit_ui_161111`, nhân vật `KiemThuUI` ô 0)

Đã tạo lại tài khoản (id 23) sau khi dọn theo handoff; allowlist staging tạm mở lại `audit_ui_161111` (commit `b784647`).

| Mục checklist | Kết quả | Bằng chứng |
|---|---|---|
| A1 nhận Túi hồi + Thần Hành Phù | **PASS** | `POST /api/tan-thu {viec:"nhan2"}` → 200, bag `ms:5131` + `ms:1266`, `srv.tanThu2=1` |
| A1 nhận lần 2 | **PASS** | gọi lại → 409 `{ma:"da-nhan"}` |
| A3 Thần Hành Phù (cấp < 5) | **CHƯA KIỂM ĐƯỢC** | `travel kind=thanhanh` trả 409 `invalid-intent` vì thiếu mốc di chuyển (cần vào bãi qua WebSocket trước) |
| E số đỏ Nhận thưởng | **MỘT PHẦN** | `GET /api/nhiem-vu` → 200 `{can:30,dem:0,daNhan:false}`; chưa kiểm UI/số đỏ hiển thị |
| D10 ủy thác khi chưa đo bãi | **PASS** | `quan-tri/uy-thac {gio:1,bai:3}` → `khongDo:1`, `giay:0`, `conGiay` giữ 14400 (không trừ giờ) |
| D8/D9/D11 ủy thác có đo tốc độ | **BUG** | xem dưới |

### Bug phát hiện: `POST /api/quan-tri/uy-thac` trả 409 nhưng VẪN ghi nhân vật

- Trước: `lvl=1, exp=0`, `srv.ut` chỉ có `{toc:{3:[60,60]}}` (đo tốc độ do QA nạp qua `quan-tri/nv`).
- Gọi `{o:0,gio:1,bai:3,boCap:1}` → **409** `{ma:"nhan-vat-da-thay-doi"}` ở cả 2 lần thử.
- Sau: D1 `characters id=18` có `lvl=35`, `exp=2256`, `srv.ut={"toc":{"3":[60,60]},"fr":3600,"bu":0,"ngay":20261117,"dang":0,"z":3,"t":1794874901190}`.
- **Gốc (log `wrangler tail`, script version c1ca3853):** `meta.changes = 2`. D1 đếm cả dòng do trigger ghi thêm (`characters_ver`, và trigger journal khi gold đổi), nên điều kiện `changes !== 1` báo xung đột giả trong khi UPDATE đã commit. `reviewer-strong` tái hiện độc lập bằng Miniflare/D1 native: UPDATE nhân vật có trigger trả `changes: 2`.
- **Đã sửa (T012, commit `1529ed4`):** đổi sang `Number(r.meta.changes) < 1` + test `backend/test/uy-thac-dev.mjs` (mock `changes:2` → 200, `changes:0` → 409); thêm vào `BO`; gate **110 đạt / 1 trượt (drop-catalog) / 45 bỏ qua**.
- **Đã deploy lại staging (SHA `1529ed4`) và kiểm chứng:** `{o:0,gio:1,bai:3,boCap:1}` → **200**, `quai:2520, kn:509010, tien:57230`, `conGiay` 14400 → 10800. Gọi lần 2 (không `boCap`) → 200, `conGiay` 10800 → 7200: devtool **cố ý** giả lập một khoảng vắng mới mỗi lần gọi (tự set `ut.dang=1` + `ut.t`), nên không dùng nó để kiểm "không có biên nhận thứ hai"; mục D9 vẫn phải kiểm qua `/api/nhip` thật.
- Hệ quả cũ đã hết: client không còn nhận 409 giả để retry.

### Kiểm lại quyền admin: KHÔNG phải bug (đính chính)

Ghi nhận trước đó ("hạ admin nhưng phiên cũ vẫn admin") là do hai lệnh của tôi chạy song song (UPDATE và `/api/toi`) nên đọc trước khi UPDATE commit. Kiểm tuần tự sau đó: `UPDATE users SET admin=0` → phiên cũ gọi `/api/toi` trả `admin:false`, `quan-tri/uy-thac` trả **403** ngay, không cần đăng nhập lại. Thu hồi quyền hoạt động đúng.


## T018 — icon (đóng 17/11)

Kho media thật nằm trong payload deploy (`BAO CAO/tai-san-lon/payload-static-20461b7/assets`), không ở repo. Đã đối chiếu 495 đường dẫn trong `claude/icon-thieu-20261117.txt`: **492 có trong payload/overlay**, 3 đã có sẵn trong repo; đã copy 389 file còn thiếu vào `assets/web/icon/` (thư mục bị gitignore). `drop-catalog` nay PASS: `64 món khớp nguồn; kiểm icon đầy đủ`. Test chỉ kiểm icon khi máy có ≥500 file icon (clone sạch/CI bỏ qua, không fail oan).

## T022 — mã hoá: đóng phần người chơi thấy (17/11, version `9ec3b6a4`, source `ab2b5ea`)

- Phân loại 957 dòng có U+FFFD: **954 dòng comment (block/line)**, chỉ **2 chuỗi hiển thị** thật sự hỏng:
  `ph�t` → `phút` (`gioPhut`, dòng 2227) và `d\xFDFng)` → `dòng)` (tên món trong `ten()`, dòng 2616); trước đó đã sửa `(b�n … m�n)` → `(bán … món)`.
- Không còn U+FFFD trong string/code: test `backend/test/ma-hoa.mjs` quét theo trạng thái string/comment, **fail nếu U+FFFD nằm trong string hoặc code**; comment được đóng băng với trần 16.000.
- Kết quả: `ma-hoa: 0 lỗi trong string/code; main.js còn 14.996 ký tự trong comment (nợ T022)`.
- Deploy staging và kiểm file phục vụ thật: `served phút: true`, `served (N dòng): true`; FFFD còn lại 14.996 đều nằm trong comment.
- Quyết định: **không viết lại 954 dòng comment** (ghi chú nội bộ, không ảnh hưởng người chơi; nguy cơ bịa sai nội dung quyết định cao hơn lợi ích). Danh sách để sửa khi có bản gốc: `claude/ma-hoa-main-20261117.txt`.

## T020 — bịt 2 minor của reviewer (17/11, version 3de85b2d, source a9a2d8e)

- Nhịp mang `epoch` cũ (trước lần chuyển bãi gần nhất) bị từ chối **trước khi ghi**: staging trả `409 travel-stale`, cờ bản chung và zone giữ nguyên.
- `ghiOnline` ghi ngay khi zone/slot/bản quái đổi, không chờ 60 giây: hai nhịp cách nhau 3,5 giây đổi `online.c` 0 → 1.
- Client `net.js` gửi `epoch` trong `pulse`/`leave`.

## Reviewer (17/11, v3)

reviewer-strong **APPROVE** cho `5ed80f9` + `a059e57`: cả hai đường khai thác bị reject vòng trước đã bị chặn (PUT không ghi được `viTri.c` kể cả legacy; nhịp đổi zone xoá cờ). Còn 2 điểm minor không chặn: (a) pulse cũ tới sau travel có thể xoá cờ chung tới lần travel kế tiếp; (b) `online.c` trễ tới 60 giây khi đổi bãi. Regression đã thêm vào `nhom-a`: PUT giả cờ legacy, rời bãi xoá cờ không tự khôi phục.

## QA bypass bản quái chung (17/11, version `0e86bb09`, source `a059e57`)

| Kịch bản | Kết quả |
|---|---|
| PUT `/api/nv/0` với `viTri.c=1` (legacy, không qua travel) | 200 nhưng response **không có `c`** (server giữ DB) |
| Từ bãi 19 có `c=1`, gửi nhịp zone 53 | 200, nhưng `srv.vt.c = 0` — không mang cờ sang bãi khác |
| `online.c` khi mode do máy chủ ghi | `1`; khi không có mode | `0` |

## QA Lô 2 trên Worker thật (17/11, version `ac7b76be`, source `840c3f5`)

| Kiểm | Kết quả |
|---|---|
| Danh sách công tắc | 27 mục, có `npc-vang` và `uy-thac` |
| Bật/tắt `npc-vang` | 200 → `bat:false` → 200 bật lại |
| Nhận thưởng nhiệm vụ ngày | 200, `+5.000.000 EXP`, exp 8.502.998 → 13.502.998 |
| `online.c` theo bản quái máy chủ | `viTri.c=1` → sau nhịp `online.c=1` (trước đó 0) |
| UI deploy | `quantri.js` có "Công tắc", `main.js` có "nv:nhan" |

## QA Lô 1 trên Worker thật (17/11, version `5a6e3a64`, source `8880472`)

| Kiểm | Kết quả |
|---|---|
| Bật công tắc `uy-thac` qua API | 200 |
| Bãi vượt cấp (lvl 60 ở 341, quái 95) | `quaCap:1`, `giay:0`, `conGiay` giữ 7200 |
| Bãi chưa đo đúng bãi (lvl 95, chỉ có mẫu bãi 19) | `khongDo:1`, `giay:0` (không lấy mẫu bãi khác) |
| Chia lô: vắng 3 giờ, mẫu 4 kill/s | 1.999 kill / 3.333 s, `conTiep:1`, `conGiay` 3867 |
| Nhịp tiếp | chốt tiếp 1.999 kill (phần dư `ut.du` không mất) |
| Tắt công tắc | 200 |

Trước đó (cùng ngày, version `f3d096b0`): A1/A1b PASS, D10 PASS, devtool 409 đã sửa và xác nhận 200.

## Rollback

Không rollback mù. Nếu staging lỗi: deploy lại version trước (`d7bd6966-f062-45ca-a3d8-95d0c29a7534`, 16/11 14:54Z) hoặc chạy `tools/deploy/staging-contain.sh`. Không xoá DO/receipts; `PveWorld` migration v2 chặn quay về bản 14/11.
