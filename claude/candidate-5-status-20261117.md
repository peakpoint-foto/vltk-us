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

## Rollback

Không rollback mù. Nếu staging lỗi: deploy lại version trước (`d7bd6966-f062-45ca-a3d8-95d0c29a7534`, 16/11 14:54Z) hoặc chạy `tools/deploy/staging-contain.sh`. Không xoá DO/receipts; `PveWorld` migration v2 chặn quay về bản 14/11.
