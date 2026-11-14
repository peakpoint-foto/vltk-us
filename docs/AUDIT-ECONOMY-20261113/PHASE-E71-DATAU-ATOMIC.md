# E71 — Dã Tẩu financial settlement and task CID; completion authority remains OPEN

2026-11-14; Group4. Worktree `E:\ALL JX\NEWEST\.codex-worktrees\online-economy-replay`; branch `audit/online-economy-replay`. No staging/production deployment.

Reviewed GREEN **f99a7eb2e91574193f8ee129222f749f54ab3da1**. Initial RED **08c93f9cde75b5f22ce9849b3bcb61681cd23b95**:2PASS/17FAIL on strict SQLite and independently2PASS/17FAIL on actual local D1. Test-only checkpoint **2b2bd7f60d580590d3a18e5dbc256a23b64a1680** captures forged assignment input RED29PASS/1FAIL on the uncommitted working candidate; it is not a standalone deployable source checkpoint. Carry final tests from RED history and the source/probe from GREEN.

![Local verification, not gameplay or staging](E71-REPORT.png)

## Confirmed financial defects and repair

The old return handler marked a quest paid before character assets were saved, then inserted reward history separately. Character failure, replacement or CAS retry could consume the quest without payment; a history failure could leave payment without a corresponding log. Ignored marker/history writes could report200. Return and cancel omitted slot ownership. Granting items by local UID equal to template number increased unrelated item stacks, appended outside the real grid and truncated bags at120 entries.

Return now uses raw character ID/data/version and request CID intent. It reads the pending quest under account/slot/day, requires that task's captured CID, stages state1→2 plus unique history together with the CID/version character credit in one guarded `chayNT` batch. Each required write has a changes guard. Failure or ignored write rolls back money, EXP, activity points, items, quest state and history together. Competing return/cancel and different returns crossing a milestone serialize through the same character CAS.

Every configured grant is reserved through `nhanMon` on fresh inventory: canonical `ms:` key, separate UID allocation, metadata/stack/grid checks and no truncation. A full output set that cannot fit leaves the task and all persisted assets unchanged. All three configured milestone1000 items remain credited; the existing single-object response/history milestone representation remains unchanged. An oversized legacy bag is preserved for reconciliation.

Lifetime/weekly counts are read before the staged marker and add the current successful completion once. The base random item/value outcome is memoized under UID/slot/CID/task ID through internal CAS retries; only that outcome is cached, not hero, bag, UID or placement. Retry applies it to refreshed inventory and allocates a new UID when a concurrent item collides at1000000. Milestones/week counters and level-based EXP use fresh state. This is not a durable cross-HTTP random plan; successful task/history guards prevent another successful settlement, while failed uncommitted requests do not create a new cross-HTTP receipt contract.

Both manual and paid-assistant task creation now capture CID and join character CAS. Conditional INSERT enforces the existing50-per-day count and same-template duplication rule at the database boundary. Cancellation requires the selected slot/CID and pending state. The paid assistant unlock fee/history path from E67 is unchanged and independently rerun on actual D1.

Manual assignment additionally validates safe integer ID, exact catalog type, integer link in the current server level band and positive configured task weight; name comes from the catalog. Unknown IDs, type mismatch, fractional IDs, forged names and invalid/out-of-band links no longer become tasks. This validates existing web catalog eligibility; it does not prove native weighted selection, issued quotes, task completion or the native reward model.

## Schema and legacy handling

New `datauSchema` explicitly declares the previously missing task/history tables. Existing tables receive only a nullable `character_id` column when missing. It never assigns an old task to whichever character now occupies a slot. Both old-null and mismatched CIDs hold with an explicit reconciliation message; return/cancel do not delete or pay them. The assistant preserves a legacy active task instead of replacing it.

The history unique index on global task key `khoa` rejects duplicate legacy logs without deleting evidence. New task IDs use AUTOINCREMENT. Existing incompatible legacy ID allocation/default/schema behavior is not silently rewritten. A fixture initially relied on state DEFAULT1 after a deliberate legacy table without that default; setup now explicitly inserts state1, matching production creation. That harness correction is not a business RED/fix.

DDL can persist before a later financial operation fails; task/character/reward rows remain atomic. Historical losses/duplicates and unknown CID records require evidence-backed reconciliation. No automatic refunds, reassignment, item normalization, zeroing or drops occur.

## Server1 evidence and critical remaining authority defect

Read-only inspection identified the actual `global/seasonnpc.lua` include path into `task/newtask/tasklink`, rather than substituting the older `global/tasklink_head.lua` or unrelated `task/random` system. The older variants have different limits and reward logic.

