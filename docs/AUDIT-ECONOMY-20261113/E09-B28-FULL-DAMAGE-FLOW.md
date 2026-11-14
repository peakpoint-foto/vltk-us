# E09 / B28 — Full CalcDamage draft orchestration

Date: 2026-11-14. Branch `audit/online-economy-replay`.

The new internal evaluator composes the B8–B11 arithmetic into the full CalcDamage caller sequence, including recursive reflected damage, canonical contribution attribution and explicit native callback requests. Two ownership/index mistakes found during implementation/review are fixed. This phase does **not** close E09 or persist HP/contributions/rewards to the game world. No production deployment.

![Verification report, not gameplay](B28-REPORT.png)

## Source evidence

Server1 ELF SHA256 `0d819ed0b8f96a7e471ce1ef6d05a4513d7b2a31145abced76443105d230d900`, read only and never executed.

`tools/audit/native_pve_damage_flow.py` independently pins complete decoded function bytes:

| Function | Address / bytes | SHA256 |
| --- | --- | --- |
| KNpc::CalcDamage | 0x809e790 /2693 | 42aa32f6e00d4efe09ffc696abdc46f750c06ba7152b1f7e9b61fb4447f06caa |
| KNpcDeathCalcExp::AddDamage | 0x80b2770 /243 | 41cd3788b86cdb0dd3df204fabc932f736cb9e33f6b317236401162a0e6b6c15 |
| g_Random | 0x8220470 /44 | 2ca23b104a6a32ba89a2c184d4f3ab2772c211375876626580b16a902151e50f |

New DWARF proof identifies NPC m_Index+4 versus table slot, doing/region, ignore-damage, last-attacker, player/partner pointers and embedded contribution ledger. It distinguishes KPlayer.m_nPlayerIndex+0xc0 from its NPC slot m_nIndex+0x20404; damage counter fields are+0x28798/+0x2879c. DoHurt reads attacker.m_cAntiHitRecover+0x1294 plus TNpcMagicAttrib.nCurrentData+4, yielding+0x1298. Partner class/player fields are+4/+8.

The static-shield effect vector is runtime `g_AttribConstData[203]`: BSS symbol0x8cb1220,3564bytes,297vectors×12bytes, source begin/end loads0x8cb1ba4/0x8cb1ba8. **Runtime contents are unobserved**. An empty test vector is not an inferred production default. The helper requires explicit owned vector input, just as runtime MAX_NPC and PK rate remain explicit and unhydrated.

Artifact `native-damage-flow-evidence.json` SHA256 `e62c573ce6f04f3b618a86ed69b5f7f62135667925313923b92160647569eaca`; generate and `--check` match. Changed engine/stale output/unowned output paths reject without overwriting evidence.

## Implemented flow

`backend/src/pve-native-damage-flow.js` exports exclusive mutable `nativeDamageSteps`, cloned scoped-ACK `nativeDamageFlow` and fixed-handler `evaluateNativeDamage`.

1. Source doing10/21, negative region and inactive attacker gates occur before raw RNG. Wrapped nonpositive min+max/roll returns native1 without further work. Ignore-damage is checked **after** the raw draw.
2. Calculate and retain resistance before shield callbacks. Covered static shield returns early. Broken shield sets its value0, removes effects in reverse captured-count order and reads the live vector each iteration; no fabricated effect0 if a row disappears. Later dynamic shield/parameter contents are reread.
3. Resistance multiplication precedes reflection. Run the complete recursive child CalcDamage with type6, current shared RNG and attacker/target swapped as the native pointers specify. Type6 prevents another reflection. Even zero reflection enters the child gates; it is not a direct HP subtraction.
4. Parent resumes with live kinds/PK rate, pre-absorb PvP damage counter and last-attacker update. Poison mana, absorption and mana shield precede contribution attribution/overkill clamp and HP subtraction; positive damage-to-mana follows.
5. Contribution uses current canonical player/captain or fight-partner owner. It updates existing three-slot storage in place. Source zero damage refresh behavior and signed wrapping are preserved.
6. Low-life AutoCast request, then hurt RNG for **every positive final damage** even chance0, then live attacker hurt argument/DoHurt request. Finally read current HP/maxHP, request KilledByNpc or cap positive HP. Native return0 can mean entry rejection or a callback invocation; a test handler can heal during KilledByNpc while the return remains0. Never treat this boolean as a death certificate.

All callbacks are explicit staged `removeStateSkillEffect`, `autoCast`, `doHurt`, `killedByNpc` operations; absent handlers/ACKs fail. This phase does not implement their native bodies or substitute successful no-ops in production. Test handlers are controlled fixtures.

## Identity protections and RED checkpoints

