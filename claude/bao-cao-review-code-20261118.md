# Báo cáo review code — vltk-us — 18/11/2026

Ref chính: `main` @ `ab38e07` (code prod = `ec7635a`). Review chỉ đọc, chạy trên bản `git archive`. Không deploy, không ghi D1.
Prompt: `claude/review-prompt-code-v1.md`. PoC + số đo: `review-scratch/` trong worktree `vltk-us` (untracked).

## Kết luận nhanh
- **Q-A: GO-CÓ-ĐIỀU-KIỆN để `main` chạy tiếp trên prod. NO-GO cho việc bật 16 công tắc mặc định tắt** cho tới khi sửa R1 và R2.
  1. **R1 (Blocker, đã xác nhận bằng PoC):** bất kỳ tài khoản đã đăng nhập nào cũng kết thúc được trận Tống Kim đang mở, tự chọn phe thắng và nhận tiền/đồ.
     Trong lúc chưa vá: **không mở trận Tống Kim trên prod**.
  2. **R2 (High, đã xác nhận):** client tự khai loại quái trong `/api/nhip`.
     Khai quái thường thành boss/sát thủ thì EXP gấp 8–11 lần; khai thành tinh anh thì được bảng rơi tinh anh (tiền + 4–8 món mỗi con).
     Lỗi này đang có hiệu lực trên prod dù mọi công tắc đều OFF.
  3. Phần còn lại lành mạnh:
     - Xác thực (PBKDF2, cookie HMAC có version, rate limit đăng nhập).
     - Ghi nhân vật có CAS (`nguyentu.js`), chợ và giao dịch ghi theo lô nguyên tử.
     - Công tắc fail-closed đúng ở tầng route.
     - Baseline test xanh.
- **Q-B:** chỉ `feat/ui-v5` còn việc thật, nhưng **không merge nguyên khối**: phải tách 3 PR.
  - `feat/economy-port-20261118`, `feat/prod-readiness-20261118`, `fix/prod-live-parity-20261118`, `integrate/portal-c5` đều **đã bị `main` vượt qua**: không merge, lưu trữ.
  - `feat/prod-readiness-20261118` nếu merge sẽ **xoá `PVE_WORLDS` và 5 biến `PORTAL_*`** khỏi `wrangler.toml` prod.
- **Q-C:** nợ cần trả trước khi làm tính năng:
  - Lược đồ D1 nằm rải ở 4 nguồn (R6).
  - Script prod tự xoá bản backup D1 và thư mục rollback (R7).
  - Bộ test portal không nằm trong gate, đã có 1 test đỏ (R8).
  - Tài liệu lệch thực tế (R12).

## Số đo thật
| Hạng mục | Kết quả |
|---|---|
| Backend `main`, clone sạch, Node v22.23.5 (repo dùng v26) | **217 đạt / 0 trượt / 35 bỏ qua** (35 test PC thiếu `server clone/server1`) + `phong`/`smoke` bỏ qua → khớp `TEST-COVERAGE` (217); `GATE-SCOPE` ghi 211 là cũ |
| Test có file nhưng ngoài `BO` | 50 (toàn test runtime/miniflare) |
| Portal `node --import ./backend/test/register.mjs --test portal/test/*.test.mjs` | **124/125**; trượt `game-lookup.test.mjs:33` (xem R8) |
| `feat/ui-v5` (runner cũ của nhánh) | 79 đạt / 36 trượt / 50 tên trong `BO` không có file |
| Release gate 252/0/2 | Không đo được: máy review không có `server clone/server1` |

Cách chạy: `review-scratch/chay-song-song.mjs <thư mục archive> <file kết quả> 8`. Script này chạy song song đúng danh sách `BO`; runner gốc tuần tự vượt giới hạn 180 giây của môi trường.

## Báo cáo A — Bảng phát hiện (đã qua phản biện)

