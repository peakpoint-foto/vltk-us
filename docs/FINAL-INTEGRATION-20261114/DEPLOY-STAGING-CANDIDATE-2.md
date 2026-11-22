# Deploy staging — candidate-2 (16/11/2026)

Nhánh: `codex/candidate-2-20261116` = candidate-1 (`128b1af`) + các sửa từ audit F1, F4, F6, F7, F9.
Chỉ deploy **staging** (`vltk-web-staging`, D1 `cd2055f2…`). Không production, không `PRIVATE_FARM_V2`, không áp migration, giữ allowlist QA.

## Đã xác minh bằng truy vấn D1 staging chỉ đọc (16/11 ~18:10)
- `d1_migrations` dừng ở `0024_pve_actor_state.sql` (25 dòng, có cả hai file `0018_*`).
- Hai tài khoản QA `qa219220_n14`, `finalqa_20261114` có thật (không phải admin). Tổng 21 tài khoản.
- **Cải chính runbook candidate-1**: không phải "mọi bảng đều có". Mã tham chiếu 5 bảng không có DDL ở bất kỳ đâu và không có trên staging:
  `lich_hd`, `minh_chu`, `nhat_chia_se`, `tk_score_writes`, `tu_lam`. Các tính năng dùng chúng sẽ lỗi khi chơi (xem mục "Không phải hồi quy" bên dưới). Migration bổ sung (F5) **cố ý để sau QA** vì đổi kế hoạch "chỉ deploy Worker".

## Thay đổi trong candidate-2
| Mã | Sửa | Bằng chứng |
|---|---|---|
| F1 | E09: `k[9]` tự khai không còn là bằng chứng; sổ sát thương `hit` tính theo ngân sách thời gian thật (thùng token); kill có thùng token (`killNen` khởi đầu, `killMoiGiay`/giây thật, trần 200) | Probe 100 nhịp dồn dập, `hit` bịa: trước 127.600 EXP / 35.990 vàng / 200 đồ → sau 5.850 EXP / 354 vàng / 0 đồ. Probe `k[9]` tự khai: 0 thưởng |
| F4 | `STAGING_SAFE_MODE=1` đóng đăng ký công khai (`/api/dang-ky` ngoài allowlist → 403) | Probe: người ngoài đăng ký 200 và +1 user → 403 và +0 |
| F6 | Chợ trời chỉ nhận giá nguyên | Test hồi quy `cho-gia-nguyen.mjs` đỏ khi bỏ vá |
| F7 | Script kiểm `/ws` gửi header Upgrade (GET thường trả 426, có Upgrade và chưa đăng nhập trả 401) | Probe cổng staging |
| F9 | `wrangler.phase-deploy.toml` giữ 3 biến cổng staging + cảnh báo không dùng sau migration v2 | Đọc cấu hình |
| F8 | **Không sửa**: ký tự hỏng chỉ nằm trong chú thích của `main.js` (0 trong chuỗi/mã thật, kiểm bằng esbuild); `backend/src/ngua.json` hỏng 58 tên nhưng không có chỗ nào import | Kiểm bằng esbuild minify |

Kết quả kiểm thử phía Claude (bản `55d1bd9`, chạy từng script riêng, 4 luồng song song, Node 22.23, miniflare cục bộ; 268 script, 8 script soak/cần server loại ra):
- **229 đạt**, 39 đỏ. 38 đỏ giống hệt baseline candidate-1 (cần dữ liệu game gốc ngoài repo, danh sách trong `audit-scratch/test-results-c2/_summary.txt`).
- 1 đỏ thêm ở mỗi lượt chạy là test canh giờ (`online-write-deadline` ở lượt trước, `character-write-deadline` ở lượt sau): đạt 3/3 khi chạy riêng, không đụng `nhip`; chỉ đỏ khi 4 luồng tranh CPU.
- Test hồi quy mới: `cho-gia-nguyen` (F6); `e09-khong-bang-chung` 8/8 (F1, thêm 4 ca); `staging-access-runtime` (F4).
- Test cũ phải sửa vì dựa vào `k[9]` tự khai làm bằng chứng: `chuanhoa`, `private-farm-legacy`, `e09-khong-bang-chung` (đổi sang bằng chứng từ sổ máy chủ). Không nới lỏng kỳ vọng nào khác.

