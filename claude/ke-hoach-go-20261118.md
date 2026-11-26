# Kế hoạch chốt — đạt GO 100% (Q&A 18/11/2026, ~14:45)

Nguồn: `claude/bao-cao-review-code-20261118.md` (R1–R12) + Q&A 18/11. Người thực thi: **agent opencode chạy không dừng** (orchestrator theo `AGENTS.md`).

## 1. Định nghĩa GO 100%
Tất cả điều kiện sau phải đúng cùng lúc:
1. **0 lỗi mọi mức** (Blocker → Low):
   - Gồm R1–R12 trong báo cáo 18/11.
   - Gồm mọi lỗi mới tìm thấy khi rà phần còn lại (mục 3, nhóm C).
   - B5 và T022 cũng phải đóng.
2. **Gate xanh trên đúng SHA deploy:**
   - Release gate 252/0/2 hoặc floor mới cao hơn, chạy trên máy có `server clone/server1`.
   - Bộ test portal xanh và đã nằm trong CI.
   - Test "D1 trống → migrate → smoke" xanh.
3. **UI V5 đã merge và bật mặc định.**
4. **Phát hành một đợt duy nhất lên production.** Sau đó canary 24h đạt ngưỡng (mục 6).
5. **Bật cả 16 công tắc mặc định tắt cùng lúc.** Sau khi bật, quan sát thêm 24h đạt ngưỡng.
6. **Đối soát D1 prod (R1/R2) đã xong.** Nếu có khai thác, phương án thu hồi đã được chủ dự án quyết.

## 2. Quyết định đã chốt
| # | Quyết định |
|---|---|
| D1 | Vá R2 kiểu **chặt**. Máy chủ chỉ nhận boss/tinh anh/sát thủ khi chính nó biết: bản quái chung, private farm (`encounter.kind`), boss Sát thủ (`stBoss`), bãi thuyền. Bãi công khai ép `kind=0`, không dùng bảng rơi tinh anh |
| D2 | Git: chỉ tạo nhánh mới, push và mở PR; mỗi hạng mục một PR, có test. **Chủ dự án merge và deploy.** Không force-push, không commit thẳng `main` |
| D3 | Review: **chỉ opencode** (`reviewer`, và `reviewer-strong` cho kinh tế/quyền/auth/Durable Object), theo `AGENTS.md` |
| D4 | Đọc D1 prod: agent soạn script chỉ `SELECT`. Chủ dự án chạy bằng wrangler của mình (hoặc opencode chạy, nếu phiên opencode có wrangler login). Kết quả ghi vào `review-scratch/` |
| D5 | Thấy khai thác: **báo cáo trước, chủ dự án quyết.** Agent liệt kê tài khoản, lượng nghi vấn và script thu hồi chưa chạy |
| D6 | UI V5: merge và bật mặc định ngay, không chờ QA máy thật. Bù bằng lưới an toàn ở mục 6 |
| D7 | Gom lược đồ D1 (R6): làm migration baseline + test trên D1 trống. **Không chạy gì lên D1 prod** ngoài migration của chính đợt phát hành, nếu có |
| D8 | Script prod (R7): chỉ xoá `deploy-src` cũ, **giữ** `d1-before.sql` và log mọi lần chạy. `DRY=1` không xoá gì |
| D9 | Phát hành **1 đợt**; **bật 16 công tắc cùng lúc**, có lưới an toàn |
| D10 | Lỗi mới khi rà: **sửa hết mọi mức**, không dừng hỏi |
| D11 | Tân Thủ Đan / Thần Hành Phù: dùng **tên và icon gốc JX1** từ `server1` / `Client_VLTK`. Tìm không ra thì giữ bản tạm và ghi rõ. Boss Hoàng Kim: mở nếu `server1` có dữ liệu và máy chủ quyết định được vị trí boss, không thì giữ ẩn và ghi rõ |
| D12 | Chạy không dừng. Câu hỏi phát sinh thì ghi giả định vào `CONTEXT.md` rồi đi tiếp. **Chỉ 4 cổng cứng** cần người (mục 5) |

## 3. Việc cần làm (mỗi dòng = 1 nhánh + 1 PR, trừ khi ghi khác)

