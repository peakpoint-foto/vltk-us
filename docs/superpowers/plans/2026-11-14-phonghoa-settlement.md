# Phong Hoa settlement repair and producer replay plan

**Goal:** preserve fee, entry, score and EXP under storage failure, competing requests, changed character and producer retries. Keep server1 as the final authority; no guessed rate or policy changes, no production deploy.

**Evidence:** API inserts attendance before character payment; exit zeroes account/day score then updates attendance before character EXP. Room `diemNguoi` separately overwrites D1 with cumulative in-memory totals. These require both a financial transaction repair and a subsequent producer/receipt fix; repairing API alone must not close the cumulative replay issue.

- [x] RED6e06a53921ae984f8572f5bda185e5e4c3d145b8:6PASS/15FAIL on each backend. Producer→exit→same totals→exit diagnostic confirms OPEN640000→1280000EXP without new kills.
- [x] For API settlement, pin raw CID/version and batch character plus required attendance/score writes with changes guards. Consume only an exact score snapshot; retry if the producer changes it. Declare missing attendance table/index without deleting legacy duplicates. Keep fees/EXP formulas and existing re-entry semantics unchanged.
- [x] Final24strict+24actualD1+108related=156PASS; independent API-scoped review approved. GREEN92e87c08834c218d99d170a763994f29d2eded60. PHASE-E69-PHONGHOA-API-ATOMIC.md/E69-REPORT.png record exact dependencies/schema/rollback and OPEN producer/native/E09 gates.
- [ ] E70GREENaf7a45a75a1446b0182f173b38e67d18054cb41e now covers new actor receipts, canonical state, replay/restart, owner/CID, daily admission and output/failure boundaries (248PASS). Legacy reconciliation and full native/online integration remain unfinished: keep this overall producer/migration gate OPEN. Do not certify online Phong Hoa before those remaining gates pass.
