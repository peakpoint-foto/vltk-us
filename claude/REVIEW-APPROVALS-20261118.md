# REVIEW APPROVALS — 18/11/2026

## reviewer-strong
- Phạm vi: config production, đăng ký, assets, deploy/rollback, preset công tắc, release gate, edge check.
- Verdict cuối: **APPROVE**.
- Ghi chú: HEAD sau cùng chỉ thêm tài liệu; phải tạo lại release gate 246/0/2 cho đúng HEAD sẽ deploy (kể cả sau merge).

## reviewer (routine)
- Phạm vi: diff P0, test, runner, script bash, tài liệu, phạm vi file.
- Verdict cuối: **APPROVE** cho merge vào `main`.
- Gate local `3989bf5`: 246 đạt / 0 trượt / 2 bỏ qua, exit 0.
- Ghi chú: marker release gate là bước thủ công; chấp nhận vì script kiểm SHA bằng HEAD + 3 dòng bằng chứng.

## Điều kiện còn lại (không chặn merge)
- Chạy lại release gate trên **đúng HEAD sau merge** và ghi `$HOME/vltk-release-gate.txt`.
- Hoàn tất rehearsal staging: preset, deploy, rollback, verify-only.
- Chủ dự án xác nhận admin/QA prod, `SESSION_KEY`, cửa sổ deploy, bảng 27 công tắc.