## Rủi ro còn lại (đọc trước khi chơi)
- **E09 chưa đóng hẳn.** Một client bịa `hit` vẫn nhận được tối đa khoảng `killNen` (30) kill ở nhịp đầu rồi 5 kill/giây. Chỉ đóng hoàn toàn khi PvE do server quyết định (lộ trình, không làm trong đợt này).
- **Không rollback được về bản 14/11**: candidate có Durable Object `PveWorld` (migration v2). Khi sự cố, dùng `tools/deploy/staging-contain.sh` (deploy lại với allowlist rỗng, không đụng dữ liệu). Bản backup D1 do script tạo ở bước 4.
- 38 script cần dữ liệu game gốc (`server clone/server1`, `Client_VLTK`) nằm ngoài repo nên chưa chạy được ở phía Claude. Bạn chạy bộ đầy đủ trên máy có dữ liệu rồi gửi tóm tắt đạt/đỏ.

## Chạy
```
git fetch && git checkout codex/candidate-2-20261116 && git pull
bash tools/deploy/staging-candidate-2.sh
```
Script: kiểm điều kiện → tạo thư mục deploy (file candidate thắng; payload 22.993 asset + overlay 80/100/162 chỉ bổ sung file thiếu) → backup D1 → kiểm migration (chỉ đọc, phải có `0024`) → kiểm tên secret → dry-run → hỏi `DEPLOY` → deploy → 5 kiểm tra cạnh biên (`/play` 200; `POST /api/nv/0` ẩn danh 401; `/ws` thường 426; `/ws` có Upgrade 401; đăng ký người lạ 403). Gửi lại thư mục log cho Claude.

Khẩn cấp: `bash tools/deploy/staging-contain.sh` (gõ `CLOSE`).

## Checklist game thật (tài khoản QA, desktop + mobile, ảnh từng mốc)
1. Đăng nhập → vào thế giới, HUD Sơ nhập hiện (desktop + mobile), không `undefined`/`NaN`.
2. Nhân vật Task1000 ở bước 420/430: HUD chỉ NPC theo môn phái, bấm chỉ đường không tự nhận thưởng.
3. Ba Lăng → Xa phu → Biện Kinh: banner Săn Nhím trên **mobile** hiện đủ cả giờ lẫn `hôm nay x/y` (xuống dòng, không bị cắt).
4. Mở 3 thành 80 Dương Châu, 100, 162 Đại Lý: thấy cảnh, NPC, âm thanh; không màn đen.
5. Đánh quái liên tục 5 phút bằng **cả đòn thường và chiêu diện rộng** (nhiều quái một đòn): EXP và rơi đồ vẫn chảy đều, không bị bỏ kill sau vài chục giây. **Đây là điểm F1 dễ gây oan nhất** — nếu thấy "đánh mà không ăn EXP", chụp ảnh và ghi thời điểm.
6. Nhặt đồ + giao nhiệm vụ; đăng xuất/đăng nhập lại giữ tiến độ và tài sản.
7. Chợ trời: đăng giá `1.5` phải thành `1`; mua bán xong vàng là số nguyên.
8. Tài khoản ngoài allowlist: HTTP và `/ws` bị từ chối (401/403); đăng ký tên mới bị 403.
Claude đối chiếu phía server bằng truy vấn D1 chỉ đọc sau khi bạn chơi xong, kể cả xem cảnh báo `pve-dmg` / `nhip-hit` trong `canh_bao`.

## Không phải hồi quy của candidate-2 (đã có sẵn ở candidate-1)
- Lỗi khi dùng tính năng đọc/ghi 5 bảng thiếu: lịch hoạt động (`lich_hd`), Minh Chủ (`minh_chu`), nhật chia sẻ (`nhat_chia_se`), Tống Kim ghi điểm (`tk_score_writes`), Tu luyện (`tu_lam`). Ghi nhận khi gặp, không tính là lỗi mới.
- Client gọi `boss-tg`, `san-nhim` nhận 501; `tongkim.js:245` import `tkchienbao.js` không có trong repo.

## Sau QA (đã chốt kế hoạch)
Làm theo thứ tự: migration `0025` bổ sung DDL 5 bảng (F5) → xử lý các lời gọi trả 501 (F10) → nhiệm vụ ngày lên HUD (tính năng đầu tiên) → danh hiệu chỉ hiển thị → server-authoritative PvE. Điều kiện lên production: E09 do server quyết định hoặc có bản vá đã kiểm chứng; test chạy được qua CI; DDL đủ cho 5 bảng; có kế hoạch rollback cho DO; QA staging đạt trọn checklist. Mức sử dụng: **QA nội bộ**.