### R1 — Blocker — ĐÃ XÁC NHẬN — Tống Kim: người chơi thường kết thúc trận và tự cấp thưởng
- **Vị trí:** `backend/src/api/tongkim.js:81-151` (@ab38e07). `moTran` có kiểm `nd.admin` (dòng 64); nhánh `ketTran`/`huyTran`/`ket` (dòng 81) thì **không kiểm quyền**. `diemTong`/`diemKim` lấy thẳng từ body.
- **Phản biện:**
  - Route `tong-kim:POST` (`index.js` `RIENG`) chỉ đòi đăng nhập, không có công tắc.
  - Prod có `REALM_COMPAT=1` và không có `REALM_ID`, nên realm policy không chặn.
  - Không có guard nào ở tầng khác.
- **PoC:** `review-scratch/poc/poc-tongkim-kettran.mjs` (chép vào `backend/test/` của một bản archive rồi chạy). Kết quả:
  1. Admin mở trận.
  2. `player1` gọi `{viec:"ketTran", diemTong:999999, diemKim:0}` → `200 "Tống thắng"`.
  3. Nhân vật nhận **150.000 lượng + 2 món (u 33, 54) + 150 điểm TK**.
- **Lỗi kèm theo cùng khối:**
  - `UPDATE tk_tran ... WHERE id = ?` không có `AND trang_thai = 1` (dòng 88-90). Hai lệnh `ketTran` song song, hoặc API chạy cùng lúc DO `tongkim-score.js:55` kết trận, sẽ **trả thưởng hai lần**.
  - Thưởng ghi bằng `UPDATE characters ... WHERE user_id=? AND slot=?` sau khi đọc qua câu JOIN, không đi qua CAS của `nguyentu.js`. Nếu người chơi đang gửi nhịp cùng lúc, một trong hai bản ghi bị mất (mất thưởng hoặc mất tiến độ). Nhân vật còn được tìm theo `json_extract(data,'$.name')`.
  - `hv.bag.slice(0,120)` cắt bỏ món vượt 120 ô.
- **Hậu quả:** in tiền/đồ/điểm TK không giới hạn mỗi khi có trận mở; người chơi thường quyết định thắng thua.
- **Đề xuất:**
  - Bắt buộc `nd.admin` cho `ketTran`/`huyTran`/`ket`. Điểm lấy từ `tk_tran`, không lấy từ body.
  - Thêm `AND trang_thai=1`, kiểm `changes()=1` trước khi trả thưởng.
  - Ghi thưởng qua `lenhGhi`/`chayNT` có `ver`.
  - Đưa thưởng vào hàng nhận (như `claimRoomRewards`) thay vì cắt túi.
  - Viết test hồi quy cho người không phải admin.
- **Công sức:** S.

### R2 — High — ĐÃ XÁC NHẬN — `/api/nhip` tin loại quái (`k[3]`) do client khai
- **Vị trí:** `backend/src/api/nhip.js:328` (`loaiThuong = k[3]`), `:398` (`mult` 6/2/8), `:409` (`eliteDropRewards` khi `kind===2`).
  `capHeQuaiHopLe` (`:337`) chỉ kiểm cấp/hệ. Kiểm `hpKhai` (`:368`) chỉ áp cho `kind===0`. Không có chỗ nào đối chiếu mã quái với loại thật.
  `eliteDropRewards` (`drop-weighted.js:66`) dùng bảng `SOURCE.elites[zone]` cho **mọi** quái trong bãi.
- **Phản biện:**
  - PoC chạy cả khi có và không có `TEST_MODE`; vẫn có đủ `hit` hợp lệ trong ngân sách sát thương, tức người chơi đánh thật rồi chỉ đổi nhãn.
  - Giới hạn duy nhất là `dacBietToiDa = 3 + 25 % × số kill cho phép` mỗi nhịp. Gửi nhịp có ≤ 3 kill thì mọi kill đều được tính là đặc biệt.
- **PoC:** `review-scratch/poc/poc-nhip-kind.mjs`, quái 11 bãi 19, 80 đòn:

  | Khai loại | EXP |
  |---|---|
  | 0 (thường) | 195 |
  | 2 (tinh anh) | 391 |
  | 1 (boss) | 1.646 |
  | 3 (sát thủ) | 2.195 |

  Khai `2` sáu lần: mỗi lần **238–1.190 lượng + 4–8 món rơi**; quái thường cùng điều kiện cho 0/0 trong mẫu.
