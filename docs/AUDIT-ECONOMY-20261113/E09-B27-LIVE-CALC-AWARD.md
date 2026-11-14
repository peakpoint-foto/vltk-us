# E09 / B27 — Live CalcExp and full award composition

Date: 2026-11-14. Branch `audit/online-economy-replay`.

This phase composes native CalcExp's three contribution slots with the full B24 team/self/skill/partner/lead award flow on one canonical draft. It fixes two identity guard mistakes found during implementation/review. It does **not** close E09 or activate combat/rewards. No production deployment.

![Verification report, not gameplay](B27-REPORT.png)

## Source and actual behavior

Use B26 `native-distance-evidence.json` for source `KNpcDeathCalcExp::CalcExp` at `0x80b28c0`,693bytes and GetDistanceSquare at `0x80b5110`,402bytes. Same server1 ELF SHA256 `0d819ed0b8f96a7e471ce1ef6d05a4513d7b2a31145abced76443105d230d900`. Native engine never executed. Existing native EXP source tests freshly verify the instruction/field evidence again.

The new `backend/src/pve-native-calc-award.js` implements:

- Initial positive NPC maxHP gate **once**. For each live contribution slot, read current source/team, calculate source-exact NPC distances, keep captain/earlier member on equal distance, and reject outer range outside0..1048575.
- Preserve the strict positive-damage owner comparison before the child AddExp call. Equal contributions keep the earlier eligible owner; an accepted call can have zero/negative share without winning ownership. This owner is native CalcExp's return value, not a permission to consume a death or pay money.
- Read current NPC EXP/level/maxHP and current slot damage immediately before each call. Complete every child AddExp/lead/self/skill/partner tree before reading the next slot. Repeated recipient calls remain separate; global RNG, actors and team roles share the scene.
- Explicit owned inactive lookup rows model npcIndex0. A solo inactive contributor is out of range, while a still-owned team association can select an active teammate as the native code does. Missing IDs are errors rather than assumed inactive.
- Clone-based evaluation, one total operation budget, immutable operation headers, scoped explicit ACKs, fixed own-handler registry and detached final results. Mutable Steps are exclusively for an uncommitted owned draft.

`nativeExpShareWord` extends the existing x87 arithmetic to signed maxHP. Under an explicit fully masked profile, maxHP0 produces infinity/NaN and final FISTP's indefinite signed word `-2147483648`; negative maxHP uses normal signed rounding. These states are reachable in source evaluation after an earlier callback even though the initial maxHP gate was positive. The old positive-only `nativeExpShare` API retains its rejection behavior.

B24 exports its internal scene validator/binder and a frozen copy of allowed operation names. The new validator reuses ownership claims for all existing actor fields and adds victim/ledger/slot/inactive/world-region claims. It rejects duplicate victim/player/partner NPC identity, unknown owned lookup, mixed runtime MAX_NPC, malformed words/packed regions, callback lifetime retargeting, replaced collections and actor-local storage aliases. Victim `generation` is an explicit web lifetime token; this phase does not claim it is already hydrated from actual native runtime or B25 actor life.

## Identity fixes and checkpoints

1. Local regression found that comparing mutable generation to the same victim object fails to detect changes. Index and generation are now captured as primitive values before execution.
2. Independent review found that comparing `v.contribution.entries` to `ledger.entries` reads the same replaced array twice. The original entries array is now captured independently and compared by reference after each callback. Regression also rejects coordinated victim+ledger index changes.

RED `f7b4df0`:0PASS/12FAIL missing composer. Additional review RED `8a0542a`:12PASS/1FAIL for array replacement before the fix. Both remain reachable checkpoint commits.

## Fresh verification

| Check | Result |
| --- | --- |
| New CalcExp award suite | 13 groups pass |
| Failure injection in that suite | All74 callback boundaries preserve original caller scene/assets/RNG |
| Existing distance/contribution/distribution/EXP/team EXP/team award | 8+8+8+8+12+12 =56 groups pass |
| Total JS | **69 groups**, zero failures |
| New Python | 2 tests:12,096 independent Fraction signed-x87 cases +240 complete scene comparisons |
| Existing EXP Python | 4 tests:12,060 positive x87 cases +3,000 static planner cases, source/output checks |
| Existing team composition Python | 1 test,450 complete scene comparisons |
| Total Python | **7 tests**,27,846 numerical/planner/scene cases, zero failures |
| New composer coverage | 100% lines,100% functions,85.71% branches |
| Independent review | JS approved after array fix; Python/oracle approved |

The scene oracle independently expresses geometry in BigInt and nearest-recipient ordering via distance/order sorting; it invokes the separately reviewed cloned B24 team evaluator for inner award trees. It compares whole scene, owner, ordered calls and callback event sequence with live context mutations. Thus it proves composition relative to the existing inner APIs; it does not independently reimplement every native callback body or prove actual online combat. Numerical amounts have a separate Fraction oracle for all12 precision/rounding profiles. Zero/negative live maxHP is covered by the named JS integration case; random full-scene cases intentionally keep mutation maxHP positive.

`current-b27-regression.log` holds the56 existing JS group outputs. Reproduce:

```powershell
node --import ./backend/test/register.mjs --test --experimental-test-coverage --test-coverage-include=backend/src/pve-native-calc-award.js backend/test/pve-native-calc-award.mjs
$tests=@('pve-native-distance','pve-native-contribution','pve-native-distribution','pve-native-exp','pve-native-team-exp','pve-native-team-award')
foreach($test in $tests){ node --import ./backend/test/register.mjs "backend/test/$test.mjs"; if($LASTEXITCODE -ne 0){exit $LASTEXITCODE} }
python backend/test/native-pve-calc-award.py
python backend/test/native-pve-exp.py
python backend/test/native-pve-team-award.py
node --import ./backend/test/register.mjs backend/test/e09-economy-probe.mjs
git -c core.whitespace=cr-at-eol diff --check
```

## Limits and required next work

Fresh E09 probe remains **OPEN**: zone19/tpl11/hero30, zero spawned actors/no hit evidence still grants195EXP+118gold. Zone319/tpl588/hero200 is NOT_REPRODUCED. Exit0 means the probe executed, not that E09 is fixed.

This phase only rolls back a private in-memory draft. Handler contracts require staging effects; externally delivered packets or database writes would not be undone by throwing. No durable all-recipient reward receipt, money/drop writer, death consumer, route or browser gameplay change was added. The full authority plan stays open.

Next bind actual authoritative hit/resource/skill/callback execution and source contribution aging to B25 actor life/death context. Hydrate active/inactive player/NPC/world/team state and actual runtime control word/MAX_NPC from owned sources. Preserve lifetime/CID/CAS across every recipient; stage economic effects and commit death consumption, all recipient assets, global RNG and receipt atomically with restart/lost-ACK/replay/failure tests. Project the cyclic draft/BigInt representation deliberately to storage instead of blindly JSON-stringifying it. Source-exact wrapped distance remains a reference and needs an explicit reachable-geometry safety assessment at authority integration. Full positive client combat/loot and remaining balance/economic audits are still required before disabling legacy rewards or closing the goal.
