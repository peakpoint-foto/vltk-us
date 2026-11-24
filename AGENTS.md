# AGENTS.md — Harness cho vltk-us

Luật bất biến. Định tuyến model ở `harness/models.json`, chính sách đường dẫn ở `harness/policy.json`. Không chép bảng model vào đây. Xem model thực tế: `node tools/harness-gate.mjs config`.

## 1. Repo

- Web client + backend game Võ Lâm Idle. JavaScript ES modules (không TypeScript).
- Cloudflare Workers + D1 + Durable Object (`PHONG`), static assets HTML/JS.
- Test: `npm test` (= `node tools/chay-tat-ca-test.mjs`). Test mới đặt ở `backend/test/<ten>.mjs`, dùng `node:assert/strict`, phải được đăng ký trong BO (CI kiểm).
- `wrangler` chạy qua `npx wrangler@4.162.0`, không cài global.
- Remote `https://github.com/peakpoint-foto/vltk-us.git`; `main` là nhánh đích.

## 2. Vai trò

| Vai trò | Nhiệm vụ |
|---|---|
| `planner` | Kế hoạch cho task nhạy cảm (T3) hoặc kiến trúc mới: spec, phạm vi file, acceptance, rủi ro → `TASKS.md` |
| `planner-lite` | Kế hoạch cho task thường từ 4 file (T2), cùng định dạng |
| `orchestrator` | Điều phối: chia task, giao `executor`, chạy verifier song song, tổng hợp, quyết định vòng sửa. Không tự viết code lớn |
| `executor` | Viết code theo spec; mặc định mọi task. **TẠM từ 2026-11-23: Sonnet 5.5** (opencode-go chậm/401); dự phòng theo thứ tự GPT-6.1-sol `low` → DeepSeek (khớp `~/.omp/agent/agents/executor.md`); khôi phục DeepSeek theo `roles.executor.temporary.restore` trong `harness/models.json` |
| `verifier-a` | Đồng kiểm họ openai (gpt-6.2-sol, fallback gpt-6.1-sol) |
| `verifier-b` | Đồng kiểm song song với `verifier-a`: **TẠM gpt-6.1-sol** (fallback gpt-6.2-sol) vì Sonnet đang là executor; khôi phục Sonnet khi executor về DeepSeek |

Quy tắc:
- Verifier khác họ với executor và với nhau, kể cả fallback (`config` kiểm).
- Không tự review: verifier không kiểm artifact do cùng model tạo ra (gate tự loại, ví dụ plan T2 do Sonnet viết thì chỉ `verifier-a` kiểm).
- Verifier làm độc lập, không thấy ý kiến của nhau; `orchestrator` tổng hợp (blocker/concern/nit).
- Opus chỉ cho T3/kiến trúc mới (hoặc làm fallback khi Sonnet lỗi) để giữ hạn mức.
- Khi model thực tế viết artifact khác model mặc định của role (do fallback), truyền `--author-model=<id>` cho `check`/`verify` (diff) và `--plan-author-model=<id>` cho `check` (plan) để gate loại đúng verifier. `verify` chỉ kiểm diff, thoát lỗi khi có blocker hoặc khi T3 thiếu verifier độc lập; T1/T2 thiếu verifier thì chỉ cảnh báo (vd diff do Sonnet viết thì verifier-b không tự kiểm). Verdict `changes` chỉ có concern/nit không chặn nhưng orchestrator phải xử lý hoặc ghi lý do bỏ qua.
- Không dùng planner cho boilerplate, rename, format; việc này để `executor` làm.
- Task 1–3 file rõ ràng: `orchestrator` giao thẳng `executor`, không spawn thêm agent; `orchestrator` tự gọi subagent theo bảng tầng mà không hỏi lại từng lần.
- `planner` (và `planner-lite`) đọc `CONTEXT.md` trước, không dump toàn bộ repo.
- Khi giao việc, ghi rõ role + model trong cập nhật tiến độ.

