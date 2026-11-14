# E69 — Phong Hỏa API settlement; cumulative producer replay remains OPEN

2026-11-14; Group4. Worktree `E:\ALL JX\NEWEST\.codex-worktrees\online-economy-replay`; branch `audit/online-economy-replay`. No staging/production deployment. This checkpoint repairs API transaction failures; it does **not** close the Phong Hỏa reward protocol.

Reviewed GREEN **92e87c08834c218d99d170a763994f29d2eded60**. RED **6e06a53921ae984f8572f5bda185e5e4c3d145b8**,6PASS/15FAIL on strict SQLite and independently6PASS/15FAIL on actual local D1. Three final compatibility/migration groups extend that21-case reproducer. Carry the RED tests/probe plus GREEN source/test delta. RED alone is not a deployment candidate.

![Local verification, not gameplay/staging](E69-REPORT.png)

## Confirmed API defects and fixes

Entry inserted attendance before character payment/position persistence. A failed or replacement-CID character write left an orphan attendance record. Ignored attendance still charged and reported200. Competing initial entries could fail at uniqueness rather than retrying cleanly.

Exit consumed account/day score and closed attendance before saving EXP. Character failure, replacement or internal retry could erase unclaimed score without payment. Attendance failure also erased score. Ignored score consumption could still grant EXP. A producer increase between read and reset was overwritten, paying640000EXP instead of the1500000 due for the updated snapshot. Two different slots could each spend the same account score, paying1280000 instead of640000.

The API now reads raw character ID/data/version, pins request CID through `activityOwner`, and commits character plus participating attendance/score operations in one `chayNT` batch with changes guards. New entry insert is conditional on the owner/day unique key. Exit consumes exactly the raw score snapshot (`diem` and `giet` in the predicate); a changed snapshot causes rollback and retry. Active attendance is read before conditional closing, allowing a required update to be guarded while preserving existing zero-score/idempotent exit behavior. A character failure cannot consume score or publish an attendance transition.

The missing `phong_hoa` table and owner/day unique index are declared without deleting records. Existing duplicates reject index creation, preserving evidence and charging nothing. Empty schema objects may persist outside a failed financial batch. No legacy attendance/score repair or refund is inferred automatically.

## Critical OPEN producer defect

The actual room implementation `PHONG_HOA.diemNguoi` overwrites `ph_diem` with cumulative in-memory totals. After an API payout resets D1 to zero, re-emitting those same totals restores already-consumed score. The dedicated producer→exit→same-producer-totals→exit probe remains:

```json
{"issue":"PH-CUMULATIVE-REPLAY","status":"OPEN","firstExp":640000,"secondExp":1280000,"producerReplayedSameTotals":true,"actualNewKills":0}
```

This output was reproduced before and after the API fix. Exact numeric snapshot matching cannot distinguish a newly earned balance from an already-paid balance reintroduced with the same numbers. The room producer is deliberately unchanged in this checkpoint. **Do not describe this as full duplicate-EXP prevention or approve Phong Hỏa release.** The next required work is a durable producer/receipt protocol covering actor/run identity, owner/CID, publication failures/restarts, multiple runs, day rollover and legacy reconciliation. The plan's final producer gate remains unchecked.

## Verification

| Suite | Result |
| --- | --- |
| New final strict SQLite API suite | 24PASS,0FAIL |
| Identical assertions on real local workerd D1 | 24PASS,0FAIL |
| Seven related suites | 108PASS,0FAIL |
| Total passing assertions for API repair | **156PASS** |
| Cumulative producer diagnostic | **OPEN**, not counted as passing repair |
| Independent JS/security/fixture review | Scoped API approval; no additional findings |
| Diff whitespace verification | Passed |

The24 groups cover CID replacement versions0/7 on entry/exit, character/attendance/score failures and ignored writes, concurrent producer increase, cross-slot spending, same-CID retry on both payment/reward, competing entry/exit, insufficient funds/level, both test bypass flags, menu/zero-score behavior, existing re-entry policy, duplicate legacy rows and fresh schema. Both backends run all groups with no silent skips. Real D1 means host handler/database runtime, not authenticated Worker HTTP or browser/staging/edge. Runtime cleanup is in `finally`. A probe-only syntax error was corrected before the recorded business RED; no source edit preceded valid RED.

Regression counts: Minh Chủ26, paid unlock12, legacy CAS7, activity16, login/online14, raw rewards19, reset14 =108. Raw output: `current-e69-regression.log`.