In server1 `global/seasonnpc.lua`, `Task_Accept_01` rejects zero supplied items (around lines634–637); lines645–648 call `tl_checktask`, then `RemoveItemByIndex`, then award recording/grant. The current web export contains task names/weights, not the full native matching/progress requirements for all six types. The new tasklink head/award scripts also contain native progression and reward choices that differ from the simplified web model.

| Source, read only | SHA256 |
| --- | --- |
| server1/script/global/seasonnpc.lua | dbea79e7fc9fcf00a3a7591b9a4cfc4f71c26fe3713a62377a2d7fc7d2171c54 |
| server1/script/task/newtask/tasklink/tasklink_head.lua | 596de234bb76a46660b9dea03a5451c707bee88e627c4c175727dd2a2fcc5909 |
| server1/script/task/newtask/tasklink/tasklink_award.lua | 30bebdec3179bd249b6bcabb292962293f054c95d922aba196e081abd67fbd27 |

A fresh diagnostic using the final code and a valid catalog task still proves the completion bypass:

```json
{"issue":"DT-COMPLETION-AUTHORITY","status":"OPEN","webTask":1001,"type":1,"acceptStatus":200,"returnStatus":200,"itemsBefore":0,"submittedItem":false,"expGranted":29528,"goldGranted":24000,"itemsGranted":1}
```

The probe fixes RNG only to make the amount reproducible; no required item exists or is submitted. Exit0 is diagnostic, not issue closure. **The financial transaction fix does not fix or authorize this reward source. Do not approve Dã Tẩu release on these passing counts.** Next work must port the source-exact completion/item-consumption contracts and authoritative progress/selection, not accept a client-completed boolean. The full native reward/weekly/expiry model, including the current web weekly-cap comment versus behavior, is not certified. Existing rates/quantities/week policy are preserved here pending primary-source mapping; no guessed balance replacement is introduced.

## Verification

| Final suite | Result |
| --- | --- |
| Dã Tẩu strict SQLite | 30PASS,0FAIL |
| Same assertions on actual local workerd D1 | 30PASS,0FAIL |
| Eight related strict suites | 168PASS,0FAIL |
| Existing paid unlock, actual local D1 | 12PASS,0FAIL |
| Total financial/input passing assertions | **240PASS** |
| Full Worker bundle, local/write:false | Passed,2859999bytes |
| Independent JS/security/schema/fixture review | Approved in financial/ownership/input scope |
| Completion diagnostic and E09 | **OPEN**, not counted as repaired tests |
| Diff whitespace check | Passed |

The30 groups cover replacement versions0/7, failed and ignored writes on all three settlement participants, slot isolation, old-null/mismatched CID, full grid, legacy overflow, wrong-UID corruption, competing returns, same-CID retry, both assignment paths, replacement during assignment, cached outcome with real UID collision, multi-item milestone1000, capacity failure after base stack would fit, weekly tenth grant, concurrent milestone100, daily quota race, return/cancel race, safe schema append, duplicate history, forged input and fresh schema. All groups run on both backends without silent skips. Review independently reran both30-case suites and reviewed the remaining-completion diagnostic.

Regression breakdown: Phong Hỏa receipts32, PH API24, paid unlock12, Fuyuan6, inventory26, NPC asset conservation35, central CAS7, Minh Chủ26 =168. Raw log `current-e71-regression.log`. D1 runs host handlers against actual workerd storage, not authenticated Worker HTTP, browser/native gameplay, staging or deployed edge. No load/soak or full balance claim.

```powershell
node --import ./backend/test/register.mjs backend/test/datau-atomic.mjs
$env:AUDIT_REAL_D1='1'
node --import ./backend/test/register.mjs backend/test/datau-atomic.mjs
node --import ./backend/test/register.mjs backend/test/tulam-unlock-atomic.mjs
Remove-Item Env:AUDIT_REAL_D1
$tests=@('phonghoa-receipts','phonghoa-atomic','tulam-unlock-atomic','phucduyen-identity','inventory-conservation','npc-asset-conservation','legacy-cas-identity','minhchu-atomic')
foreach($test in $tests){node --import ./backend/test/register.mjs "backend/test/$test.mjs";if($LASTEXITCODE -ne 0){exit $LASTEXITCODE}}
node --import ./backend/test/register.mjs backend/test/datau-completion-probe.mjs
node --import ./backend/test/register.mjs backend/test/e09-economy-probe.mjs
```

## Integration order and exact dependencies

