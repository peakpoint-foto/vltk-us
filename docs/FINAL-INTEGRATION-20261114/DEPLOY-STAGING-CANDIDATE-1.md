# Deploy staging — candidate-1 (16/11/2026)

Nhánh: `codex/candidate-1-20261116` = candidate-0 (`93dc131`) + merge `map-import-20261115` + sửa fixture `private-cast-resources` + sửa banner Săn Nhím mobile.
Chỉ deploy **staging** (`vltk-web-staging`, D1 `cd2055f2…`). Không production, không `PRIVATE_FARM_V2`, giữ allowlist QA.

## Trạng thái đã xác minh trước deploy
- Full suite (Node 22.23, dữ liệu `server clone` + payload media thật): 259 script đạt; 9 script đỏ trong tài liệu 14/11 đều đạt; probe E09 (`e09-khong-bang-chung`) đạt.
- Không phải test / chưa kết luận: `final-game-server`, `travel-game-server` (server chạy mãi), `lease-soak`, `presence-load-runtime` (soak/load, chưa có số đo), `qc-staging-online`/`qc-staging-contributors` (cần staging + mật khẩu QA), `lam-an-publishers` (cần `_giai-ma-map`, ngoài Git).
- Staging D1 đã ở migration `0024` (có hai file `0018_*`), 78 bảng; mọi bảng của schema candidate-1 đều có (đối chiếu bằng truy vấn đọc). **Không áp thêm migration.**
- Version Worker hiện tại trên staging chưa xác định được từ phía Claude; script ghi `deployments-after.txt`.

## Chạy
```
git fetch && git checkout codex/candidate-1-20261116 && git pull
bash tools/deploy/staging-candidate-1.sh
```
Script: kiểm điều kiện → tạo thư mục deploy (file candidate thắng; payload 22.993 asset + overlay 80/100/162 chỉ bổ sung file thiếu) → backup D1 → kiểm migration (chỉ đọc) → kiểm tên secret → dry-run → hỏi `DEPLOY` → deploy → kiểm 401/200. Gửi lại thư mục log cho Claude.

## Checklist game thật (tài khoản QA, desktop + mobile, ảnh từng mốc)
1. Đăng nhập → vào thế giới, HUD Sơ nhập hiện (desktop + mobile), không `undefined`/`NaN`.
2. Nhân vật Task1000 ở bước 420/430: HUD chỉ NPC theo môn phái, bấm chỉ đường không tự nhận thưởng.
3. Ba Lăng → Xa phu → Biện Kinh: banner Săn Nhím trên **mobile** hiện đủ cả giờ lẫn `hôm nay x/y` (xuống dòng, không bị cắt).
4. Mở 3 thành 80 Dương Châu, 100, 162 Đại Lý: thấy cảnh, NPC, âm thanh; không màn đen.
5. Đánh 1 quái thật + nhặt + giao nhiệm vụ; đăng xuất/đăng nhập lại giữ tiến độ và tài sản.
6. Tài khoản ngoài allowlist: HTTP và `/ws` bị từ chối (401/403).
Claude đối chiếu phía server bằng truy vấn D1 chỉ đọc sau khi bạn chơi xong.

## Việc còn mở sau deploy
E09 chỉ đóng bằng test local; probe trên staging, restore xuyên D1/DO/R2, đo tải 50–200 CCU, hai realm (H3/H4/M0–M6), weekly v3 vẫn chưa làm. Mức sử dụng: **QA nội bộ**, chưa phát hành công khai.