- **Hậu quả:** EXP tăng gấp nhiều lần (ảnh hưởng xếp hạng, nhịp lên cấp); lạm phát tiền và đồ.
- **Đề xuất:**
  - Máy chủ tự suy loại: chỉ nhận `kind≠0` khi máy chủ biết con quái là đặc biệt (bản quái chung/private farm có `encounter.kind`, boss Sát thủ `stBoss`, bãi thuyền).
  - Ngoài các trường hợp đó, ép `kind=0` và bỏ bảng rơi tinh anh.
  - Thêm test hồi quy dựa trên PoC.
- **Công sức:** S–M.

### R3 — Medium — ĐÃ XÁC NHẬN (đọc code) — Chợ nhận đăng bán món cấm giao dịch
- **Vị trí:** `api/cho.js:35-44` (`dinhGia`) không kiểm `it.het || it.kbh`. `api/giaodich.js:119` và `trade-items.js:19` có kiểm.
- **Hậu quả:** món có hạn từ Kỳ Trân Các hoặc ngựa (`vat-dung.js:157,161` đặt `het`) bị cấm đổi tay ở giao dịch nhưng vẫn bán được qua chợ.
- **Đề xuất:** dùng chung một hàm kiểm "được chuyển nhượng" cho chợ, giao dịch và gửi đồ.
- **Công sức:** S.

### R4 — Medium — CÓ THỂ — Thưởng Boss thế giới không tới tay khi tên nhân vật khác tên tài khoản
- **Vị trí:**
  - Sát thương WS ghi theo `sock.ten = h.name` (tên nhân vật, `phong/index.js:278`; `phong/boss.js:63`).
  - Nhịp tra thưởng theo `ten = body.ten = nd.ten` (tên tài khoản, `api/nhip.js:616` → `phong/index.js:79,98` → `boss.js:87`).
- **Bằng chứng gián tiếp:** commit `4e570f6` "fix(boss): credit world boss rewards by uid+slot" (có test `boss-reward-uid.mjs`) **chỉ nằm trên `feat/ui-v5`**.
- **Đề xuất:** đưa `4e570f6` thành PR riêng vào `main`.
- **Công sức:** S.

### R5 — Medium (tiềm ẩn) — Cảnh giới có `REALM_ID`: nhịp báo máu > 0 là hồi sinh miễn phí
- **Vị trí:** `api/nhip.js:218-226`. Khi `env.REALM_ID` có giá trị, nhân vật đã chết gửi một nhịp có `hp>0` ở **bất kỳ bãi nào** (không kiểm bãi thành) thì được xoá trạng thái chết.
- **Phạm vi:** prod hiện không đặt `REALM_ID` nên chưa bị. Bản Idle dự kiến đặt `REALM_ID=idle`.
- **Đề xuất:** kiểm bãi thành, hoặc đi qua `revive` API.
- **Điều kiện:** phải sửa trước khi làm mục 8 (Idle).

### R6 — Medium — Lược đồ D1 rải ở 4 nguồn
- **Bốn nguồn:**
  - `backend/schema.sql`.
  - DDL lúc chạy trong `backend/src/schema.js` (ví dụ `cau_hinh`, `bang_hoi`, `thuong_dn`, `so_nhip`, `online`…).
  - `portal/migrations` 0001–0028 (thiếu 0008).
  - `backend/staging-migrations`.
- **Bằng chứng:** `users`, `characters`, `cho`, `giao_dich`, `doi`… không có trong `portal/migrations`.
- **Hậu quả:** D1 mới tạo chỉ từ migration (Idle realm, D1 dựng lại sau sự cố) không khởi động đúng. Không xác định được lược đồ prod chỉ bằng repo.
- **Đề xuất:** gom thành chuỗi migration đầy đủ, kèm test "D1 trống → migrate → smoke".
- **Công sức:** M.