### Nhóm A — Vá lỗi đã xác nhận (làm trước)
| ID | Nhánh | Nội dung | Test bắt buộc | Reviewer |
|---|---|---|---|---|
| A1 | `fix/r1-tongkim-ket-tran` | `ketTran`/`huyTran`/`ket` bắt buộc `nd.admin`; điểm lấy từ `tk_tran`, bỏ body; `UPDATE … AND trang_thai=1` + kiểm `changes()=1` trước khi trả thưởng; ghi thưởng có CAS `ver` (`lenhGhi`/`chayNT`) theo `user_id`/`slot` (không theo tên); không cắt túi (thưởng vào hàng chờ nhận nếu đầy) | Người thường gọi `ketTran` → 403; 2 lệnh song song → trả thưởng 1 lần; DO và API kết cùng lúc → 1 lần; túi đầy không mất món | strong |
| A2 | `fix/r2-nhip-loai-quai` | Theo D1 | PoC `review-scratch/poc/poc-nhip-kind.mjs` thành test: khai `kind` 1/2/3 trên bãi công khai → EXP/rơi bằng `kind 0`; private farm, quái chung, Sát thủ, thuyền giữ nguyên hành vi | strong |
| A3 | `fix/r3-cho-mon-cam` | Một hàm "được chuyển nhượng" dùng chung cho chợ / giao dịch / gửi kho | Đăng bán món `het`/`kbh` → 409 | strong |
| A4 | `fix/r4-boss-thuong-uid` | Cherry-pick `4e570f6` từ `feat/ui-v5` (kèm `boss-reward-uid.mjs`) | Test đi kèm + tên nhân vật ≠ tên tài khoản vẫn nhận | strong |
| A5 | `fix/r5-realm-hoi-sinh` | Nhánh `REALM_ID` trong `api/nhip.js:218` chỉ hồi sinh ở bãi thành hoặc qua `revive` | Có `REALM_ID`, chết ở bãi luyện công, nhịp `hp>0` → vẫn chết | strong |
| A6 | `fix/r7-deploy-giu-backup` | Theo D8 | Test bash/Node: chạy giả 3 lần → còn đủ 3 file `d1-before.sql` | routine |
| A7 | `ci/r8-portal-suite` | Sửa `game-lookup.test.mjs:33` theo hành vi `import.meta.url`; thêm portal suite vào CI và release gate (nâng floor) | CI xanh | routine |
| A8 | `fix/r9-cong-tac-cas` | `datCongTac` ghi có điều kiện (so sánh giá trị cũ); khoá hỏng thì từ chối ghi, không reset | 2 lần ghi song song → không mất thay đổi | strong |
| A9 | `chore/r10-r11-r12-don-dep` | Xoá `wrangler.phase-deploy.toml`, `src/game/main.js.damaged`; sửa `CONTEXT.md`, `AGENTS.md`, `TASKS.md`, `GATE-SCOPE.md` | — | routine |
| A10 | `fix/b5-boss-tg-guard` | `bosstg.js` chặn thiếu `mau`/`mauMax`/`het` | Test không NaN/undefined | routine |
| A11 | `fix/t022-ma-hoa` | Đóng T022 nếu tìm được bản gốc trước chuyển mã (git history, `main.js.damaged`, bản trên prod); không thì sửa từng chuỗi hiển thị, comment hỏng thì xoá hoặc viết lại | Test `ma-hoa`: 0 U+FFFD trong `main.js` | routine |

### Nhóm B — Lược đồ và hạ tầng
| ID | Nhánh | Nội dung |
|---|---|---|
| B1 | `chore/r6-schema-baseline` | Một chuỗi migration đầy đủ (baseline = hợp nhất `schema.sql` + `schema.js` + `portal/migrations` + `staging-migrations`, idempotent). Test: D1 trống → migrate → smoke `/api/dang-ky`, `/api/nv`, `/api/nhip`. Đối chiếu với `wrangler d1 export` prod (chỉ đọc, D4) để chứng minh baseline khớp prod. Có cron cho `scheduled()` nếu bật retention (Info) |
| B2 | `chore/luoi-an-toan` | (a) Công tắc từ xa tắt UI V5 (cấu hình máy chủ, không cần deploy); (b) `tools/deploy/tat-nhanh.sh` tắt 16 công tắc + tắt UI V5 trong < 1 phút; (c) `tools/deploy/canary.mjs` đọc chỉ số 5xx/đăng nhập, vượt ngưỡng (mục 6) thì chạy `tat-nhanh.sh` rồi in lệnh rollback |

