# PHẠM VI GATE — 18/11/2026

## Hai mức gate

| Mức | Nơi chạy | Kết quả | Ghi chú |
|---|---|---|---|
| **CI core** | GitHub Actions / clone sạch | **217 đạt / 0 trượt / 35 bỏ qua** (đo 18/11 `ab38e07`; + bộ portal 125 test) | 35 test PC + `phong` + `smoke` bỏ qua có tên trong log |
| **Release gate** | Máy có `../server clone/server1` | **265 đạt / 0 trượt / 2 bỏ qua** (đo 18/11 sau merge 16 PR, `main` @ `0503402`) | Bắt buộc trước go/no-go và trước deploy prod |

## Vì sao có 35 test PC

35 test trong `tools/bo-pc.mjs` đọc trực tiếp dữ liệu máy chủ PC (`settings/*.txt`, Lua, bảng drops) từ `../server clone/server1`. Thư mục này **không nằm trong git** (dữ liệu game gốc, dung lượng lớn, không được phép commit).

- Runner kiểm **file test tồn tại trước** khi xét skip: xoá file PC = FAIL, không được skip.
- `backend/test/pc-suite-manifest.mjs` chạy trong CI core: xác nhận đủ 35 tên, không trùng, từng file còn phụ thuộc dữ liệu PC.
- Khi thiếu dữ liệu, runner in rõ **tên từng test bị bỏ qua**, không im lặng.
- Floor code = `max(MIN_PASS môi trường, số test trong BO − số test PC, 246 − số test PC)` (`tools/chay-tat-ca-test.mjs`). Vì vậy thêm test làm floor tăng khi `BO.length` vượt 246; còn **217 (CI core) và 265 (release gate) là số ĐO ngày 18/11 trên `main` @ `0503402`**, không phải hằng số floor. Portal suite được tính +1 khi có.

## Điều kiện release

1. `node tools/chay-tat-ca-test.mjs` trên máy có `server clone` = **265/0/2** (đo 18/11 trên `main` sau merge; floor tự tăng khi thêm test, gate chạy trên đúng SHA deploy).
2. Ghi SHA + kết quả vào `$HOME/vltk-release-gate.txt` **chỉ sau khi runner exit 0 và summary đúng**; script deploy yêu cầu `RELEASE_GATE_SHA` **bằng HEAD** + file có dòng `SHA=<head>`, `265/0/2`, `Tổng: 265 đạt, 0 trượt` (số phải khớp lần đo trên đúng SHA deploy).
3. Ghi SHA + kết quả vào `claude/prod-deploy-...md` ở bước 6 runbook (thủ công).
4. Nếu máy release không có dữ liệu PC, **không được** gọi là “gate 265”; chỉ được ghi “CI core 217”.

## Muốn CI chạy PC suite

Cần một trong hai:
- Đưa dữ liệu `server clone/server1` vào CI qua private artifact/secret (không commit).
- Hoặc tách job `pc-suite` có quyền truy cập artifact riêng; job này bắt buộc pass trước khi merge.

Chưa có artifact riêng → PC suite chỉ chạy ở release gate.
