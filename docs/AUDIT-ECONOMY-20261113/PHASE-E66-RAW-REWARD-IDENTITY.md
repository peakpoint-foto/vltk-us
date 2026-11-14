# E66 — Gift/check-in/chest raw reward batches

2026-11-14; Group4. Worktree `E:\ALL JX\NEWEST\.codex-worktrees\online-economy-replay`; branch `audit/online-economy-replay`. No staging/production deployment.

GREEN **7cf2b763aaf823b6744c162978cfaed720b3c8e9**. RED `ce596db25ca64b50c513d1ca50f169e42a529d99`:15PASS/4FAIL on strict SQLite and independently the same15PASS/4FAIL on actual local D1. RED is evidence, not a deployment candidate. Image corresponds to tested GREEN code locally, not staging/edge.

![Local verification](E66-REPORT.png)

## Confirmed defects and fixes

Three raw batch writers bypassed E65's recognized UPDATE guard: gift redemption, daily check-in and mysterious chest. A replacement character with the same version received the old character JSON/rewards and could lose its existing assets. E65 already stopped different-version replacement on retry, but could not protect these raw same-version writes. All three same-version tests returned200 before this fix.

`api/maqua.js`, `api/diemdanh.js` and `api/ruongtb.js` now read raw `{id,data,ver}`, pin request CID through `activityOwner`, and use `activityWrite` inside the existing marker/quota batch. Character assets, redemption marker, gift quota and chest/check-in history still commit or roll back together. A replacement returns409 with assets, marker and quota untouched. Same-CID retries preserve concurrent assets.

Chest money/item draws also changed during internal CAS retry: the controlled test observed14900gold instead of the accepted first5000. `ruongtb.js` now caches only `{gold,khoa}` in requestMemo under UID/slot/CID/chest/day. It applies the cached item kind through `nhanMon` on the fresh inventory, never caching a whole hero, bag, item UID or placement. A concurrent UID1000000 collision forces a new UID and is tested on both backends. Chest EXP and eligibility still use refreshed character state under existing policy; random distribution, reward tables, source amount bounds and claim rules are unchanged.

The memo lasts one server request/internal retry sequence; it is not a new durable cross-HTTP receipt. Existing daily/account redemption markers retain their current scope. Other raw batch writers/helpers are not certified by these three fixes.

## Evidence

| Suite | Result |
| --- | --- |
| New strict SQLite suite | 19PASS |
| Identical assertions on actual local workerd D1 | 19PASS |
| Nine economy/shared-helper regression suites | 147PASS |
| Total | **185 checks pass**, including19 actual local D1 checks |
| Independent source/security and fixture review | Approved, no findings |

New assertions cover each writer's replacement versions0/7, competing claims, character failure, marker failure and same-CID conflict. The extra chest case proves stable money/item draw, actual UID collision reallocation and concurrent-item preservation. No test is silently skipped in D1 mode. Both backends capture the real character draft via prepared-statement metadata before the batch, mutate the current row, then let the actual CAS fail/retry. A preliminary UID test using99 did not force a change because the allocator starts at1000000; the final fixture uses an actual collision at1000000.

Regression breakdown: central CAS7, Fuyuan identity6, reset14, login/online14, shop13, storage17, inventory26, market contract15, NPC assets35 =147. Raw regression output: `current-e66-regression.log`.

The same test file supports both declared-schema SQLite and real local workerd D1. D1 mode runs host handlers, not authenticated Worker HTTP or browser gameplay. Runtime cleanup occurs in finally. No staging/edge, typecheck/lint or native full-balance proof is claimed.

```powershell
node --import ./backend/test/register.mjs backend/test/raw-reward-identity.mjs
$env:AUDIT_REAL_D1='1'
node --import ./backend/test/register.mjs backend/test/raw-reward-identity.mjs
Remove-Item Env:AUDIT_REAL_D1
$tests=@('legacy-cas-identity','phucduyen-identity','taytuy-atomic','login-online-owner','npchang','kho','inventory-conservation','market-contract','npc-asset-conservation')
foreach($test in $tests){node --import ./backend/test/register.mjs "backend/test/$test.mjs";if($LASTEXITCODE -ne 0){exit $LASTEXITCODE}}
```

## Exact dependencies and integration order

1. **Schema:** existing characters ID/version/unique user-slot, version trigger, `chan_nt`; gift quota/marker, diem_danh and ruong_tb/chest_once schemas remain unchanged. Existing schema bootstraps are retained. No migration.
2. **Reader:** raw ID/data/version and request-scoped `characterIntent` for all three endpoints. Do not reintroduce `_ver`-only batch writes in these paths.
3. **Resource:** fresh hero/inventory and UID allocation (`nhanMon`/`uMoi`); memo holds outcome data only.
4. **Authority:** CID+version CAS with `activityOwner`/`activityWrite`/`chayNT`; this is recipient-write ownership, not combat authority.
5. **Death:** no change; do not create another HP/death authority path.
6. **Recipient:** same pinned CID only; keep marker/quota untouched on replacement failure.
7. **Reward:** existing marker/quota guards remain in the same batch; stable chest draw within internal retries; fresh level-based EXP policy preserved.
8. **Outbox:** none introduced; no new external side effects.

Tested Git object hashes:

| File | Hash |
| --- | --- |
| backend/src/nguyentu.js, E65 | 09bc902c3dabc8ed2d9cb70e07ef01e145e13d55 |
| backend/src/activity-schema.js | a17c3274f61161b2c0dc179dd7b92686ee1e12b3 |
| backend/schema.sql | 3e4f174c83fc5126bcb985b57708e680af63f9ee |
| backend/src/tui.js | 0b779b56f669af8cf8bca1c73a5e5756ea26587a |

GREEN production diff is only the three API files; its test update strengthens UID assertions. Carry the full `raw-reward-identity.mjs` from final tree as regression coverage; it originated in RED. New endpoints depend on the existing request maps/activity writer; the tested combined reader is E65. Final group2/3 versions are unmerged/uninspected here. Compare shared helper/schema/item allocator versions and rerun on the combined candidate. No new flag; PvE preview remains default-off. Do not deploy the whole audit branch with RED history/unfinished combat on the basis of this checkpoint.

Final session `01a1da56-27f9-7333-877f-d9dd7fc4dbe3` owns candidate integration and a single shared staging order. Local commit, combined candidate, staging deploy and edge verification remain distinct; this branch did not deploy staging or production. Rollback by reverting GREEN `7cf2b763aaf823b6744c162978cfaed720b3c8e9` after conflict review. No schema/data rollback or deletion of valid claim history is needed; reverting restores known CID/reroll defects.

Fresh E09 remains OPEN: zone19/tpl11/hero30 receives195EXP+118gold with zero actors/no hit evidence; zone319/tpl588/hero200 NOT_REPRODUCED. Continue remaining raw writers plus native combat/death/PK/resource/recipient/receipt integration and positive full gameplay. The overall goal remains active.
