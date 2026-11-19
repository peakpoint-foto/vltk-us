# AGENTS.md — Quy ước đội AI cho vltk-us

## 1. Bối cảnh repo

- Sản phẩm: web client + backend game Võ Lâm Idle.
- Stack: JavaScript ES modules (không TypeScript), Cloudflare Workers + D1 + Durable Object (`PHONG`), static assets HTML/JS.
- Test: các file `backend/test/*.mjs`, chạy bằng `node tools/chay-tat-ca-test.mjs`.
- Chưa có `package.json` ở root và chưa cài `wrangler` trên máy này.
- `package.json` ở root có script `test`; `wrangler` chạy qua `npx wrangler@4.162.0` (không cài global).
- `main` là nhánh đích cho PR (cập nhật 18/11/2026 — thông tin cũ "không có main" đã bỏ).
- Remote: `https://github.com/peakpoint-foto/vltk-us.git`.

## 2. Đội hình model (phương án B — cân bằng chi phí)

| Vai trò | Model | Variant |
|---|---|---|
| Planner / Architect | `claude-agent/sonnet` (Sonnet 5.5) | `high` |
| Executor (chính) | `opencode-go/deepseek-v4.1-flash` | `high` cho task khó, `low` cho boilerplate |
| Reviewer routine | `opencode-go/claude-haiku-5-5` | `low` |
| Reviewer tăng cường | `openai/gpt-6.1-sol` (GPT-6.1 Sol) | `medium` |

Quy tắc gọi model:

- Task rõ ràng, pattern có sẵn (1–3 file): **Executor** làm luôn, không cần Planner.
- Task 4–10 file hoặc logic mới: **Planner** viết spec + acceptance criteria trước.
- Mọi task phải qua **Reviewer routine**. Reviewer không được là chính Executor.
- Task chạm economy / payment / permission / auth / Durable Object state: bắt buộc **Reviewer tăng cường**.
- Không dùng model mạnh cho boilerplate, JSON data, rename, format.

### 2.1 Tự động điều phối (bắt buộc từ 2026-11-17)

Root session (`opencode-go/deepseek-v4.1-flash#high`) là orchestrator. Tự gọi subagent khi cần, không hỏi lại từng lần:

| Tình huống | Agent | Model |
|---|---|---|
| Task mới 4–10 file, cần spec/kiến trúc | `planner` | `claude-agent/sonnet#high` |
| Cần explore repo nhanh, nhiều nhánh | `explore` | `opencode-go/deepseek-v4.1-flash#high` |
| Code task bình thường | root tự làm | `opencode-go/deepseek-v4.1-flash#high` |
| Task dài, tách được phần độc lập | `shenron` | `opencode-go/deepseek-v4.1-flash#high` |
| Review diff thường | `reviewer` | `opencode-go/claude-haiku-5-5#low` |
| Economy/payment/permission/auth/Durable Object | `reviewer-strong` | `openai/gpt-6.1-sol#medium` |
| Cần phản biện plan trước khi làm | `vegeta` | `opencode-go/deepseek-v4.1-flash#high` |

Quy tắc:

- Task nhỏ, rõ ràng (1–3 file): không spawn subagent, root làm luôn.
- Reviewer luôn khác executor.
- Task nhạy cảm bắt buộc `reviewer-strong`, không dùng `reviewer` thường.
- Khi spawn, ghi rõ agent + model đang dùng trong cập nhật tiến độ.

## 3. Quy trình một task

1. **Planner** (nếu cần): đọc `CONTEXT.md` + file liên quan, ghi task vào `TASKS.md` gồm:
   - mục tiêu, phạm vi file, acceptance criteria, rủi ro.
2. **Executor**: tạo branch, implement, chạy test local, commit nhỏ.
3. **Reviewer routine**: review diff + kết quả test, comment lỗi/edge case.
4. **Reviewer tăng cường** (nếu task nhạy cảm): review độc lập.
5. **Executor** fix comment.
6. Test pass → merge → cập nhật `CONTEXT.md` / `TASKS.md`.

## 4. Git workflow

- `main` là nhánh ổn định, không commit trực tiếp.
- Branch: `feat/<task-id>-<slug>`, `fix/<task-id>-<slug>`, `refactor/<task-id>-<slug>`.
- Commit nhỏ, conventional commits:
  - `feat:`, `fix:`, `refactor:`, `test:`, `docs:`, `chore:`.
- PR bắt buộc review trước merge; squash merge.
- Không force-push lên branch đã có reviewer comment.

## 5. Definition of Done (DoD)

Một task chỉ được coi là xong khi:

- [ ] Đúng acceptance criteria trong `TASKS.md`.
- [ ] `node tools/chay-tat-ca-test.mjs` pass (hoặc test liên quan pass và ghi rõ lý do nếu chạy subset).
- [ ] Không thêm dependency mới nếu không cần.
- [ ] Không sửa file ngoài phạm vi task (trừ khi có ghi chú).
- [ ] Không commit secret, `.env`, file build, `.DS_Store`.
- [ ] Reviewer routine đã approve.
- [ ] Task nhạy cảm: Reviewer tăng cường đã approve.
- [ ] `CONTEXT.md` / `TASKS.md` được cập nhật.

## 6. Quy ước code

- Dùng ES modules, giữ style hiện có của file đang sửa.
- Không thêm comment nếu không được yêu cầu.
- Test đặt trong `backend/test/<ten>.mjs`, dùng `node:assert/strict`.
- JSON data lớn giữ đúng schema hiện có; không tự đổi key.
- Không đổi public API/route nếu chưa có yêu cầu.
- Không sửa `wrangler.toml` production khi chưa xác nhận.

## 7. Quản lý context (tiết kiệm token)

- Chỉ đọc/gửi file liên quan trực tiếp đến task.
- Planner đọc `CONTEXT.md` trước, không dump toàn bộ repo.
- Reviewer chỉ nhận diff + test output, không nhận toàn bộ file nếu không cần.
- Kết quả quan trọng phải ghi vào file, không dựa vào chat history.

## 8. Anti-patterns

- Hai provider cùng sửa một file trong cùng thời điểm.
- Reviewer review code của chính mình.
- Merge khi test chưa chạy.
- Để state/quyết định chỉ nằm trong chat.
- Dùng model mạnh cho task trivial.
- Tự ý refactor ngoài phạm vi task.
