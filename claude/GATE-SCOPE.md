# PHẠM VI GATE — 18/11/2026

## Hai mức gate

| Mức | Nơi chạy | Kết quả | Ghi chú |
|---|---|---|---|
| **CI core** | GitHub Actions / clone sạch | **211 đạt / 0 trượt / 37 bỏ qua** | 35 test PC + `phong` + `smoke` bỏ qua có tên trong log |
| **Release gate** | Máy có `../server clone/server1` | **246 đạt / 0 trượt / 2 bỏ qua** | Bắt buộc trước go/no-go và trước deploy prod |

## Vì sao có 35 test PC

35 test trong `tools/bo-pc.mjs` đọc trực tiếp dữ liệu máy chủ PC (`settings/*.txt`, Lua, bảng drops) từ `../server clone/server1`. Thư mục này **không nằm trong git** (dữ liệu game gốc, dung lượng lớn, không được phép commit).

- Runner kiểm **file test tồn tại trước** khi xét skip: xoá file PC = FAIL, không được skip.
- `backend/test/pc-suite-manifest.mjs` chạy trong CI core: xác nhận đủ 35 tên, không trùng, từng file còn phụ thuộc dữ liệu PC.
- Khi thiếu dữ liệu, runner in rõ **tên từng test bị bỏ qua**, không im lặng.
- Floor CI = **211**, floor release = **246**; biến `MIN_PASS` không thể hạ dưới floor.

## Điều kiện release

1. `node tools/chay-tat-ca-test.mjs` trên máy có `server clone` = **252/0/2**.
2. Ghi SHA + kết quả vào `$HOME/vltk-release-gate.txt` **chỉ sau khi runner exit 0 và summary đúng**; script deploy yêu cầu `RELEASE_GATE_SHA` **bằng HEAD** + file có dòng `SHA=<head>`, `252/0/2`, `Tổng: 252 đạt, 0 trượt`.
3. Ghi SHA + kết quả vào `claude/prod-deploy-...md` ở bước 6 runbook (thủ công).
4. Nếu máy release không có dữ liệu PC, **không được** gọi là “gate 246”; chỉ được ghi “CI core 211”.

## Muốn CI chạy PC suite

Cần một trong hai:
- Đưa dữ liệu `server clone/server1` vào CI qua private artifact/secret (không commit).
- Hoặc tách job `pc-suite` có quyền truy cập artifact riêng; job này bắt buộc pass trước khi merge.

Chưa có artifact riêng → PC suite chỉ chạy ở release gate.
