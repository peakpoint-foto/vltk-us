# Minh Chu financial settlement implementation plan

**Goal:** prevent duplicated/lost items, EXP and gold when character assets and daily quest state diverge under failures, retries or stale progress requests.

**Architecture:** use the existing raw CID/version reader, request intent and guarded D1 batch. Every quest mutation participates in character CAS plus exact quest-row snapshot CAS, including progress-only mutations that otherwise could reopen claimed rewards. Receive herbs through the existing capacity/metadata/UID-aware inventory allocator. Declare the missing history schema idempotently; preserve existing rows and daily account/slot scope.

**Files:** `backend/src/api/minhchu.js`, new `backend/test/minhchu-atomic.mjs`, phase handoff/image. No changes to native server1, rates, dialogue/quest scenarios or combat authority. Native parity and authoritative location/harvest time remain broader audit gates; a persistence fix does not close them.

- [x] Write and run strict SQLite plus actual local D1 reproducers for marker failure/ignore, stale progress reopening rewards, CID replacement, same-CID retry, inventory capacity/UID collisions, concurrency and fresh schema. RED137998a7d105f75eaa5d452737c42e3c8bc8b45d:8PASS/14FAIL per backend before source edits.
- [x] Pin raw CID/version. Prepare initial conditional insert or exact snapshot update, commit character and quest together with guards. Apply safe herb receiving without truncation. Keep reward formulas and other quest rules unchanged.
- [x] Final26strict+26D1+112related=164PASS; independent JS/security and fixture review approved. GREENfdcf00149b23f24b92f744f1d5b0ac0c86878a23. PHASE-E68-MINHCHU-ATOMIC.md and E68-REPORT.png record exact dependencies, schema, integration order, open authority gates and rollback. No independent shared staging/production deploy; goal remains active.
