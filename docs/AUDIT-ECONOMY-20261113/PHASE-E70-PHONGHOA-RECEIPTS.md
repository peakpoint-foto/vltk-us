# E70 — Phong Hỏa actor receipts, owner admission and canonical room commit

2026-11-14; Group4. Worktree `E:\ALL JX\NEWEST\.codex-worktrees\online-economy-replay`; branch `audit/online-economy-replay`. No staging/production deployment.

Reviewed GREEN code **af7a45a75a1446b0182f173b38e67d18054cb41e**. This fixes replay for the new receipt protocol locally; it does not certify legacy migration, native combat parity or full online gameplay. E09 remains OPEN.

![Local verification, not gameplay or staging](E70-REPORT.png)

## Problem and resulting behavior

E69 showed that resetting an aggregate score in an atomic API transaction was insufficient: the room could re-publish its old cumulative totals and grant EXP again. Its dedicated probe paid640000 then1280000EXP with no new kills. Old rewards were account/day scoped, so another slot or replacement character could also receive them.

`phong/phonghoa.js` now creates one receipt for each eligible actor death, unique by opaque room run and server actor ID. The receipt records UID, slot, CID, server admission token, UTC earn day, point/kill values and EXP calculated from the unchanged existing web formula. It is never updated by the producer after creation. The deprecated cumulative `diemNguoi` method rejects publication; source search finds no production caller. The normal/boss point formula and damage approximation are preserved, not certified against server1.

Room actor/HP/score state and new receipts commit in the **same D1 batch**. A room event reloads the canonical JSON snapshot, serializes within the instance and uses an exact snapshot compare-and-swap to coordinate overlapping instances. Only a proven rolled-back `XungDot` retries. A lost response after commit propagates and invalidates heap state; the next event reloads D1 rather than guessing whether the kill committed. Ignored receipt or snapshot writes trigger rollback. Read/storage failure cannot silently start a new room.

Admission is now a server table, created or renewed in the same fee/character transaction. The room verifies authenticated UID/slot/CID, current zone/character flag, matching server token and active admission. A guard rechecks character version/token/active admission inside the kill batch. Editing character JSON alone cannot create admission. Admission includes its server UTC day, retaining the existing daily fee check and rotating the token on next-day entry. Exit intent pins that token across retries, so a stale exit cannot close a newly paid admission. Same-day repeated entry and existing exit/re-entry charging semantics remain covered.

Exit aggregates pending receipts only for the selected UID/slot/CID, through an autoincrement sequence watermark. It commits character EXP, the exact number of receipt claims, admission close and required attendance close together. Receipts arriving above the watermark remain pending. Pending earned receipts survive midnight; this avoids erasing an already-earned debt at the day boundary, while daily entry fees remain separate. The native expiry/eligibility policy remains an open parity gate.

All join, player damage, NPC damage and timer mutations share the canonical boundary. NPC reports are awaited. Host departure is persisted, with timer liveness reconciliation. Timer lifecycle decisions reload canonical state before deciding the room ended; a transient failed commit no longer kills the interval. An in-flight guard prevents interval backlog. Unrelated routes no longer preload global Phong Hỏa snapshots, so corrupt PH evidence cannot break another room/route.

Public output uses a separate `phVisible` clone from confirmed D1 state. It is refreshed after successful commit and retained on failure. Broadcasts and timer lifecycle decisions use that view, preventing another callback from exposing a tentative death while the financial batch is pending. The gated failure test verifies both the pending and failed states.

## Legacy data and deployment gate

Old `ph_diem` nonzero totals cannot prove which cumulative points were already paid or the historical earning CID. Old room snapshots lack the new money version/run contract. They are retained unchanged and explicitly held for reconciliation. The API blocks both paid entry and settlement when the account has unresolved old totals; it does not charge into a known blocked settlement. A preexisting legacy character flag without a server admission also holds rather than charging again. New room events reject unversioned snapshots instead of overwriting them.

No refund, assignment of old rewards to a new CID, balance zeroing, table dropping or silent legacy import occurs. **Legacy reconciliation is still unfinished.** New-protocol tests do not authorize resetting old state or deploying over live legacy rooms. A real inventory of staging/live legacy rows and evidence-backed reconciliation must precede activation; this thread did not inspect or alter remote data.

## RED/GREEN evidence and review

Initial RED `640a9c97f5142671ca9b4ed7f86a1432916f6674`:0PASS/22FAIL on strict SQLite and independently0PASS/22FAIL on actual local workerd D1. These exercised the real old room/API handlers; wrong-slot and replacement-CID cases actually received220000EXP. Tables were explicitly declared for receipt assertions; no SQL healing or skipped D1 cases.

Review/parent then found additional integration failures on the uncommitted working candidate. Test-only checkpoints retain them; they are **not** independent deployable source candidates:

- `e2c42dfc76a974350507a67fa4ec8a3b7ba533a3`:22PASS/4FAIL on the working candidate—host reassignment lost after reload, timer stopped after failure, next-day fee bypass, fee charged while legacy settlement blocked.
- `888606e7ceb89e2197974658078c012110f69576`:30PASS/1FAIL on the working candidate—corrupt PH snapshot broke an unrelated route. It also carries strengthened failure/retry fixtures.
- `9b974779aa19e999a88b2ed1aba36ab7bfc9bc63`:31PASS/1FAIL on the working candidate—tentative death broadcast before commit. This checkpoint also carries the final fixture schema day field.

