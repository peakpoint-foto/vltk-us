# TASKS.md — Backlog & phân công

> Trạng thái: `todo` → `in-progress` → `review` → `done`.
> Mỗi task chỉ có một owner tại một thời điểm. Cập nhật file này khi bắt đầu/kết thúc.

## Bảng task

| ID | Task | Owner | Reviewer | Trạng thái | Branch | Acceptance criteria |
|---|---|---|---|---|---|---|
| T001 | Thêm `.DS_Store` vào `.gitignore` | Executor | Reviewer routine | todo | `chore/t001-gitignore` | `.DS_Store` không còn xuất hiện trong `git status` |
| T002 | Tạo `package.json` tối thiểu + script test | Planner → Executor | Reviewer routine | todo | `chore/t002-package` | `npm test` chạy `node tools/chay-tat-ca-test.mjs` |
| T003 | Thiết lập CI chạy test | Planner → Executor | Reviewer routine | todo | `chore/t003-ci` | CI pass trên PR mẫu |
| T004 | Task pilot (chọn 1 bug nhỏ) | Executor | Reviewer routine | todo | `fix/t004-pilot` | Test liên quan pass, reviewer approve |

## Mẫu task mới

```md
### Txxx — <tên task>

- **Mục tiêu**:
- **Phạm vi file**:
- **Không làm**:
- **Acceptance criteria**:
  - [ ]
  - [ ]
- **Rủi ro**:
- **Owner**:
- **Reviewer**:
- **Branch**:
```

## Quy tắc cập nhật

- Bắt đầu task: đổi trạng thái `todo` → `in-progress`, ghi branch.
- Gửi review: đổi `in-progress` → `review`.
- Merge xong: đổi `review` → `done`, ghi commit/PR.
- Task nhạy cảm (economy/payment/permission/auth/Durable Object): ghi rõ reviewer tăng cường.
