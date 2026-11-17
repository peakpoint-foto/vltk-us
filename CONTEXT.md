# CONTEXT.md — Trạng thái & quyết định đã chốt

> File này là nguồn sự thật chung cho mọi provider. Cập nhật sau mỗi quyết định hoặc thay đổi lớn.

## 1. Snapshot repo

- Đường dẫn: `/Volumes/JXSERVER FULL/ALL JX/vltk-us`
- Remote: `https://github.com/peakpoint-foto/vltk-us.git`
- Branch hiện tại: `fix/tui-phu-20261117`
- Ngôn ngữ: JavaScript ES modules
- Runtime: Cloudflare Workers + D1 + Durable Object `PHONG`
- Frontend: HTML/JS tĩnh trong `src/`, `game.html`, `index.html`, v.v.
- Backend: `backend/src/` (nhiều module game/economy/PvE/PvP)
- Portal: `portal/src/`
- Test: `backend/test/*.mjs`
- Chạy test: `node tools/chay-tat-ca-test.mjs`
- Node hiện tại: `v26.13.0`
- `wrangler`: chưa cài trên máy này
- `package.json`: chưa có ở root

## 2. Quyết định đã chốt

### D001 — Đội hình model (2026-11-17)

Phương án B (cân bằng chi phí):

| Vai trò | Model | Variant |
|---|---|---|
| Planner / Architect | `claude-agent/sonnet` | `high` |
| Executor | `opencode-go/deepseek-v4.1-flash` | `high` / `low` |
| Reviewer routine | `opencode-go/claude-haiku-5-5` | `low` |
| Reviewer tăng cường | `openai/gpt-6.1-sol` | `high` |

Lý do:

- Executor DeepSeek Flash rẻ, đủ mạnh cho phần lớn task.
- Reviewer Haiku khác family với Executor → giảm blind spot chung.
- Planner/Reviewer mạnh chỉ gọi khi task mới, khó, hoặc nhạy cảm.
- Task economy/payment/permission bắt buộc reviewer tăng cường.

### D002 — Quy trình git

- `main` protected, làm việc trên branch `feat/`, `fix/`, `refactor/`.
- PR + review chéo trước merge, squash merge.
- Chi tiết trong `AGENTS.md`.

## 3. Khoảng trống đã biết

- Chưa có CI tự động (lint/typecheck/test).
- Chưa có `package.json` / script chuẩn hóa.
- Chưa cài `wrangler` trên máy local.
- Nhiều file `.DS_Store` chưa được ignore trong `.gitignore`.
- Test chạy thủ công bằng Node, chưa gắn vào pipeline.

## 4. Việc tiếp theo đề xuất

1. Thêm `.DS_Store` vào `.gitignore` và xoá khỏi working tree.
2. Tạo `package.json` tối thiểu với script `test` và `lint` (nếu cần).
3. Cài `wrangler` local để chạy dev/deploy.
4. Thiết lập CI chạy `node tools/chay-tat-ca-test.mjs`.
5. Chạy 1 task pilot để calibrate thời gian/chi phí model.

## 5. Câu hỏi mở

- Có cần lint rule riêng (ESLint) hay giữ style hiện tại?
- CI dùng GitHub Actions hay dịch vụ khác?
- Có môi trường staging riêng để test trước production không?