The initial in-flight replacement assertion required a rejection; actual guarded retry safely returns without a kill when the original CID disappears. The final assertion checks unchanged canonical room, no receipt and no credited EXP rather than imposing an error shape. No financial assertion was removed. An index.js edit initially normalized mixed line endings; it was rebuilt from original bytes with minimal edits before final review. A probe rewrite tool patch was rejected before mutation and rewritten normally; no business result depended on that attempt.

| Final evidence | Result |
| --- | --- |
| New receipt suite, strict SQLite | 32PASS,0FAIL |
| Same receipt assertions, real local D1 | 32PASS,0FAIL |
| Adapted E69 API suite, strict SQLite | 24PASS,0FAIL |
| Same API assertions, real local D1 | 24PASS,0FAIL |
| Ten related regression suites | 136PASS,0FAIL |
| Total passing assertions | **248PASS** |
| Full Worker esbuild bundle, local/write:false | Passed,2855998bytes |
| Independent JS/security and fixture review | Approved after fixes, including output boundary |
| Diff whitespace verification | Passed |

Regression breakdown: central CAS7, activity16, Minh Chủ26, paid unlock12, raw rewards19, room rewards14, ground9, scenic storage11, hedgehog7, reward budget15 =136. Log: `current-e70-regression.log`. E69 retains every financial rollback/concurrency case on receipts, strengthening other-slot credit to zero; a newly earned receipt beyond the watermark is explicitly paid by the next claim rather than erased. Its test bypass fixture clears server admission as well as legacy state to force a genuinely new entry.

The32-case suite includes actual kill/claim/repeat, run and actor replay/restart, receipt/room failure and ignored writes, ambiguous committed kill/claim responses, correct owner/CID, in-flight replacement, forged/unpaid/closed admission, ignored insert/renewal, claim watermark, prior-day debt, overlapping room instances, legacy holds, host/timer recovery, next-day fee, stale exit, canonical read failure, unrelated route isolation and pending/failed output gating. D1 runs host handlers against real workerd storage, not authenticated Worker HTTP, browser gameplay, staged deployment or edge traffic. Runtime disposal is in `finally`.

Final positive-control probe:

```json
{"issue":"PH-CUMULATIVE-REPLAY","status":"REPLAY_REJECTED","firstExp":220000,"secondExp":220000,"cumulativeWriterRejected":true,"actorPacketReplayedAfterRestart":true,"receipts":1,"actualNewKillsAfterFirstClaim":0}
```

The probe first uses real admission/room handlers and a controlled1HP actor, proves a nonzero legitimate reward, then tests the forbidden cumulative publisher and actor packet replay after restart. Its result is not a test that merely disables all rewards. It does not simulate a full native battle.

```powershell
node --import ./backend/test/register.mjs backend/test/phonghoa-receipts.mjs
node --import ./backend/test/register.mjs backend/test/phonghoa-atomic.mjs
$env:AUDIT_REAL_D1='1'
node --import ./backend/test/register.mjs backend/test/phonghoa-receipts.mjs
node --import ./backend/test/register.mjs backend/test/phonghoa-atomic.mjs
Remove-Item Env:AUDIT_REAL_D1
$tests=@('legacy-cas-identity','activity-atomic','minhchu-atomic','tulam-unlock-atomic','raw-reward-identity','room-reward-atomic','durable-ground','mcv-storage','sannhim','room-reward-budget')
foreach($test in $tests){node --import ./backend/test/register.mjs "backend/test/$test.mjs";if($LASTEXITCODE -ne 0){exit $LASTEXITCODE}}
node --import ./backend/test/register.mjs backend/test/phonghoa-score-replay-probe.mjs
node --import ./backend/test/register.mjs backend/test/e09-economy-probe.mjs
```

## Schema, dependencies and ordered integration

1. **Schema:** retain characters ID/version/trigger/unique user-slot, NOT NULL `chan_nt.x`, E69 attendance/index and old `ph_diem` evidence. `phSchema` declares canonical `phong_tt` if absent plus the two new tables/index below. Existing incompatible shapes fail; no guessed backfill. Schema declaration is idempotent/cached per DB binding; failed declaration clears the ready cache.
2. **Reader:** raw character ID/data/version, E65 request intent, admission token/day; canonical owner joins users/characters and checks active server admission. HTTP fallback now carries canonical UID/slot/CID already obtained by the pulse handler. Compare shared reader versions before merge.
3. **Resource:** fee/entry JSON and server admission; canonical room actor/HP/score snapshot; pending receipt sequence watermark. `phVisible` is a separate committed projection, not financial authority. No inventory allocator changes.
4. **Authority:** admission/version guard and exact room snapshot CAS; token-pinned API retry. This improves settlement ownership but does not supply native attack cadence/range/skill authority.
5. **Death:** the existing web actor HP crossing produces the receipt within the same room batch. Native PvE death/PK/resource semantics remain unfinished; do not create another global kill-authority path from this event-specific repair.
6. **Recipient:** receipt UID/slot/CID/token are captured at earning. Only current matching CID claims; replacement and other slots retain zero credit. Old CID receipts remain durable for reconciliation rather than being retargeted.
7. **Reward:** producer INSERT plus snapshot are atomic; claimant EXP plus watermark/count-guarded receipt flags, admission and attendance are atomic. Rate values are captured at earning from the existing GH formula. Producer rows are immutable by the reviewed writers; claim changes only `claimed`.
8. **Outbox:** no cross-store publication queue is needed here because actor snapshot and receipts share D1. WS output uses confirmed `phVisible` after commit. Timer/WS handlers must retain the awaited boundary; do not restore old fire-and-forget NPC/score calls.

