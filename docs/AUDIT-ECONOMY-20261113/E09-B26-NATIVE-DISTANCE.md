# E09 / B26 — Source-exact recipient geometry

Date: 2026-11-14. Branch: `audit/online-economy-replay`.

B26 supplies a missing native-reference calculation needed before composing live CalcExp with the B24 full-team award scene. It does **not** close E09, authorize a death, allocate money/items or enable a reward route. No production deployment.

![B26 verification report](B26-REPORT.png)

## Native evidence

Read-only server1 ELF SHA256 `0d819ed0b8f96a7e471ce1ef6d05a4513d7b2a31145abced76443105d230d900`; never executed.

- `KNpcSet::GetDistanceSquare(int,int)`: `0x80b5110`, 402 bytes, SHA256 `6f7cc621a0a9baf0774635030a132c438ceab9b84852dcdf989b81ffc7b20d01`.
- `KNpcDeathCalcExp::CalcExp(int)`: `0x80b28c0`, 693 bytes, SHA256 `e4d610b6bd12e058a11ff5df3ce49065357081abc2cb390b030eab50272cce74`. Three calls to the distance function are recorded.
- DWARF verifies NPC subworld/region/map/offset fields, region packed ID at offset4, world cell dimensions/region pointer and structure strides. Region width16/height32 are pinned initialized constants.
- Runtime MAX_NPC is loaded from `0x82bb4a8`, within BSS `g_GlobalSetting+0x2a8`. The binary does not prove its runtime value; the helper requires it explicitly. Test2000 is only a fixture.

Reproducible artifact `native-distance-evidence.json`: SHA256 `5ceac9764cce16ad6d14559beb1e7f21fc86e56b7a5177ccc718607f211cc4a3`.

## Behavior and boundaries

`backend/src/pve-native-distance.js` exports `nativeNpcDistanceSquare(origin,target,world,maxNpc)` for owned internal DTOs. It leaves inputs unchanged.

1. Native index range, subworld mismatch and negative region checks preserve the native -1 sentinel. Missing matching owned subworld/cross-region rows and malformed numeric words throw explicitly.
2. Same-region code subtracts cell coordinates and fixed1024 offsets, shifts the **difference** of offsets, multiplies by world cell dimensions, then squares with signed32 wrapping. It does not dereference region rows. For offsets0 and1, reversing arguments can change squared distance1 to0. Do not replace this with subtraction of independently converted Map2Mps positions.
3. Different-region code uses unsigned low/high16 packed region coordinates with16x32 cell dimensions. It has an extra final negative-overflow check returning -1; same-region code returns the negative signed value unchanged.
4. CalcExp accepts distance0..1048575, whereas inner team AddExp uses its separate <=1048576 signed comparison. This helper intentionally does not merge those policies.

The reference preserves native wrapping, including positive wraps that can appear close. This is not evidence that such coordinates are reachable in a valid owned world and is not permission to use wrapped arithmetic as a financial authorization. Source correctness and future web safety policy must remain explicit at integration. No claim of fixing a reachable overflow exploit is made here.

## Verification

RED checkpoint `4c32339`: new8groups fail because the implementation does not exist. GREEN then passes:

| Check | Fresh result |
| --- | --- |
| New distance tests | 8 groups, including12,000 independent wide-integer instruction cases |
| Contribution / distribution / EXP | 8 +8 +8 groups |
| Team EXP / full team award | 12 +12 groups |
| Total related JS | **56 groups, zero failures** |
| New source evidence Python | 4 tests, zero failures |
| Existing whole-team composition Python | 1 test,450 scene cases, zero failures |
| New helper coverage | 100% lines/functions/branches |
| Evidence regeneration `--check` | Exact match |

Raw grouped JS output: `current-b26-js.log`. Required JS and Python independent reviews approved; the Python reviewer could not independently reread the ELF under default permissions, while root's approved read-only extraction/check and4source tests passed. No static type/lint claim.

Commands, from the isolated worktree:

```powershell
node --test --experimental-test-coverage --test-coverage-include=backend/src/pve-native-distance.js backend/test/pve-native-distance.mjs
$tests=@('pve-native-distance','pve-native-contribution','pve-native-distribution','pve-native-exp','pve-native-team-exp','pve-native-team-award')
foreach($test in $tests){ node --import ./backend/test/register.mjs "backend/test/$test.mjs"; if($LASTEXITCODE -ne 0){exit $LASTEXITCODE} }
python backend/test/native-pve-distance.py
python backend/test/native-pve-team-award.py
python tools/audit/native_pve_distance.py --engine 'E:\ALL JX\NEWEST\server clone\server1\jx_linux_y' --check
node --import ./backend/test/register.mjs backend/test/e09-economy-probe.mjs
```

## E09 remains OPEN and next work

The fresh E09 probe still reports zone19/tpl11/hero30, zero spawned actors/no hit evidence, **195 EXP +118 gold**. Zone319/tpl588/hero200 is NOT_REPRODUCED. Probe exit0 confirms the diagnostic ran, not that E09 is fixed.

Next compose live CalcExp contribution/recipient iteration with full team award, reading source context after every complete child callback. Preserve native distance tie order, strict positive damage owner, repeated recipients and live NPC EXP/maxHP/level. Handle owned inactive-player slots explicitly, bind canonical native indices and lifetimes, do not infer runtime control words, and examine masked x87 behavior if maxHP changes after the initial gate. Then join the financial plan to actual authoritative combat/B25 death facts with atomic all-recipient receipts and restart/replay/failure verification. Client migration and positive full gameplay remain required before removing the legacy reward path.

The full authority plan remains unchecked for these requirements. User requests an image with each phase report; `B26-REPORT.png` is a verification summary, explicitly labeled as not gameplay.
