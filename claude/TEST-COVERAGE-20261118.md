# TEST COVERAGE — 18/11/2026

## Backend gate

- Máy có `server clone/server1`: **252 đạt / 0 trượt / 2 bỏ qua** (`phong`, `smoke` không có file).
- Clean clone/CI: **217 đạt / 0 trượt / 35 bỏ qua** — 35 test PC cần dữ liệu ngoài git (`tools/bo-pc.mjs`).
- Không có test nào fail im lặng; BO thiếu file = FAIL.

## Portal suite

- **27/27 PASS** (chạy tay trên worktree có đủ media/fixture).
- `seo-crawl` tự skip nếu Playwright không có (`_round2_lab/node_modules/playwright`).
- `schedule` đã chuẩn hoá giờ `H`/`HH:MM`, `thu` 0–6, từ chối giờ/thứ sai.

## Runtime-only (manual)

- 27 test cần `AUDIT_TOOL_MODULES` (miniflare/esbuild) chạy qua `node tools/chay-test-runtime.mjs`.
- CI `runtime-optional` chỉ chạy `workflow_dispatch`; lỗi `convertV4MiniflareOptions` có sẵn từ nhánh gốc, không phải regression.
- Danh sách 35 test PC: `claude/pc-suite-20261118.txt`.

## Kinh tế

- `npc-receipt-replay` 7/0; `npc-remaining-conservation` 35/0; `npc-asset-conservation` 36/0; `inventory-conservation` 26/0; `drink-conservation` 15/0; `drink-replay` 12/0.
- Mutation test từng fix S1–S5 đã chạy (reviewer-strong).

## Kết luận

Không còn test fail trong phạm vi repo; các skip đều do dữ liệu môi trường (PC server clone, Playwright, miniflare), được ghi rõ và không che regression.
