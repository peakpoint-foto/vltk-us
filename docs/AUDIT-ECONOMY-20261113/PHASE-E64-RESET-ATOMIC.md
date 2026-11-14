# E64 — Tẩy Tủy ownership and atomic history

2026-11-14. Worktree `E:\ALL JX\NEWEST\.codex-worktrees\online-economy-replay`, branch `audit/online-economy-replay`. Group4 checkpoint for final coordinator; no staging/production deployment.

GREEN code: **b94b329bc5a8b717f59d430bc502933134afe719**. RED evidence: `a2853fc273361c51451bbfc4df6c92bb1423fb1d`,3PASS/11FAIL. RED is not a deployment candidate. The report image describes the tested GREEN code locally, not a staged or edge build.

![Local verification report](E64-REPORT.png)

## Confirmed defects and repair

The reset handler increased `tay_tuy.so_lan` before saving character points. A character write failure left a false reset count; a CAS conflict replayed the increment, making one committed reset count twice. Concurrent reset requests counted3 despite only2 committed operations. A trigger that ignored the counter insert still allowed character changes to publish. Fresh schema had no declared `tay_tuy` table, so first reset failed.

Reset, enter-island and leave-island writers also used slot/version without character ID. Six strict race tests (three operations×replacement versions0/7) returned200 instead of409 and either overwrote replacement state or applied the old request to a replacement character.

`backend/src/api/taytuy.js` now reads raw `{id,data,ver}` and pins ID through `activityOwner`. Travel writes use the existing atomic CID/version guarded character update. Reset commits the character CAS+guard, counter upsert and counter guard in **one D1 batch**. Both directions of failure roll back. The history table is declared idempotently only on reset, before the economic batch; creating an empty table can succeed even if a later reset fails, but no points/count commit separately. Read-only menus and travel do not bootstrap reset history.

Point refund formulas, skill/attribute policy, level requirement, map destinations and existing per-user/slot cumulative history semantics are unchanged. This phase is not a full server1 reset-balance audit. It does not add a durable cross-HTTP intent receipt: two valid reset requests may both succeed and count twice, while allocated points return only once. Internal CAS retries count only their actual commit.

## Verification

| Suite | Fresh result |
| --- | --- |
| New strict SQLite reset/ownership/schema/failure cases | 14PASS |
| New actual local workerd D1 fixture | 13PASS |
| Phúc Duyên identity regression | 6PASS |
| Online/login owner regression | 14PASS |
| Total | **47 checks pass** |
| Independent source/security/runtime review | Approved, no findings |

The D1 fixture uses the host handler with real local workerd D1 queries, DDL and transactions. It covers first reset on fresh schema, six replacement races, same-ID retry, hero failure, counter failure, ignored counter, concurrent resets and travel destinations. Runtime cleanup runs in finally. It is not authenticated HTTP, full browser gameplay, staging or edge proof. No UI was changed.

```powershell
node --import ./backend/test/register.mjs backend/test/taytuy-atomic.mjs
node --import ./backend/test/register.mjs backend/test/taytuy-atomic-runtime.mjs
node --import ./backend/test/register.mjs backend/test/phucduyen-identity.mjs
node --import ./backend/test/register.mjs backend/test/login-online-owner.mjs
git -c core.whitespace=cr-at-eol diff --check
```

## Integration order and exact dependencies

1. **Schema:** retain characters ID/version/unique user-slot contract, existing version behavior and `chan_nt(x NOT NULL)`. Reset history requires:

```sql
CREATE TABLE IF NOT EXISTS tay_tuy(
 user_id INTEGER NOT NULL,
 slot INTEGER NOT NULL,
 so_lan INTEGER NOT NULL DEFAULT 0,
 luc TEXT,
 PRIMARY KEY(user_id,slot)
);
```

The handler includes this declaration, so fresh installs need no manual migration. If the table already exists, CREATE IF NOT EXISTS preserves it and does not reconcile a different legacy layout. Final schema integration must retain the required unique key; do not delete or rebuild legacy history to silence errors.

2. **Reader:** raw ID/data/version and `chayCoThu` request-scoped `characterIntent` must be retained.
3. **Resource:** restored points, attributes/skills and all character assets stay in one character JSON CAS.
4. **Authority:** `activityOwner` pins current request CID; `activityWrite` plus `chan_nt` guards commits. This does not establish combat authority.
5. **Death:** no change. Do not introduce another HP/death authority path.
6. **Recipient:** the same pinned CID only; replacement returns409 for reset/travel.
7. **Reward/history:** character write and counter upsert/guard share a batch; no separate increment before CAS.
8. **Outbox:** none introduced.

Tested dependency Git object hashes:

| File | Object hash |
| --- | --- |
| backend/src/activity-schema.js | a17c3274f61161b2c0dc179dd7b92686ee1e12b3 |
| backend/src/nguyentu.js | c068fac6008c156160f5dfab781d819df8300e28 |
| backend/schema.sql | 3e4f174c83fc5126bcb985b57708e680af63f9ee |

Only production change is `backend/src/api/taytuy.js`; GREEN commit also adds the D1 fixture. Carry `backend/test/taytuy-atomic.mjs` from the final tree as regression coverage; it originates in the RED checkpoint. E63 changes a different endpoint and is not a functional prerequisite beyond the shared existing helpers. Final group2/3 versions have not been integrated or inspected here; compare shared schema/read/CAS versions and rerun all checks on the combined candidate. No new flag. Existing PvE preview remains default-off.

## Release and rollback

Final coordinator `01a1da56-27f9-7333-877f-d9dd7fc4dbe3` owns candidate integration and one shared staging deployment order. Commit, combined candidate, staging deploy and edge verification remain separate states. This branch did not deploy or overwrite staging. The full audit branch includes unfinished combat modules and RED history and is not certified for deployment as a whole.

Rollback by reverting `b94b329bc5a8b717f59d430bc502933134afe719` after checking integration conflicts. Preserve any `tay_tuy` table/history created during use; do not drop it as rollback. Reverting restores known identity/count/atomicity defects. No repair of pre-existing incorrect counters is attempted without evidence identifying them.

Fresh E09 probe remains OPEN: zone19/tpl11/hero30 still receives195EXP+118gold with zero actor/hit evidence; zone319/tpl588/hero200 NOT_REPRODUCED. Actual combat/death/PK, trusted resource/recipient adapters, atomic reward receipts and positive client gameplay remain full-goal requirements. The overall goal is not complete.