### Nhóm C — Rà phần còn lại (chưa phủ ở báo cáo 18/11), sửa hết mọi mức
Rà từng mục, mỗi lỗi một PR như nhóm A:
- Việc quản trị và `TEST_MODE` trong `api/phonghoa.js`, `viemde.js`, `vuotai.js`, `congthanh.js`, `bang.js`, `npccongtrang.js`, `npcsukien.js`, `api/quantri.js` (theo mẫu R1).
- Durable Object: `phong/*` (actor-state, alarm, eviction, thứ tự tin, thưởng trận Phong Hỏa/Viêm Đế), tương thích rollback (`hotfix/prod-do-shim-20261118`).
- Ủy thác: phần mô phỏng thưởng `uy-thac.js` `chayMo`/`chot`.
- XSS: toàn bộ `innerHTML`/`insertAdjacentHTML` trong `src/game/*`; nội dung CMS portal.
- L8 dữ liệu JSON: tham chiếu chéo item/mob/map, tổng xác suất bảng rơi.
- Các UPDATE `characters` không qua CAS. Danh sách từ báo cáo: `tongkim.js`, `quantri.js`, `nv.js`, `giaodich.js`, `nhiemvu.js`, `thuongonline.js`, `sonhap.js`, `npctayluyen.js`, `phonghoa.js`, `tulam.js`, `longkhi.js`, `minhchu.js`, `nhapphai.js`. Xác nhận từng chỗ đã có đọc `RE_DOC` trước khi ghi.

### Nhóm D — UI V5 (tách `feat/ui-v5` thành 3 PR)
| ID | Nhánh | Nội dung |
|---|---|---|
| D-a | (A4) | Bản sửa thưởng boss — đã làm ở A4 |
| D-b | `feat/tan-thu-dan-than-hanh-phu` | Từ `b89a721` + phần backend `tan-thu.js`, `than-hanh.js`, `tui-phu.js`, `travel.js`; tên/icon theo D11; reviewer-strong |
| D-c | `feat/ui-v5-main` | Merge `main` (đã có nhóm A/B) vào bản sao `feat/ui-v5`, bỏ phần đã tách; runner mới; bật V5 mặc định (`main.js`), giữ `?ui=v4` + công tắc từ xa (B2); chạy `tools/ui-v5-matrix.mjs` trên các viewport 360×640 … 1920×1080 bằng trình duyệt headless, lưu ảnh làm bằng chứng |

### Nhóm E — Dọn nhánh
- Tag `archive/<tên>-20261118` cho các nhánh sau, **không xoá**: `feat/economy-port-20261118`, `integrate/portal-c5`, `feat/prod-readiness-20261118`, `fix/prod-live-parity-20261118`, `hotfix/prod-do-shim-20261118` (tag rollback).
- Đóng mọi PR của các nhánh này nếu có.

### Nhóm F — Đối soát D1 prod (D4/D5), làm song song từ đầu
Script `review-scratch/doi-soat-prod-20261118.sh`, chỉ `SELECT`, `npx wrangler@4.162.0 d1 execute vltk-web --remote --config backend/wrangler.toml --json --command "<SQL>"`:
1. `SELECT id, bd, trang_thai, mo_boi, ket_luc, diem_tong, diem_kim, thang FROM tk_tran ORDER BY id`
2. `SELECT boi, viec, chi_tiet, luc FROM nhat_ky WHERE viec LIKE 'tk-%' ORDER BY id`
   (Nếu `tk-ketTran` có `boi` là tài khoản không phải admin thì R1 đã bị khai thác.)
3. `SELECT tran_id, COUNT(*), SUM(gold), SUM(exp) FROM tk_thuong GROUP BY tran_id`
   (Cùng trận có bản ghi trùng `user_id` thì đã trả thưởng hai lần.)
4. R2 không để lại cảnh báo. Dò bất thường bằng:
   `SELECT user_id, ten, SUM(kill) k, SUM(vang) v, ROUND(SUM(vang)*1.0/MAX(1,SUM(kill)),1) vk FROM so_nhip GROUP BY user_id ORDER BY vk DESC LIMIT 50`
   kèm `SELECT a.ten, json_extract(c.data,'$.lvl') lvl, json_extract(c.data,'$.gold') gold, c.tao_luc FROM characters c JOIN users a ON a.id=c.user_id ORDER BY lvl DESC LIMIT 50`.
   (Nếu không có cột `tao_luc` thì bỏ cột này.)