```sql
CREATE TABLE IF NOT EXISTS ph_admission(
 user_id INTEGER NOT NULL,slot INTEGER NOT NULL,character_id INTEGER NOT NULL,
 token TEXT NOT NULL UNIQUE,ngay TEXT NOT NULL,active INTEGER NOT NULL DEFAULT 1,
 PRIMARY KEY(user_id,slot,character_id));
CREATE TABLE IF NOT EXISTS ph_rewards(
 seq INTEGER PRIMARY KEY AUTOINCREMENT,run TEXT NOT NULL,actor INTEGER NOT NULL,
 user_id INTEGER NOT NULL,slot INTEGER NOT NULL,character_id INTEGER NOT NULL,
 token TEXT NOT NULL,ngay TEXT NOT NULL,diem INTEGER NOT NULL,giet INTEGER NOT NULL,
 exp INTEGER NOT NULL,claimed INTEGER NOT NULL DEFAULT 0,UNIQUE(run,actor));
CREATE INDEX IF NOT EXISTS ph_rewards_owner
 ON ph_rewards(user_id,slot,character_id,claimed,seq);
```

New canonical rooms carry `moneyV:1` and opaque `run`. There is no new enable flag: the new protocol applies to newly created/admitted rooms when the full candidate is run; legacy rooms hold explicitly. PvE preview remains default-off. No native server binary or rates were changed, and no new NPC scenario was developed.

| Exact tested file | Git blob |
| --- | --- |
| backend/src/ph-settlement.js | f26d88ab34b3b5495bb7ee16f7f2d3aaad1af543 |
| backend/src/api/phonghoa.js | 48cfe61bfa3f52bbe9f3cd2147adc80236ec2292 |
| backend/src/phong/phonghoa.js | beeced250e1ec2d0a9939f02dffaf121b3bc14aa |
| backend/src/phong/index.js | d171e42588d8cd4c2cd4408a27ec39d54729a908 |
| backend/src/nguyentu.js (E65) | 09bc902c3dabc8ed2d9cb70e07ef01e145e13d55 |
| backend/src/activity-schema.js | a17c3274f61161b2c0dc179dd7b92686ee1e12b3 |
| backend/schema.sql | 3e4f174c83fc5126bcb985b57708e680af63f9ee |
| backend/src/gioihan.js | b7b493613b68e5f4313c596c8c8a36d8fdb5bfd0 |

Production changes are the four source files above. Carry final versions of all three Phong Hỏa tests/probe; tests originated across RED checkpoints. Group2/3 final shared versions are unmerged/unverified here. Compare schema/reader/resource helpers and rerun the combined candidate. **Do not split old producer/new claimant or new producer/old claimant across deployments.** E69's aggregate API alone is superseded for new-protocol claims. The entire audit branch contains unfinished work and is not a release candidate merely because this checkpoint passes.

Coordinator chat `01a1da56-27f9-7333-877f-d9dd7fc4dbe3` owns combined integration and the single shared staging order. Local commit, integration, staging deployment and edge verification are separate gates. This thread reached only reviewed local checkpoint plus handoff.

## Rollback and outstanding gates

No deployment happened, so no remote rollback was applied. For a future activation, pause new admission/earning and inventory unclaimed receipts before any downgrade. Retain a backup and settle or explicitly reconcile new receipts under the new claimant; an old claimant cannot consume them. Revert the four source files together only after conflict/data review. Preserve `ph_rewards`, `ph_admission`, legacy aggregates and snapshots; never drop or zero them to make an old build start. Reverting GREEN blindly reopens cumulative replay and can strand new earned receipts.

Still required: evidence-backed legacy reconciliation and upgrade rehearsal; authenticated HTTP/WS and two-browser/full gameplay proof; native combat/skill/range/cadence/HP/death/recipient parity; source reward policy/expiry validation; day/run lifecycle and deployment/edge/load/soak testing on the combined candidate. Existing client-driven NPC combat approximations are not made native-authoritative by receipt uniqueness.

Fresh E09 remains OPEN: zone19/tpl11/hero30, zero actors/no hit evidence →195EXP+118gold; zone319/tpl588/hero200 NOT_REPRODUCED. The overall audit goal remains active. Continue with legacy/new protocol integration and remaining financial writers; do not mark the game ready from this phase.
