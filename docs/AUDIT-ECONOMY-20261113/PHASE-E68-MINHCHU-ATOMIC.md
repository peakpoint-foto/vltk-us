# E68 — Minh Chủ reward/progress atomicity and herb conservation

2026-11-14; Group4. Worktree `E:\ALL JX\NEWEST\.codex-worktrees\online-economy-replay`; branch `audit/online-economy-replay`. No staging or production deployment.

Reviewed GREEN **fdcf00149b23f24b92f744f1d5b0ac0c86878a23**. RED **137998a7d105f75eaa5d452737c42e3c8bc8b45d** reproduced8PASS/14FAIL on strict SQLite and independently8PASS/14FAIL on actual local workerd D1. The final test adds four positive/compatibility groups to that22-case reproducer. Carry the RED test plus GREEN source/test delta; RED alone is not a deployable candidate.

![Local results, not gameplay/staging](E68-REPORT.png)

## Confirmed problems and repair

`backend/src/api/minhchu.js` granted harvest items/EXP or final gold/EXP before a separate quest marker upsert. A failed marker left assets granted with the claim still available. An ignored marker reported200. Progress-only requests and initial assignments also upserted stale quest JSON unconditionally: a harvest-start request that read old progress could overwrite a subsequently completed/paid quest back to unclaimed, enabling another payment. Two different concurrent progress requests lost one mutation.

All quest mutations now participate in one guarded D1 batch: character CID/version update and guard, conditional quest write and guard. Raw ID/data/version and request-scoped `activityOwner` preserve the selected CID through retries. Progress-only operations also serialize through character CAS, rather than becoming an unguarded route around the financial claim marker. Existing quest updates match the original raw `nv`, `xong`, `thuong`, user/slot and UTC day. A quest change without a character version increment also fails the snapshot guard and retries from fresh state. Initial assignment may replace a prior-day row, but cannot reset an existing same-day row. Read-only menu and already-assigned paths do not update character JSON/version.

Harvest previously merged using local UID equal to item template number, so UID2569 on an unrelated potion received another potion instead of the herb. It also appended outside the real grid, omitted coordinates, and truncated the bag at120 entries. Harvest now uses `nhanMon` with the configured `l.mon` key, preserving item identity, legal stacks, fresh unique UIDs and actual grid placement. If all output cannot fit, persisted assets, EXP and harvest entitlement remain unchanged. An oversized legacy bag is preserved for reconciliation, not truncated. Existing `srv:` stacks are not rewritten into canonical `ms:` stacks by this phase.

The missing `minh_chu` schema is declared idempotently before use. Existing tables and records are retained; incompatible constraints/columns or malformed legacy records are not silently repaired. DDL may create an empty table even if a subsequent operation fails. Historical duplicate/lost rewards require separate reconciliation; no speculative refunds or deletions occur.

## Verification and limits

| Checks | Result |
| --- | --- |
| New strict SQLite final suite | 26PASS,0FAIL |
| Same assertions on actual local workerd D1 | 26PASS,0FAIL |
| Six related suites | 112PASS,0FAIL |
| Total | **164PASS** |
| Independent JS/security/source and fixture review | Approved, no material findings |
| Diff whitespace verification | Passed |

Both backends exercise marker ABORT/IGNORE, character write failure, replacement CID versions0/7 for harvest/final reward, stale progress reopening a paid quest, quest-only snapshot change, wrong-UID stack corruption, full grid,121-entry legacy overflow,99-stack split, same-CID retry, competing rewards, concurrent distinct progress, stale assignment, ignored initial insert and missing fresh table. Four final groups verify menu/version preservation, UTC rollover, positive harvest→reward arithmetic/repeat denial and all four herb keys with warehouse UID avoidance. Review approved the production diff and original22-case suites, then separately reviewed the four additions. Parent reran all26 cases on both backends. No test cases are skipped in D1 mode.

Regression breakdown: legacy CAS7, raw reward19, paid unlock12, inventory26, NPC shop13, NPC asset conservation35 =112. Raw log `current-e68-regression.log`. D1 uses host handlers against the real local runtime with finally-disposal; this is not authenticated Worker HTTP, browser gameplay, staging or edge proof. An initial byte-edit assertion detected LF source before any write and was corrected to preserve that file's original LF; no business patch was partially applied.

```powershell
node --import ./backend/test/register.mjs backend/test/minhchu-atomic.mjs
$env:AUDIT_REAL_D1='1'
node --import ./backend/test/register.mjs backend/test/minhchu-atomic.mjs
Remove-Item Env:AUDIT_REAL_D1
$tests=@('legacy-cas-identity','raw-reward-identity','tulam-unlock-atomic','inventory-conservation','npchang','npc-asset-conservation')
foreach($test in $tests){node --import ./backend/test/register.mjs "backend/test/$test.mjs";if($LASTEXITCODE -ne 0){exit $LASTEXITCODE}}
node --import ./backend/test/register.mjs backend/test/e09-economy-probe.mjs
```

