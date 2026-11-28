# Võ Lâm Idle — vltk-us

Web client + backend game **Võ Lâm Idle** (bản US): Cloudflare Workers + D1 + Durable Object, JavaScript ES modules thuần (không TypeScript), HTML/JS tĩnh phục vụ qua Workers Assets.

Repo **private**. Production đang chạy bản không có T09; chưa deploy bản hiện tại — xem `claude/PROD-DEPLOY-LENH-20261128.md`.

## Yêu cầu

- Node **26** (CI dùng `node-version: "26"`).
- Không cần cài dependency: repo không có `node_modules`, test chạy bằng `node:test` + `node:assert`.

## Chạy test

```bash
npm test                       # = node tools/chay-tat-ca-test.mjs
```

- Kỳ vọng trên `main`: **298 đạt / 0 trượt / 37 bỏ qua** (35 test PC + `phong`, `smoke`).
- 35 test PC cần checkout `../server clone/server1` cạnh repo; thiếu thì bỏ qua, không fail.
- Chạy một test: `node --import ./backend/test/register.mjs backend/test/<tên>.mjs`.
- Test `workerd`/runtime cần miniflare 4 + biến `AUDIT_TOOL_MODULES` (xem `CONTEXT.md` mục 17).
- Test mới phải đăng ký trong `tools/test-registry.json` + `tools/bo-core.mjs`; CI chặn file mới chưa đăng ký.

## Cấu trúc

| Đường dẫn | Nội dung |
|---|---|
| `backend/src/` | Worker, D1, Durable Object (`PHONG`, `PVE_WORLDS`), API game, room rewards |
| `portal/` | Portal/CMS, migration D1 (`portal/migrations/`), test portal |
| `src/`, `*.html` | Client game (UI v5), service worker, trang tĩnh |
| `assets/` | Dữ liệu game + sprite/âm thanh (158 MB, không LFS) |
| `tools/` | Test runner, harness gate, deploy/ops scripts |
| `claude/` | Báo cáo audit, handoff, runbook deploy, quyền thường trực |
| `harness/` | Policy/model routing cho `tools/harness-gate.mjs` |

## Tài liệu

- `AGENTS.md` — quy ước đội AI, quy trình, DoD.
- `TASKS.md` — quyết định và bằng chứng theo task (bảng T09…, audit).
- `CONTEXT.md` — bối cảnh kỹ thuật, môi trường staging/production, giới hạn test.
- `claude/AUDIT-GIT-20261128.md` — audit toàn diện git + việc đã sửa.
- `claude/QUYEN-THUONG-TRUC.md` — việc agent được tự làm, việc cấm cứng.
- `claude/PROD-DEPLOY-LENH-20261128.md` — chuỗi lệnh deploy production.
- `claude/T09-ROLLBACK-GATE-20261126.md` — bằng chứng/rollback policy T09.

## Quy trình

- `main` là nhánh ổn định; việc mới làm trên nhánh `feat|fix|docs|test|chore|refactor/<slug>` từ `origin/main`, mở PR, squash merge khi CI xanh.
- `node tools/harness-gate.mjs check origin/main` phân tầng diff; `verify <base>` gọi verifier độc lập (cần `omp` có credential). `tools/ops/`, `tools/deploy/`, migration, `backend/src/` là **T3** — bắt buộc 2 verifier.
- CI: `.github/workflows/test.yml` (PR + push `main`), `harness-gate.yml` (PR, cảnh báo).

## Vận hành

- Production: Worker `vltk-web`, D1 `vltk-web`, R2 `vltk-media`; cấu hình `backend/wrangler.toml`.
- Staging: `vltk-web-staging` (dùng `staging-migrations`, có `REALM_ID="ctc"`).
- Migration mới nhất: `portal/migrations/0029_room_reward_conflicts.sql` — **phải áp trước** khi deploy bản có T09.
- Deploy chỉ do chủ dự án chạy: khóa release gate, cửa sổ deploy, `REALM_ID` production, gõ `DEPLOY`.

## Bảo mật

- Không commit `.env`, `.dev.vars`, khóa `.pem/.key`, `node_modules`.
- Báo lỗi bảo mật cho chủ dự án, không mở issue công khai (repo private).
