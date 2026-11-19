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

1. `node tools/chay-tat-ca-test.mjs` trên máy có `server clone` = số đạt bằng BO hiện hành, 0 trượt, 2 bỏ qua có tên `phong`/`smoke` (đo 18/11 là 265; floor tự tăng khi thêm test, gate chạy trên đúng SHA deploy).
2. Ghi manifest bằng `node tools/deploy/ghi-bang-chung-release.mjs --out "$HOME/vltk-release-gate.json"` **chỉ sau khi runner exit 0 và summary đúng**; script deploy yêu cầu `RELEASE_GATE_SHA` **bằng HEAD** + manifest JSON đúng schema/SHA/registry/skip. Marker cũ `$HOME/vltk-release-gate.txt` và `252/0/2` không được chấp nhận.
3. Ghi SHA + kết quả vào `claude/prod-deploy-...md` ở bước 6 runbook (thủ công).
4. Nếu máy release không có dữ liệu PC, **không được** gọi là “gate 265”; chỉ được ghi “CI core 217”.

## Manifest release gate (G01)

- File mặc định `$HOME/vltk-release-gate.json`; `RELEASE_GATE_FILE` đổi đường dẫn.
- Sinh bằng `node tools/deploy/ghi-bang-chung-release.mjs --out <file>` trên đúng HEAD, tracked clean, có `../server clone/server1` và `../Client_VLTK`. Generator chạy test trong snapshot `git archive <SHA>` (không chạy trên cây làm việc), kiểm lại HEAD/tracked-clean sau khi chạy, tự kiểm rồi mới ghi file tạm và đổi tên.
- Khóa HMAC mặc định `$HOME/.vltk-release-gate.key` (regular file, thuộc user hiện tại, mode 600, không symlink; `RELEASE_GATE_KEY` đổi đường dẫn; không commit, không đưa vào manifest). Manifest có `proof` HMAC-SHA256 để marker tự viết không qua cổng. HMAC chứng minh người giữ khóa đã ký, không phải attestation từ xa; bảo vệ quyền đọc khóa là trách nhiệm owner.
- Schema version 1: `format`, `version`, `generatedAt`, `source{sha 40 hex, branch, trackedClean}`, `node vX.Y.Z`, `profile=release`, `presence{pcData, clientData, portal}`, `registry{bo{count,hash}, pc{count,hash}, core, extras}`, `suites{backend,portal}{command,exitCode,pass,fail,skipped,total}`, `proof{alg,value}`.
- Cổng chỉ qua khi: SHA khớp HEAD; registry BO/PC khớp hash checkout; backend exit 0, fail 0, pass = BO, total = BO + 2, skip đúng `{phong, smoke}`; portal exit 0, fail 0, skip rỗng, pass ≥ 125, command khớp danh sách `portal/test`; presence đủ; proof HMAC đúng; không có khóa lạ.
- Marker cũ `252/0/2` và file text cũ không được chấp nhận; không có fallback. File hỏng/thiếu/không đọc được hoặc thiếu khóa/verifier thì cổng dừng.

## Muốn CI chạy PC suite

Cần một trong hai:
- Đưa dữ liệu `server clone/server1` vào CI qua private artifact/secret (không commit).
- Hoặc tách job `pc-suite` có quyền truy cập artifact riêng; job này bắt buộc pass trước khi merge.

Chưa có artifact riêng → PC suite chỉ chạy ở release gate.