No new NPC scenario, dialogue, reward amount or formula is developed. Existing harvest0.5% level need, final3% level need and20000gold remain as before. That preservation is not a claim that those web rules match server1. A read-only numeric/file search in server1 did not identify a matching authoritative quest script; search absence is not proof of absence. The four canonical `ms:` keys are from the existing web configuration. Full native parity, authority over location/movement/harvest duration/cooldowns, malformed/legacy quest reconciliation and historical character ownership remain OPEN. The existing handler's checks do not prove authoritative gameplay; this phase certifies financial persistence and item conservation under the tested cases.

## Dependencies and required integration order

1. **Schema:** retain characters ID/version/unique user-slot/trigger and NOT NULL `chan_nt.x`. Declare `minh_chu(user_id INTEGER NOT NULL,slot INTEGER NOT NULL,ngay TEXT NOT NULL,nv TEXT NOT NULL,xong INTEGER NOT NULL DEFAULT 0,thuong INTEGER NOT NULL DEFAULT 0,luc TEXT,PRIMARY KEY(user_id,slot))`. No destructive migration or new flag; existing history remains account/slot/day scoped.
2. **Reader:** raw CID/data/version; E65 request-wide character intent across attempts. Preserve the original serialized quest snapshot independently of the mutated draft.
3. **Resource:** current hero/inventory and existing `nhanMon` allocator. Allocate from fresh state on retry, scanning carried storage/equipment UIDs; never cache a whole hero or truncate inventory.
4. **Authority:** CID+version character CAS and exact quest-row conditional update/initial-day guard, followed by changes guards in the same D1 batch. This is settlement ownership, not combat/location authority.
5. **Death:** unchanged; no new HP/death authority path.
6. **Recipient:** request-pinned CID only. Cross-request historical quest ownership is unchanged and needs separate policy/reconciliation.
7. **Reward:** hero currency/EXP/items and progress/claim marker commit or roll back together; preserve current rates pending native evidence.
8. **Outbox:** none; no external action is sent.

| Tested file | Exact Git blob |
| --- | --- |
| backend/src/api/minhchu.js | f6f3ce44ec41d81f894b15dea060237d66f09392 |
| backend/src/nguyentu.js (E65) | 09bc902c3dabc8ed2d9cb70e07ef01e145e13d55 |
| backend/src/activity-schema.js | a17c3274f61161b2c0dc179dd7b92686ee1e12b3 |
| backend/src/tui.js | 0b779b56f669af8cf8bca1c73a5e5756ea26587a |
| backend/schema.sql | 3e4f174c83fc5126bcb985b57708e680af63f9ee |
| backend/src/minh-chu.json | b6a606fd753408b55eba69c1f700f9eb9e340d13 |
| backend/src/thuong.js | b256c457cccda28847869dc4e614a42ebf61c81b |

Only `minhchu.js` changes production behavior in GREEN. No shared helpers are changed here. Compare final group2/3 schema/reader/resource blobs with this tested combination and rerun after integration; those combined versions have not been merged/verified here. Keep PvE preview default-off. Do not deploy the entire audit branch based on this checkpoint.

Final coordinator chat `01a1da56-27f9-7333-877f-d9dd7fc4dbe3` owns integration and one combined shared staging deployment order. Commit, integration, staging deploy and edge verification remain separate gates. No independent shared staging/production deployment was attempted. Rollback: revert GREEN `fdcf00149b23f24b92f744f1d5b0ac0c86878a23` after conflict review; preserve valid history/entitlements/items and the table. Do not drop it or normalize/refund legacy rewards blindly. Revert restores known duplicate/loss paths.

## Still open

Fresh E09 probe: zone19/tpl11/hero30, zero actors/no hit evidence →195EXP+118gold, **OPEN**. Zone319/tpl588/hero200 →NOT_REPRODUCED. Exit0 is diagnostic, not closure. Full native combat/death/PK/resource/recipient/receipt integration and positive full gameplay remain required.

Next financial candidates remain Phong Hỏa attendance/score settlement and Dã Tẩu reward persistence. Phong Hỏa has separate writes and a cumulative room score writer; resetting its D1 score without room-side acknowledgement may reintroduce claimed totals. This is an inspection hypothesis requiring dedicated reproduction, not a repaired/closed issue. Overall audit goal stays active.