### R7 — Medium — Script deploy prod xoá backup D1 và thư mục rollback
- **Vị trí:** `tools/deploy/prod-candidate-5.sh:50`. Mỗi lần chạy, kể cả `DRY=1`, giữ 2 thư mục `vltk-deploy-prod-*` mới nhất và `rm -rf` phần còn lại. Thư mục bị xoá chứa `d1-before.sql` và `deploy-src` (thư mục lệnh rollback trong handoff 18/11 trỏ tới).
- **Hậu quả:** sau 2 lần chạy (kể cả chạy thử), backup D1 18/11 và lệnh rollback trong handoff mất tác dụng.
- **Đề xuất:**
  - Bỏ tự xoá, hoặc chỉ xoá `deploy-src`.
  - Chép `d1-before.sql` ra kho lưu trữ ngoài máy.
  - Trước mắt: chép thư mục `$HOME/vltk-deploy-prod-20261118-141336/` ra nơi khác.
- **Công sức:** S.

### R8 — Medium — Bộ test portal không vào CI/gate và đã có 1 test đỏ
- **Test đỏ:** `portal/test/game-lookup.test.mjs:33` mong con trỏ HUD tính theo `document.baseURI`. Bản sửa B1 (`src/game/hud.js:35`, `import.meta.url`) đổi hành vi nên test này thành đỏ.
- **Lỗ hổng quy trình:** `.github/workflows/test.yml` và `tools/chay-tat-ca-test.mjs` không chạy `portal/test`, nên CI/gate không phát hiện được test portal hỏng.
- **Đề xuất:**
  - Cập nhật test theo hành vi mới.
  - Thêm `node --import ./backend/test/register.mjs --test portal/test/*.test.mjs` vào CI.
- **Công sức:** S.

### Low / Info
- **R9 — Low:** `congtac.js` `datCongTac` đọc-sửa-ghi không có CAS. Hai quản trị bật/tắt cùng lúc sẽ mất một thay đổi. Nếu khoá `cong_tac` hỏng (không phải object), lần ghi sau đặt lại mọi công tắc "mặc định bật". Nhóm mặc định tắt vẫn an toàn.
- **R10 — Low:** `backend/wrangler.phase-deploy.toml` vẫn trỏ worker `vltk-web-staging`, không có `PVE_WORLDS`/migration v2 (có cảnh báo trong file). Nên xoá.
- **R11 — Low:** `src/game/main.js.damaged` (354 KB) được commit. Không bị phục vụ vì `.assetsignore` có `*.damaged`, nhưng là rác repo.
- **R12 — Low:** tài liệu lệch thực tế.
  - `CONTEXT.md`, `AGENTS.md`, `TASKS.md` ghi "không có `main`".
  - `GATE-SCOPE.md` ghi 211; đo thật là 217.
  - Handoff ghi "`uy-thac` + 16 khoá" nhưng `MAC_DINH_TAT` có đúng 16, đã gồm `uy-thac`.
- **Info:** `index.js` có `scheduled()` cho room-reward retention, nhưng `wrangler.toml` prod không có `[triggers]`. Hiện ổn vì retention tắt; khi bật phải thêm cron.
- **Đã biết, vẫn đúng ở `main`:**
  - B5: `src/game/bosstg.js:112-113` không chặn `mauMax`/`het` thiếu → NaN.
  - T022: ~955 dòng U+FFFD trong `main.js`.

### Chưa xác minh / chưa làm (hết ngân sách)
- **L4 Durable Object:** chưa đọc sâu `actor-state`, alarm, eviction. Rollback qua `hotfix/prod-do-shim`: chưa xác minh được version rollback `7f56696a`/`c8315bf4` có chứa shim không (cần `wrangler`).
- **L7 Client:** mới quét XSS có mục tiêu (`bosstg.js` có `esc`, không thấy `innerHTML` chèn tên/tin chưa escape). Chưa quét toàn bộ 30+ chỗ `innerHTML` trong `windows.js`/`quantri.js`.
- **L8 Dữ liệu JSON:** chưa kiểm tham chiếu chéo.
- **Các route hoạt động khác:** Phong Hỏa, Viêm Đế, Vượt Ải, Công Thành, Bang mới kiểm cổng `TEST_MODE`. Chưa rà toàn bộ "việc quản trị" như đã làm với Tống Kim. **Nên rà ngay theo mẫu R1.**
- **Ủy thác:** đọc phần đo tốc độ, chưa đọc kỹ phần mô phỏng thưởng.
- **CMS portal:** chưa kiểm XSS nội dung bài viết.

