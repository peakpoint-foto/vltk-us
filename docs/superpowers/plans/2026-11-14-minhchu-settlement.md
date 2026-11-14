# Minh Chu financial settlement implementation plan

**Goal:** prevent duplicated/lost items, EXP and gold when character assets and daily quest state diverge under failures, retries or stale progress requests.

**Architecture:** use the existing raw CID/version reader, request intent and guarded D1 batch. Every quest mutation participates in character CAS plus exact quest-row snapshot CAS, including progress-only mutations that otherwise could reopen claimed rewards. Receive herbs through the existing capacity/metadata/UID-aware inventory allocator. Declare the missing history schema idempotently; preserve existing rows and daily account/slot scope.

**Files:** `backend/src/api/minhchu.js`, new `backend/test/minhchu-atomic.mjs`, phase handoff/image. No changes to native server1, rates, dialogue/quest scenarios or combat authority. Native parity and authoritative location/harvest time remain broader audit gates; a persistence fix does not close them.

- [ ] Write and run strict SQLite plus actual local D1 reproducers for marker failure/ignore, stale progress reopening rewards, CID replacement, same-CID retry, inventory capacity/UID collisions, concurrency and fresh schema. Commit valid RED before source edits.
- [ ] Pin raw CID/version. Prepare initial conditional insert or exact snapshot update, commit character and quest together with guards. Apply safe herb receiving without truncation. Keep reward formulas and other quest rules unchanged.
- [ ] Rerun both suites and related inventory/economy checks, request independent JS/security review, commit reviewed GREEN. Record exact dependencies, schema, integration order, open authority gates, rollback and clearly labeled local image. No independent shared staging/production deploy; goal remains active.