```powershell
node --import ./backend/test/register.mjs backend/test/phonghoa-atomic.mjs
$env:AUDIT_REAL_D1='1'
node --import ./backend/test/register.mjs backend/test/phonghoa-atomic.mjs
Remove-Item Env:AUDIT_REAL_D1
$tests=@('minhchu-atomic','tulam-unlock-atomic','legacy-cas-identity','activity-atomic','login-online-owner','raw-reward-identity','taytuy-atomic')
foreach($test in $tests){node --import ./backend/test/register.mjs "backend/test/$test.mjs";if($LASTEXITCODE -ne 0){exit $LASTEXITCODE}}
node --import ./backend/test/register.mjs backend/test/phonghoa-score-replay-probe.mjs
node --import ./backend/test/register.mjs backend/test/e09-economy-probe.mjs
```

Fees, level/EXP formulas and existing re-entry semantics are unchanged. Specifically: repeated entry while `hero.ph` is set does not charge again; exit clears it and subsequent entry charges the existing fee again, even though the same-day attendance record already exists. The historical record is not converted into a per-run payment ledger, and its `ket` state is not redesigned here. Test bypass still requires both request `test:1` and environment `TEST_MODE:"1"`. Existing account/day score can be consumed by a selected slot once under this API transaction; that is not proof the selected slot is the native-authorized earner.

A read-only server1 filename search found fenghuo-related scripts but did not establish a matching Phong Hỏa mission contract. No native binary is run/changed. Preserving web rates is not certification against server1. Score provenance, authoritative membership/combat/location, native reward policy, legacy score attribution and day rollover remain unfinished. No online-completeness or balance proof is claimed.

## Integration dependencies and order

1. **Schema:** retain characters ID/version/unique user-slot/trigger, `chan_nt.x NOT NULL` and existing `ph_diem` account-key schema. New attendance declaration: `phong_hoa(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER NOT NULL,slot INTEGER NOT NULL,ngay TEXT NOT NULL,cap INTEGER,phi INTEGER,ket INTEGER NOT NULL DEFAULT 0,diem INTEGER NOT NULL DEFAULT 0,vao_luc TEXT,ra_luc TEXT,UNIQUE(user_id,slot,ngay))`; index `phong_hoa_owner_day(user_id,slot,ngay)` unique. Existing duplicates must be reconciled separately, not deleted.
2. **Reader:** raw ID/data/version and E65 request intent across retries. Read raw score and active attendance on the fresh attempt.
3. **Resource:** fresh hero gold/EXP/entry/position and current account/day score. No item allocator changes.
4. **Authority:** CID/version character CAS plus exact score consume and conditional attendance guards in one batch; producer origin/receipts are still OPEN.
5. **Death:** unchanged, no alternate HP/death authority.
6. **Recipient:** pin selected CID within the request; full earn-owner/slot and historical recipient authority remain unproved.
7. **Reward:** EXP and score consumption commit or roll back together. A durable producer receipt must still prevent reintroduction of already-paid cumulative balances.
8. **Outbox:** none introduced in this checkpoint. Producer publication/retry durability is part of the next required gate.

| Tested file | Exact Git blob |
| --- | --- |
| backend/src/api/phonghoa.js | 698ff2f8f8d13c773bbef5df9ee484713101bfa7 |
| backend/src/phong/phonghoa.js (unchanged producer) | 0ba65008dc091d0d5f2a13f8d59f67d338970a1f |
| backend/src/nguyentu.js (E65) | 09bc902c3dabc8ed2d9cb70e07ef01e145e13d55 |
| backend/src/activity-schema.js | a17c3274f61161b2c0dc179dd7b92686ee1e12b3 |
| backend/schema.sql | 3e4f174c83fc5126bcb985b57708e680af63f9ee |
| backend/src/gioihan.js | b7b493613b68e5f4313c596c8c8a36d8fdb5bfd0 |
| backend/src/phong-hoa.json | 4e9ec3bf61863d93962ee5d17e5eabaadc5c30a6 |

GREEN changes only the API production file and adds three test groups. Final group2/3 shared versions have not been integrated here: compare exact schema/reader/resource versions and rerun on the combined candidate. No new flag; PvE preview remains default-off. Do not deploy this whole branch or certify Phong Hỏa from the156 passing checks.

Coordinator chat `01a1da56-27f9-7333-877f-d9dd7fc4dbe3` owns combined integration and one shared staging order. Commit ≠ integration ≠ staging deploy ≠ edge verification. None of the latter gates is claimed. Rollback: revert GREEN `92e87c08834c218d99d170a763994f29d2eded60` after conflict review, preserving attendance/history/score evidence and tables. Do not drop data or refund blindly. Revert restores known partial-settlement defects and does not fix producer replay.

Fresh E09 remains OPEN: zone19/tpl11/hero30, zero actors/no hit evidence →195EXP+118gold; zone319/tpl588/hero200 NOT_REPRODUCED. Native combat/death/PK/resource/recipient/receipt integration and full positive gameplay remain required. Overall goal stays active; continue directly with Phong Hỏa producer replay before claiming reward safety.
