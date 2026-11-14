# Phong Hoa settlement repair and producer replay plan

**Goal:** preserve fee, entry, score and EXP under storage failure, competing requests, changed character and producer retries. Keep server1 as the final authority; no guessed rate or policy changes, no production deploy.

**Evidence:** API inserts attendance before character payment; exit zeroes account/day score then updates attendance before character EXP. Room `diemNguoi` separately overwrites D1 with cumulative in-memory totals. These require both a financial transaction repair and a subsequent producer/receipt fix; repairing API alone must not close the cumulative replay issue.

- [ ] Add strict SQLite and real local D1 reproducers for entry/exit failure and ignored writes, same-CID retry, replacement CID, score race across slots, concurrent producer update and missing schema. Add a separate full producer→exit→rewrite→exit diagnostic that remains OPEN until the producer protocol is fixed. Commit valid RED first.
- [ ] For API settlement, pin raw CID/version and batch character plus required attendance/score writes with changes guards. Consume only an exact score snapshot; retry if the producer changes it. Declare missing attendance table/index without deleting legacy duplicates. Keep fees/EXP formulas and existing re-entry semantics unchanged.
- [ ] Verify both databases plus economy/activity regressions; independent code/security review; reviewed GREEN checkpoint and exact dependency/schema/rollback handoff with image. API completion must explicitly retain producer replay, native combat/recipient authority and E09 gates as OPEN.
- [ ] Continue with a durable producer/receipt design covering replayed cumulative totals, multiple runs, day rollover, owner/CID binding, storage failure and legacy reconciliation. Do not certify online Phong Hoa before this gate passes.
