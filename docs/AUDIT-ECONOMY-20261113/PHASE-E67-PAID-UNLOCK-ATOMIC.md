# E67 — Atomic paid assistant unlock

2026-11-14; Group4. Repository/worktree: `E:\ALL JX\NEWEST\.codex-worktrees\online-economy-replay`; branch `audit/online-economy-replay`. No staging or production deployment.

Reviewed GREEN code **fedc11fc37ab3b1790773a0219b3c486931220ce**. RED evidence: `4038c4254b76208f9325846ceba55da046f1f2f8`, 9PASS/3FAIL on each backend. RED is not a deployment candidate. Carry the test from RED and the source fix from GREEN when selecting commits. This document and image are a subsequent reporting commit.

![Local verification, not gameplay or staging](E67-REPORT.png)

## Confirmed defect and resulting behavior

`backend/src/api/tulam.js`, `viec:"mo"`, previously persisted the Xu debit and daily unlock flag before writing `tu_lam` history in a separate operation. A history failure returned an error after charging; an ignored history write reported success without a matching history record. The first paid operation on a fresh schema also charged before failing because `tu_lam` was not declared in the base schema. All three cases were reproduced on strict SQLite and actual local workerd D1.

The handler now reads raw character ID/data/version and pins the request to that CID with `activityOwner`. After eligibility/funds checks, it declares the intended history table with `CREATE TABLE IF NOT EXISTS`, then uses a single `chayNT` batch for CID/version-guarded character debit/flag, its guard, history upsert and history guard. Failure, ignored insert or stale character write rolls back the financial operation. A replacement character returns409 with its assets and history untouched. Same-CID retries preserve concurrent assets; competing requests charge one daily fee.

The table declaration is outside the financial batch. An empty declared table may remain after a later failure; Xu, flag and history records remain atomic. Existing tables/rows are not replaced, dropped or repaired. An incompatible existing schema fails before publishing a debit. Historical loss is not automatically reimbursed or inferred from missing rows.

Existing fees remain10Xu for `dt` and5Xu for `st`; repeated unlocks on the same UTC day do not charge again. No balance formula or native server1 rate has been inferred or changed. This phase repairs web persistence, not native gameplay parity. The `dt` task-generation branch remains separate audit work. The `st` execution branch still reports its existing unavailable-boss behavior; this phase does not implement that feature or certify the value of its paid entitlement.

## Verification

| Suite | Result |
| --- | --- |
| New strict SQLite paid unlock suite | 12PASS,0FAIL |
| Same assertions on actual local workerd D1 | 12PASS,0FAIL |
| Central CAS7 + Fuyuan6 + reset14 + login/online14 + raw rewards19 | 60PASS,0FAIL |
| Total assertions | **84PASS** |
| Independent JS/security and fixture review | Approved; no material findings |
| Whitespace diff check | Passed |

The12 cases per backend cover both fee types with replacement CID at versions0/7, failed history insert, ignored history insert, failed character update, same-CID conflict/retry, competing requests, both fees/repeated unlock, insufficient funds and first unlock without a preexisting history table. Real D1 executes host handlers with the actual database runtime, not authenticated Worker HTTP, browser gameplay or deployed edge traffic. No cases are skipped in D1 mode. Runtime disposal is in `finally`.

The initial strict fixture setup missed required users salt/hash columns; that harness issue was corrected before the recorded RED checkpoint. Business RED remained9PASS/3FAIL on both backends. Review independently reran both GREEN suites. Regression log: `current-e67-regression.log`.

```powershell
node --import ./backend/test/register.mjs backend/test/tulam-unlock-atomic.mjs
$env:AUDIT_REAL_D1='1'
node --import ./backend/test/register.mjs backend/test/tulam-unlock-atomic.mjs
Remove-Item Env:AUDIT_REAL_D1
$tests=@('legacy-cas-identity','phucduyen-identity','taytuy-atomic','login-online-owner','raw-reward-identity')
foreach($test in $tests){node --import ./backend/test/register.mjs "backend/test/$test.mjs";if($LASTEXITCODE -ne 0){exit $LASTEXITCODE}}
node --import ./backend/test/register.mjs backend/test/e09-economy-probe.mjs
```

## Exact dependencies and integration order

1. **Schema:** retain character ID, unique user/slot, version trigger and NOT NULL `chan_nt.x`. New lazy history declaration is `tu_lam(user_id INTEGER NOT NULL,slot INTEGER NOT NULL,ngay TEXT NOT NULL,loai TEXT NOT NULL,gia INTEGER NOT NULL,luc TEXT,PRIMARY KEY(user_id,slot,loai,ngay))`. No destructive migration; no new flag.
2. **Reader:** raw ID/data/version plus E65 request-wide `characterIntent`; retain it across CAS retries.
3. **Resource:** fresh hero Xu and UTC-day `tl` flags; unchanged10/5 fees. No inventory or external resource side effect.
4. **Authority:** `activityOwner` + `activityWrite` + `chayNT` enforce recipient CID/version and rollback; this does not establish combat authority.
5. **Death:** unchanged; no HP/death authority is added.
6. **Recipient:** only the request-pinned character can receive the unlock/debit. The history retains its existing account/slot/type/day scope.
7. **Reward:** no reward granted here; fee, entitlement flag and history commit together. Keep both changes guards in the same batch.
8. **Outbox:** none; no new external dispatch.

| Tested file | Git blob |
| --- | --- |
| backend/src/nguyentu.js (E65) | 09bc902c3dabc8ed2d9cb70e07ef01e145e13d55 |
| backend/src/activity-schema.js | a17c3274f61161b2c0dc179dd7b92686ee1e12b3 |
| backend/schema.sql | 3e4f174c83fc5126bcb985b57708e680af63f9ee |
| backend/src/api/tulam.js (E67) | 7e7224c0a52bbb189ba5b9794d9f1ca7799be137 |

Only `tulam.js` changed in GREEN. Final group2/3 shared helper/schema versions are not integrated or certified here: compare these blobs, merge in the stated order and rerun on the combined candidate. Do not deploy the entire audit branch based on this checkpoint; unfinished combat and RED evidence are not release approval. PvE preview remains default-off.

Final coordinator chat `01a1da56-27f9-7333-877f-d9dd7fc4dbe3` owns combined integration and the single shared staging deployment order. Local commit, candidate integration, staging deployment and edge verification are distinct gates. This phase reaches only reviewed local checkpoint. Rollback: revert GREEN `fedc11fc37ab3b1790773a0219b3c486931220ce` after conflict review. Preserve valid history and paid entitlements; do not drop the new table or refund blindly. Reverting restores the known debit/history defect.

## Open gates and continuation

Fresh E09 diagnostic: zone19/tpl11/hero30 with zero spawned actors/no hit evidence still yields195EXP+118gold: **OPEN**. Zone319/tpl588/hero200: NOT_REPRODUCED. Probe exit0 reports observations, not a fix. Native authority/death/PK/resource/recipient/receipt integration and full positive gameplay remain unfinished. No browser, staging/edge, full balance, CCU/soak or production claim.

Read-only inspection also found separate writes in Dã Tẩu settlement, Phong Hỏa fee/reward and Minh Chủ reward markers. They need dedicated reproduction, capacity/UID/retry/authority work before fixes or closure claims. Continue prioritizing duplicate/lost money/items; the overall goal stays active.