1. **Schema:** keep character ID/version/trigger/unique user-slot and NOT NULL `chan_nt.x`. Declare task/history as below; append nullable CID to legacy shapes and create history-task uniqueness only after preserving/checking duplicates. Runtime helper does not repair/delete conflicting records.
2. **Reader:** raw ID/data/version, E65 request intent; task selected by account/slot/day and captured CID. Both manual and assistant writers must be carried together, not mixed with the old ownerless INSERT.
3. **Resource:** current bag/UID allocator and full output reservation with `nhanMon`. Cache outcome data only. Native task input consumption/progress remains a separate OPEN resource-authority gate.
4. **Authority:** financial CID/version/state guards plus catalog input validation. No claim that the task has actually been completed; do not treat transactional success as native eligibility.
5. **Death:** unchanged; no new PvE kill/death path or E09 closure.
6. **Recipient:** captured CID in task and log, matching current request only. Preserve legacy unknown owners and deleted-CID tasks rather than redirecting them.
7. **Reward:** character money/EXP/activity/items, pending→paid state and unique history commit together. Existing base distribution and counters remain pending native model review.
8. **Outbox:** none; no external send is introduced. HTTP response reconstruction/idempotent UI and deployed edge behavior are not certified.

```sql
CREATE TABLE IF NOT EXISTS da_tau(
 id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER NOT NULL,slot INTEGER NOT NULL,
 character_id INTEGER,id_nv INTEGER NOT NULL,loai INTEGER NOT NULL,ten TEXT,link INTEGER,
 ngay TEXT NOT NULL,trang_thai INTEGER NOT NULL DEFAULT 1,tao_luc TEXT,tra_luc TEXT);
CREATE TABLE IF NOT EXISTS da_tau_thuong(
 id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER NOT NULL,slot INTEGER NOT NULL,
 character_id INTEGER,ngay TEXT NOT NULL,khoa INTEGER NOT NULL,vat INTEGER,gold INTEGER,
 exp INTEGER,moc INTEGER,vong INTEGER,luc TEXT);
-- Only when missing: ALTER TABLE <one of these two literal tables> ADD COLUMN character_id INTEGER;
CREATE UNIQUE INDEX IF NOT EXISTS da_tau_history_task ON da_tau_thuong(khoa);
CREATE INDEX IF NOT EXISTS da_tau_owner ON da_tau(user_id,slot,character_id,ngay,trang_thai);
```

| Tested file | Exact Git blob |
| --- | --- |
| backend/src/datau-schema.js | 1fb899db8305870d16c949b4d64530dc0f1ef608 |
| backend/src/api/datau.js | ba46c242c98032c169b63ac564247b4714ef30f0 |
| backend/src/api/tulam.js | 1042e82b1462d67c4831a9b7843e58c494ab2bba |
| backend/src/nguyentu.js, E65 | 09bc902c3dabc8ed2d9cb70e07ef01e145e13d55 |
| backend/src/activity-schema.js | a17c3274f61161b2c0dc179dd7b92686ee1e12b3 |
| backend/src/tui.js | 0b779b56f669af8cf8bca1c73a5e5756ea26587a |
| backend/schema.sql | 3e4f174c83fc5126bcb985b57708e680af63f9ee |
| backend/src/da-tau.json | 09b1b8b57a5f277125935e5e521568843d203a1c |
| backend/src/da-tau-thuong.json | 75e890049d8af4c76a0348f2cac8d189d8517d1c |

Production diff is the three source files; the GREEN commit also adds the completion diagnostic. Test updates reside in preceding RED checkpoints and must be carried. No enable flag or NPC scenario is added; PvE preview remains default-off. Shared group2/3 versions are unmerged/unverified here; compare exact schema/reader/resource dependencies and rerun the combined candidate. Do not deploy the entire audit branch or this quest subsystem based on a passing financial suite.

Coordinator chat `01a1da56-27f9-7333-877f-d9dd7fc4dbe3` owns combined integration and one shared staging deployment order. Commit, integration, staging deployment and edge verification are distinct; no independent staging/production deploy was attempted.

Rollback requires conflict/data review and moving both manual and assistant writers together. Preserve new CID columns, task state and valid history; never drop/zero or reassign rows to unblock an older build. Blindly reverting GREEN restores ownerless creation, wrong-slot settlement and partial-loss bugs. If any candidate were activated, stop new tasks/returns, inventory committed history/assets and plan compatibility/reconciliation before downgrade. No remote rollback was needed here.

Fresh E09 remains OPEN: zone19/tpl11/hero30, zero actors/no hit evidence →195EXP+118gold; zone319/tpl588/hero200 NOT_REPRODUCED. Full native combat/death/recipient and online-play proof remain unfinished. Continue directly with native Dã Tẩu completion/consumption and legacy reconciliation; the overall goal remains active.
