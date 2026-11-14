# E63 — Phúc Duyên exchange character identity

2026-11-14. Repo/worktree: `E:\ALL JX\NEWEST\.codex-worktrees\online-economy-replay`; branch `audit/online-economy-replay`. Group4 handoff for final integration. No staging/production deployment performed.

GREEN code checkpoint: **44d4fb799ad3dbca816650cb43d9a4666150361a**. RED checkpoint: `98ec0a3f7a23d64bdd7757dd3e634baf1cecf64d` (4PASS/2FAIL). RED is evidence, not a deployable candidate. The image represents this GREEN code tested locally, not staging/edge.

![E63 local verification](E63-REPORT.png)

## Confirmed defect and fix

`/api/phuc-duyen` previously read character JSON through the slot/version wrapper and wrote the whole JSON by slot/version alone. Deleting/recreating the character between read and write with the same version allowed the old JSON to overwrite the new character's money/items. A different version caused retry against the replacement character, applying the old request to the new ID. Both strict SQLite reproductions returned200 where409 and unchanged replacement assets were required.

`backend/src/api/phucduyen.js` now reads raw `{id,data,ver}`, pins ID using request-scoped `activityOwner`, and commits the time balance/points/full JSON through `chayNT(activityWrite(...))`: user+slot+CID+version CAS and immediate `chan_nt` guard in one D1 batch. Same-ID conflicts still retry on fresh data, preserving concurrent assets. The existing hour conversion, point caps and bonuses were not changed; this phase does not certify full native balance parity.

## Evidence and scope

| Check | Result |
| --- | --- |
| New strict SQLite owner/concurrency/failure/menu suite | 6PASS |
| Existing endpoint/formula/shop compatibility suite | 9PASS |
| New real local workerd D1 fixture | 5PASS |
| Existing online/login owner regression | 14PASS |
| Total | **34 checks pass** |
| Independent JS and runtime fixture review | Approved, no findings |

The D1 fixture runs the real handler in the host with actual local workerd D1 queries/batches. It tests replacement version0/7, same-ID conflict, competing claims and trigger-induced batch failure; runtime is disposed in finally. It is **not** an authenticated HTTP/Worker-rendering test or staging/edge verification. The existing endpoint suite uses its own D1 shim. No UI changed, no browser screenshot claimed.

```powershell
node --import ./backend/test/register.mjs backend/test/phucduyen-identity.mjs
node --import ./backend/test/register.mjs backend/test/phucduyen.mjs
node --import ./backend/test/register.mjs backend/test/phucduyen-identity-runtime.mjs
node --import ./backend/test/register.mjs backend/test/login-online-owner.mjs
git -c core.whitespace=cr-at-eol diff --check
```

## Integration dependency order

1. **Schema:** existing `characters.id`, `characters.ver`, unique user/slot, version behavior and existing `chan_nt(x NOT NULL)`. No new table/index/migration.
2. **Reader:** final build must retain raw `SELECT id,data,ver` and the existing per-request retry wrapper (`chayCoThu` supplies `characterIntent`).
3. **Resource:** time consumed and Phúc Duyên credited stay in the same character JSON update. No new resource adapter.
4. **Authority:** `activityOwner` pins CID across retries; `activityWrite` includes CID+version and atomic guard. This is character-write ownership, not combat/HP authority.
5. **Death:** no change; do not create a second HP/death authority path from this fix.
6. **Recipient:** only the pinned character receives the exchange; a replacement fails409.
7. **Reward:** existing point policy; all JSON state commits together.
8. **Outbox:** none introduced or required by this single-character write.

Changed production file is only `backend/src/api/phucduyen.js`. GREEN code commit also contains the local D1 fixture. Carry `backend/test/phucduyen-identity.mjs` from the final tree as regression coverage; it was introduced in the RED checkpoint, so do not label the RED checkpoint itself a release candidate.

No new feature flag. Preserve existing PvE preview/default-off flags and E09 authority gates. This checkpoint has not been integrated with final versions from groups2/3: final coordinator must compare the shared schema/reader/CAS helpers and rerun the above tests on the combined candidate. The whole audit branch contains RED history and unfinished internal combat components; it is not certified as a deployable whole.

## Release, rollback and open work

Final session `01a1da56-27f9-7333-877f-d9dd7fc4dbe3` owns combined candidate integration and the single staging deployment order. Local commit, candidate integration, staging deployment and edge verification are distinct states. Do not overwrite shared staging from this branch. Production remains unauthorized by the active goal.

Rollback this fix by reverting code checkpoint `44d4fb799ad3dbca816650cb43d9a4666150361a` on the combined branch after checking conflicts. No schema/data rollback is needed. Reverting restores the known identity race; preserve the regression tests and release decision record.

E09 remains OPEN: fresh zone19/tpl11/hero30 probe grants195EXP+118gold without actors/hit; zone319/tpl588/hero200 is NOT_REPRODUCED. Combat source work B28–B30 is still internal and incomplete. Initial read-only inspection of DeathCalcPKValue identified its891-byte source at0x80948c0 (SHA256a460dad79e9a6f9a8797c19f7cc35b2136388125604e62b9e0c1673ea413705b); it has not been ported or independently audited in this phase. Continue actual death/PK/resource/authority/recipient/receipt integration and full positive client gameplay before E09 or the overall goal can close.


## Exact local dependency snapshot

Baseline before E63 RED: a40dfc72b9c7904e88ae3f8de2952c98a5bfb6da. Git file-object hashes at tested GREEN:

| File | Git object hash |
| --- | --- |
| backend/src/activity-schema.js | a17c3274f61161b2c0dc179dd7b92686ee1e12b3 |
| backend/src/nguyentu.js | c068fac6008c156160f5dfab781d819df8300e28 |
| backend/schema.sql | 3e4f174c83fc5126bcb985b57708e680af63f9ee |

These pin the tested local dependencies; they do not assert compatibility with uninspected final group2/3 versions.


Replay scope: this fix pins one server request across internal CAS retries. It does not introduce a durable client-intent receipt across separate HTTP requests. The competing-claim test uses one7200second balance; do not extrapolate it to identical HTTP submissions when a separate legitimate exchange remains available.