## Báo cáo B — Nhánh chưa merge
| Nhánh | Khuyến nghị | Lý do |
|---|---|---|
| `feat/ui-v5` | **Sửa trước, tách 3 PR** | Chậm 72 commit so với `main`; runner cũ (36 trượt do thiếu dữ liệu PC, 50 tên test không có file). Không chỉ là UI: đụng `api/nhip.js`, `api/travel.js`, `phong/index.js`, `phong/boss.js`, `api/tan-thu.js`, `api/than-hanh.js` (mới), `tui-phu.js` (mới). Thứ tự: (1) `4e570f6` boss thưởng theo uid+slot → `main` (sửa R4); (2) Tân Thủ Đan/Thần Hành Phù (`b89a721`) cần reviewer-strong vì đụng kinh tế/di chuyển; (3) UI V5 sau khi merge `main` vào, chạy gate đủ |
| `feat/economy-port-20261118` | Không merge, lưu trữ | `main` mới hơn: ví dụ `satthu.js` trên `main` gieo thưởng sau khi boss chết, còn nhánh gieo lúc nhận; merge sẽ làm thụt lùi |
| `integrate/portal-c5` | Không merge, lưu trữ | Đã vào `main` qua #3 |
| `feat/prod-readiness-20261118` | **Không merge** | Đã vào qua #1 rồi được sửa tiếp. Merge sẽ xoá `PVE_WORLDS`, migration `v2-pve-world`, 5 biến `PORTAL_*` khỏi `backend/wrangler.toml` |
| `fix/prod-live-parity-20261118` | Đóng | Chỉ còn khác 1 file doc |
| `hotfix/prod-do-shim-20261118` | Giữ làm tag rollback, không merge | Lịch sử riêng (không có merge-base); chỉ có giá trị khi rollback về `15316bcd` |

## Báo cáo C — Nợ kỹ thuật (rủi ro × công sức)
1. R1, R2: trước mọi thứ (S).
2. R7: backup/rollback (S).
3. R8: portal vào CI (S).
4. R3, R4 (S).
5. R6: gom lược đồ (M); bắt buộc trước Idle.
6. R5: trước Idle.
7. Dọn nhánh superseded.
8. R10, R11, R12.
9. T022 và B5 (đã biết).

## ≤ 10 bước tuần này
1. Không mở trận Tống Kim trên prod cho tới khi vá R1.
2. Chép `$HOME/vltk-deploy-prod-20261118-141336/` ra kho lưu trữ ngoài máy (R7).
3. PR vá R1 + test người thường gọi `ketTran` → 403; reviewer-strong.
4. PR vá R2 + test từ PoC; reviewer-strong.
5. PR cherry-pick `4e570f6` (R4); PR chặn `het/kbh` ở chợ (R3).
6. Sửa test `game-lookup` và thêm portal suite vào CI (R8).
7. Rà các route Phong Hỏa / Viêm Đế / Vượt Ải / Công Thành / Bang theo mẫu R1 (việc quản trị không kiểm `nd.admin`).
8. Chạy release gate trên máy có `server clone`, deploy bản vá, theo dõi 24h.
9. Sau đó mới bật công tắc theo nhóm.
10. Đổi tài liệu CONTEXT/AGENTS/TASKS/GATE-SCOPE; lưu trữ các nhánh superseded.

## Câu hỏi cần chủ dự án quyết
1. Prod hiện có trận Tống Kim nào đã/đang mở không? Nếu có, cần đối soát `tk_thuong` và `nhat_ky` (`tk-ketTran`) xem ai đã kết trận.
2. R2: chấp nhận "máy chủ chỉ nhận quái đặc biệt khi chính nó biết" không? Trên bãi công khai, tinh anh/boss sẽ không còn hệ số khi máy chủ không có dữ liệu sinh quái.
3. Có cần đối soát EXP/tiền bất thường trong `canh_bao`/`so_nhip` từ khi mở prod không?
4. Đồng ý tách `feat/ui-v5` thành 3 PR như trên?
5. Đồng ý lưu trữ (không xoá) các nhánh superseded bằng tag `archive/*`?
6. Script prod: bỏ hẳn bước tự xoá thư mục cũ hay chỉ xoá `deploy-src`?
