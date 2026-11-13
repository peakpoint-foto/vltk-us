# NPC asset conservation implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task by task. Code review is delegated after implementation; implementation remains in this worktree.

**Goal:** Prevent paid NPC grants and crafting from producing inaccessible inventory, mixing item attributes, or overwriting a replacement character.

**Architecture:** Use the existing complete-item receiver (`nhanMon`) for capacity and stack identity. Apply inputs and outputs to one in-memory character and commit once with the existing CID/version guard. Pin CID across internal retries. No new database tables or deployment.

**Tech Stack:** Cloudflare Worker JavaScript, D1, strict SQLite regression fixtures.

**Spec:** This document, scope and invariants below.

## Global constraints

- Work only in `audit/online-economy-replay` and its dedicated worktree. Do not modify server1 or other worktrees.
- Keep existing prices, outputs, recipes and success probabilities. Server1 references: `script/global/npcghephuyentin.lua` (35%, failure consumes one, cap 500), `script/global/npctinsu.lua` (capacity before payment/grant), `script/sukien_nam/thang11/npc_thang11.lua` (capacity before Pay/AddItem). Web's existing grid and stack cap are not a claim of native stack parity.
- Scope: npchuyentinh.js, npccongtrang.js, npcsukien.js, npcvang.js, thuongcap.js, plus rejecting new grants when the shared receiver cannot place already-owned items. Preserve unrelated NPC behavior.
- All granted stacks have at most 99 items, complete metadata identity, distinct local UIDs, and valid non-overlapping grid positions. Rejection preserves persistent inputs, currency, points and reward flags.
- Character identity and version participate in the same atomic write. A retry cannot move the original intent to another character in the same slot.
- E09 remains OPEN: legacy PvE rewards still derive from client kill claims. The independent local probe observed EXP195 and gold118 without an admitted actor or attack. Requiring an extra client field does not resolve that boundary.

## Tasks

- [x] Add strict handler tests for bulk purchases, stack boundaries, metadata isolation, full bags, success/failure crafting, reward flags and replacement during read/retry.
- [x] Execute RED: 9 PASS / 26 RED. Reviewed test checkpoint precedes source fixes on this branch.
- [x] Replace unsafe grants with atomic capacity-aware grants; preserve native recipe constants; validate numeric inputs before coercion.
- [x] Pin CID and write with `activityWrite`/`chayNT` in each scoped handler.
- [x] Execute the same tests GREEN: 35/35, Worker/D1 13/13, inventory-runtime 12/12 and nine targeted regression suites. Independent reviewer reran 35/35 and 13/13; no actionable findings.
- [x] Update the audit report with reproduction, fixed scope, exact test evidence and remaining gaps. Commit E44–E45 on the dedicated branch; keep the overall goal active.

## Verification limits

Strict handler tests exercise declared schema and real CAS/batch logic; they do not substitute for production D1, live browser UI, network-loss intent dedupe, or full server1 combat parity. Repeat paid operations are separate purchases today; this phase does not claim request-level idempotency.