- Reject a second player row claiming another player's native NPC slot, or a player row pointing at a partner slot. Require reciprocal canonical player/NPC identity. RED `b3f895c`:13PASS/1FAIL before fix.
- Independent review found AutoCast/reflected-attacker arguments used the memory slot where source reads native m_Index. Fixed to nativeIndex. Support slot0 only with an explicit full owned row; missing reflected slot0 throws rather than inventing its state. RED `6bfaa6c`:14PASS/1FAIL before fix.
- Initial missing-module RED `88cc5e3`:0PASS/13FAIL. Checkpoints remain reachable.
- Validate typed scene/attack data, dense vectors, canonical partner pointers and actor-local mutable storage after each callback and on final detachment. Bind NPC slot/nativeIndex/generation, player slot, row/inline-array identities, request headers and pointer containers. Source-live stats, pointer contents and team roles remain mutable. Frozen handler registration, scoped ACK and total operation budget prevent partial draft publication.

## Verification

| Check | Fresh result |
| --- | --- |
| New damage-flow JS | 17 groups pass, including5 injected callback-failure boundaries |
| Existing hit/resistance/damage/resources/contribution JS | 4+5+8+7+8 =32 groups pass |
| Total JS | **49 groups**, zero failures |
| New Python | 3 tests: source/guards and1,200 complete independent damage-flow cases |
| Selected existing numeric Python | 5 tests:25,060 damage +25,000 resources +10,256 resistance +20,000 contribution +3,728 hit cases |
| Total selected Python | **8 tests,85,244 numerical/state cases**, zero failures |
| New module coverage | 100% lines,100% functions,84.33% branches |
| Independent review | JS and Python/source/oracle approved; no remaining findings |

The independent ctypes model implements signed32 wrapping, truncating divisions, RNG and the complete order without importing production math. It compares whole scene, request/output pointer, native return, callback arguments/order and controlled callback mutations. JS verifies caller preservation and final canonical partner pointers. Seeded model exercises removeStateSkillEffect69times, AutoCast3, DoHurt40 and KilledByNpc76; the test asserts every kind occurs. Half the cases use ordinary ranges and half use full signed-word stats. This is a reference-model comparison, not native executable gameplay or trusted runtime provenance.

Logs: `current-b28-js.log`, `current-b28-flow-coverage.log`. Reproduce:

```powershell
node --import ./backend/test/register.mjs --test --experimental-test-coverage --test-coverage-include=backend/src/pve-native-damage-flow.js backend/test/pve-native-damage-flow.mjs
$tests=@('pve-native-damage-flow','pve-native-hit','pve-native-resistance','pve-native-damage','pve-native-resources','pve-native-contribution')
foreach($test in $tests){ node --import ./backend/test/register.mjs "backend/test/$test.mjs"; if($LASTEXITCODE -ne 0){exit $LASTEXITCODE} }
python backend/test/native-pve-damage-flow.py
python backend/test/native-pve-damage.py NativeDamageTests.test_js_independent_signed_integer_oracle
python backend/test/native-pve-resources.py NativeResourceTests.test_js_independent_integer_oracle
python backend/test/native-pve-resistance.py NativeResistanceTests.test_js_matches_independent_integer_oracle
python backend/test/native-pve-contribution.py NativeContributionTests.test_js_matches_independent_state_oracle
python backend/test/native-pve-hit.py NativeHitTests.test_js_matches_independent_signed_integer_oracle
python tools/audit/native_pve_damage_flow.py --engine 'E:\ALL JX\NEWEST\server clone\server1\jx_linux_y' --check
node --import ./backend/test/register.mjs backend/test/e09-economy-probe.mjs
```

## E09 and next integration

Fresh probe remains **OPEN**: zone19/tpl11/hero30, zero actors/no hit evidence grants195EXP+118gold. Zone319/tpl588/hero200 is NOT_REPRODUCED. Probe exit0 confirms execution, not closure.

No production caller of the new evaluator exists. Actor admission/streams remain preview-only/default-off. This phase proves private draft isolation; a handler that delivers packets or writes a database cannot be rolled back by throwing. No new durable ledger/RNG/action ACK or all-recipient financial transaction was added, and no browser/full-gameplay claim is made.

Required next work: actual RemoveStateSkillEffect/AutoCast/DoHurt/KilledByNpc/DoDeath orchestration and source contribution aging/lifecycle; join B27 award draft at the source-correct death point. Hydrate stats, skill/effect/script definitions, player/CID/team/NPC generation, runtime vector/clock/RNG/PK rate and MAX_NPC from trusted server sources. Validate hit/learned skill/cost/interval/range/LOS, all attack forms and actor states. Persist final HP, contribution/RNG and ACK atomically in B25's action transaction; then consume death once with all recipient assets/receipts, preserving retries/restarts and cross-store semantics. Client migration and real positive online gameplay remain mandatory. Full authority plan B/C/D stays open.
