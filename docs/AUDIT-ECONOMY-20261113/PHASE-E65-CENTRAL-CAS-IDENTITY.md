# E65 — Central legacy CAS character identity

2026-11-14. Group4; worktree `E:\ALL JX\NEWEST\.codex-worktrees\online-economy-replay`, branch `audit/online-economy-replay`. No shared staging/production deployment.

GREEN **b82ff146cdd4d4f503d2a7764857566f8a130fab**. RED `54b157005798fd8e9a8cfe95809135e0c0c3960f`:3PASS/4FAIL. RED is evidence, not a release candidate. Image is local verification of this GREEN code, not edge/staging.

![Local verification report](E65-REPORT.png)

## Defect and covered repair

The common `envNT` wrapper previously remembered version only. A legacy full-JSON writer could overwrite a replacement character with the same version. A different version caused `chayCoThu` to rerun the old request against the new CID. Even rereading inside the same handler attempt could retarget it. Strict and actual D1 fixtures confirm these cases before/after repair.

`backend/src/nguyentu.js` now captures ID separately from numeric version when the recognized legacy `SELECT data FROM characters WHERE user_id = ? AND slot = ?` executes through `bind(...).first()`. The recognized legacy full-JSON UPDATE includes ID plus version. `chayCoThu` shares its `characterIntent` map with `envNT` across attempts. A changed/malformed CID throws a private `XungDot` subclass and stops retrying; the existing API error boundary already maps XungDot to409. Normal same-CID CAS conflicts still retry fresh data.

Existing `_ver` values remain numeric, including refreshed sequential-write versions, for raw batch consumers. Its legacy key encoding remains unchanged. `activityOwner` and this reader use the same request intent map. No point/item/reward/map formula changed.

## Explicit boundaries

Protection is for the recognized bound first-read/full-JSON-write path. **Raw batch helpers (`lenhGhi`/`ghiChan`), unmatched SQL, other read methods, and fallback writes without a captured read remain outside it.** They require individual CID/atomicity audit. Existing raw `_ver` consumers include gift code, check-in and mysterious chest; preserving numeric metadata does not certify their CID protection.

Pinning starts at the first server read, not a durable client intent from an earlier screen. This is not a cross-HTTP replay receipt, historical NPC identity, combat/death authorization or a fix for E09. Database schema/row identity remain trusted inputs. No claim is made that all character writers are now protected.

## Fresh evidence

| Check | Result |
| --- | --- |
| New strict SQLite central CID suite | 7PASS |
| New actual workerd D1 central suite | 5PASS |
| Fifteen affected economy regression suites | 223PASS |
| E63 actual D1 rerun with new helper | 5PASS |
| E64 actual D1 rerun with new helper | 13PASS |
| Total | **253 checks pass**, including23 actual local D1 checks |
| Independent source/security and runtime review | Approved, no findings |

Regression breakdown: NPC shop13, storage17, Phúc Duyên9, limits8, activity16, drink replay12, ground transactions9, inventory26, market contract15, refinement22, login/online14, reset14, Fuyuan identity6, NPC operation7, NPC assets35. Raw output: `current-e65-regression.log`.

The D1 fixtures run host handlers against real local workerd D1; runtime is disposed in finally. They are not authenticated Worker HTTP, browser, staging or edge verification. Existing endpoint suites use their declared adapters. No typecheck/lint claim.

```powershell
node --import ./backend/test/register.mjs backend/test/legacy-cas-identity.mjs
node --import ./backend/test/register.mjs backend/test/legacy-cas-identity-runtime.mjs
$tests=@('npchang','kho','phucduyen','gioihan','activity-atomic','drink-replay','durable-ground','inventory-conservation','market-contract','refine-conservation','login-online-owner','taytuy-atomic','phucduyen-identity','npc-operation','npc-asset-conservation')
foreach($test in $tests){node --import ./backend/test/register.mjs "backend/test/$test.mjs";if($LASTEXITCODE -ne 0){exit $LASTEXITCODE}}
node --import ./backend/test/register.mjs backend/test/phucduyen-identity-runtime.mjs
node --import ./backend/test/register.mjs backend/test/taytuy-atomic-runtime.mjs
```

## Final integration dependency order

1. **Schema:** existing characters ID/version/unique user-slot and version trigger. No E65 migration; retain E64's reset-history contract and `chan_nt` for batch callers.
2. **Reader:** apply E65's SELECT ID capture, private CID cache and shared request intent map together. Do not combine the new UPDATE with the old reader.
3. **Resource:** retain E63/E64 resource/batch guards. Both strict and actual D1 regressions passed locally with this helper version.
4. **Authority:** changed-CID errors remain subclasses of XungDot; preserve the API's409 handling and the permanent-change retry stop. This is character-write ownership only.
5. **Death:** unchanged; do not introduce a second HP/death authority path.
6. **Recipient:** the pinned CID for recognized legacy writes; raw recipients still need audit.
7. **Reward:** existing mutations unchanged; sequential writes refresh version after commit.
8. **Outbox:** none introduced; this does not make arbitrary side effects before a conflict atomic.

Exact tested Git object hashes:

| File | Hash |
| --- | --- |
| backend/src/nguyentu.js, E65 | 09bc902c3dabc8ed2d9cb70e07ef01e145e13d55 |
| backend/src/activity-schema.js, unchanged | a17c3274f61161b2c0dc179dd7b92686ee1e12b3 |
| backend/schema.sql, unchanged | 3e4f174c83fc5126bcb985b57708e680af63f9ee |

Earlier E63/E64 handoffs record old nguyentu object `c068fac6008c156160f5dfab781d819df8300e28`; E65 intentionally supersedes it in this tested local combination. Final group2/3 versions have not been merged or inspected here. The coordinator must compare this shared reader/retry helper with their versions and rerun tests on the combined candidate, rather than overwrite their work.

Production diff is only nguyentu.js; GREEN commit also adds the new D1 fixture. Carry strict test `legacy-cas-identity.mjs` from the final tree (introduced in RED) as regression coverage. No flag change. Full audit branch contains unfinished combat modules and RED history and is not certified for wholesale deployment.

Final session `01a1da56-27f9-7333-877f-d9dd7fc4dbe3` owns combined candidate and single shared staging order. Commit, integration, deployment and edge verification are distinct. Do not deploy this branch over shared staging. Roll back by reverting GREEN `b82ff146cdd4d4f503d2a7764857566f8a130fab` after checking shared-helper conflicts, with no schema/data rollback; that restores the known legacy identity race. Keep tests and release evidence.

Fresh E09 probe remains OPEN195EXP+118gold at zone19/tpl11/hero30 without actors/hit; zone319/tpl588/hero200 NOT_REPRODUCED. Next prioritize raw batch CID gaps alongside the native combat/death/PK/resource/recipient/receipt chain and full positive gameplay. The full goal remains active.