### Tầng task (`node tools/harness-gate.mjs check` in ra tầng và model)

| Tầng | Điều kiện | Plan | Kiểm plan | Kiểm diff |
|---|---|---|---|---|
| T0 | chỉ md/txt (trừ `AGENTS.md`, `harness/`, `.omp/`, `.github/`) | không | không | không |
| T1 | 1–3 file (gồm JSON dữ liệu, `AGENTS.md`, `harness/`), không nhạy cảm | không | không | verifier-a |
| T2 | ≥4 file, không nhạy cảm | planner-lite | verifier-a | verifier-a ∥ verifier-b |
| T3 | chạm `sensitivePaths` | planner (Opus) | verifier-a ∥ verifier-b | verifier-a ∥ verifier-b |

## 3. Quy trình một task

1. **Plan** (T2/T3): người lập plan ghi vào `TASKS.md` (mục tiêu, phạm vi file, acceptance, rủi ro).
2. **Kiểm plan:** verifier theo tầng nộp danh sách vấn đề độc lập; `orchestrator` tổng hợp, blocker phải giải quyết.
3. **Code:** branch `feat|fix|refactor|test|docs|chore/<slug>` (nên có task-id đầu slug; không commit trực tiếp `main`); `executor` commit nhỏ theo conventional commits (`feat:`, `fix:`, `refactor:`, `test:`, `docs:`, `chore:`). Không force-push nhánh đã có comment review.
4. **Gate:** `node tools/harness-gate.mjs check` + `npm test`. Diff chưa qua gate/test thì chưa gọi verifier.
5. **Kiểm diff:** verifier theo tầng, chỉ nhận diff + output test.
6. `executor` sửa theo comment; blocker còn mở thì không merge. PR squash merge; cập nhật `CONTEXT.md` / `TASKS.md`.
7. **Ghi log:** `node tools/harness-gate.mjs log <role> <task-id> <ok|fix|fail> [tokens] [usd]` (ghi `logs/runs.jsonl`, không commit); `report` tổng hợp theo role/model để chỉnh tầng sau ~20 task.

## 4. Cần người xác nhận trước

Sửa `backend/wrangler.toml`, `_headers`; chạy migration lên production; đổi public API/route; force-push; thêm dependency.

## 5. Definition of Done

- Đúng acceptance criteria; `npm test` pass (subset thì ghi lý do).
- Gate không báo lỗi; verifier đúng tầng đã approve (không còn blocker); task T3 cần cả hai verifier approve. PR luôn phải có review trước merge, trừ T0.
- Không thêm dependency mới nếu không cần; không sửa file ngoài phạm vi (nếu bắt buộc thì ghi chú trong PR).
- Không secret/.env/build artifact; không sửa file ngoài phạm vi.
- `CONTEXT.md` / `TASKS.md` cập nhật.

## 6. Quy ước

- Giữ style file đang sửa; không thêm comment nếu không được yêu cầu.
- Không đổi key schema JSON lớn.
- Kết quả quan trọng ghi vào file, không để trong chat. Handoff: cập nhật `claude/HANDOFF-LATEST.md` (tạo nếu chưa có), không tạo thêm file bàn giao theo ngày.
- Context: chỉ đọc file liên quan. Tự compact khi ~400k token (`harness/policy.json` → `context.compactAtTokens`, omp `compaction.thresholdTokens=400000`); trước khi compact phải ghi trạng thái task/quyết định vào `TASKS.md`/`CONTEXT.md`, không để chỉ trong chat.

## 7. Anti-patterns

- Hai agent/provider cùng sửa một file cùng lúc.
- Verifier review artifact do chính model đó tạo ra.
- Merge khi test hoặc gate chưa chạy.
- Để state/quyết định chỉ nằm trong chat.
- Dùng model mạnh cho việc trivial; tự ý refactor ngoài phạm vi.
- Chạy `log`/để file nội bộ (`logs/`, `harness/`) vào thư mục được Wrangler phục vụ: `.assetsignore` đã loại, không được gỡ.