5. `SELECT id, ten, admin FROM users WHERE admin=1`

Kết quả → `review-scratch/doi-soat-prod-20261118.md`: danh sách nghi vấn và script thu hồi (chưa chạy). **Cổng cứng 1.**

## 4. Thứ tự thực thi
1. **Song song:** F (script đối soát), E (tag lưu trữ).
2. **Nhóm A** theo thứ tự A1 → A2 → A3 → A4 → A5 → A8 → A6 → A7 → A10 → A9 → A11.
3. **Nhóm B:** B1, B2.
4. **Nhóm C.** Lỗi mới chèn vào hàng đợi như nhóm A.
5. **Nhóm D:** D-b, rồi D-c (sau khi A/B/C đã có PR).
6. Gom thành nhánh phát hành `release/go-20261118`. Nhánh này chỉ dùng để chạy gate trên tổ hợp đầy đủ; merge vẫn theo từng PR. Sau đó viết runbook một đợt `claude/RELEASE-GO-20261118.md`.
7. **Cổng cứng 2 → 3 → 4.**

PR chờ merge không chặn việc khác: nhánh sau dựng trên `main` + các nhánh trước (ghi rõ phụ thuộc trong mô tả PR). Khi một PR được merge thì rebase phần còn lại (rebase nhánh của chính agent, không force-push nhánh đã có comment review; nếu có thì tạo nhánh `-v2`).

## 5. Cổng cứng (chỉ dừng ở đây)
1. **Đối soát D1 prod:** chủ dự án chạy script (nếu opencode không có wrangler login) và quyết thu hồi. Trong lúc chờ, agent tiếp tục nhóm A–D.
2. **Merge PR:** chủ dự án merge sau khi reviewer opencode APPROVE. Agent không tự merge `main`.
3. **Deploy production một đợt:**
   - Chủ dự án chạy `RELEASE_GATE_SHA=<sha> bash tools/deploy/prod-candidate-5.sh`.
   - Trước đó phải có: gate trên đúng SHA; staging đã chạy cùng SHA kèm payload media và smoke; công tắc vẫn OFF.
4. **Bật 16 công tắc cùng lúc:** chủ dự án bật sau canary 24h đạt ngưỡng; `canary.mjs` theo dõi tiếp 24h.

Việc **không bao giờ** làm khi chưa qua cổng: deploy prod, ghi D1 prod, chạy thu hồi, bật công tắc prod, mở đăng ký prod, force-push, xoá nhánh.

## 6. Lưới an toàn và ngưỡng canary
- **Ngưỡng tự tắt** (`canary.mjs`, cửa sổ 15 phút): 5xx > 1 % request `/api/*`, hoặc đăng nhập thất bại > 3× nền 24h trước, hoặc `/play/` khác 200.
  Khi vượt ngưỡng:
  1. Chạy `tat-nhanh.sh` (tắt công tắc + UI V5).
  2. Trong 30 phút: `wrangler rollback <version trước>` **chỉ sau khi chạy Q1–Q5 chỉ đọc của `claude/T09-ROLLBACK-GATE-20261126.md`**; nếu D1 có conflict/quarantine/claimed=2 do T09 thì KHÔNG rollback về bản trước T09 (roll-forward/contain). Sau 30 phút: `prod-contain.sh`.
  3. Ghi sự cố.
- **Rollback có hiệu lực:** thư mục deploy và `d1-before.sql` của lần deploy GO phải còn (A6). Version rollback phải có shim DO nếu D1 đã có hàng `qc v2` (kiểm ở nhóm C).
- **GO 100%:** canary 24h sau deploy đạt ngưỡng **và** 24h sau khi bật 16 công tắc đạt ngưỡng, không phải rollback.

## 7. Rủi ro đã chấp nhận
- Một đợt phát hành + bật cả 16 công tắc + UI V5 không QA máy thật: nếu có lỗi, khó biết do phần nào. Đã chấp nhận và bù bằng lưới ở mục 6.
- Review chỉ bằng opencode (không có reviewer Claude độc lập).
- Vá R2 kiểu chặt làm bãi công khai mất hệ số boss/tinh anh khi máy chủ không có dữ liệu sinh quái.
