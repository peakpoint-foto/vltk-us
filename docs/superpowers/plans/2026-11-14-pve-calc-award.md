# Live CalcExp award composition plan

**Goal:** Compose the three native contribution slots with full team/self/partner/lead award execution on one owned draft; no caller-supplied recipient distance or precomputed grant list.

**Spec:** `2026-11-14-pve-authority.md` B/C and B26 source evidence. Internal composition only: actual combat, lifecycle ownership, trusted callbacks and financial persistence remain requirements of the full goal.

## Implementation

- [x] RED: add fixture and behavioral tests in `backend/test/pve-native-calc-award.mjs`. Check live positions/teams/next-slot damage/NPC EXP/maxHP/level after callbacks, source tie/owner/repeated-call rules, inactive contributor rows, all-callback rollback, final corruption/alias/identity guards and scoped ACK/budget/detached results. Commit failing checkpoint.
- [x] Add signed maxHP arithmetic `nativeExpShareWord` in `pve-native-exp.js`, retaining the positive-only API. Under an explicit masked x87 profile, zero denominator produces the source FISTP indefinite word; negative denominator retains signed division/rounding.
- [x] Reuse existing scene ownership validation/binding and a detached immutable list of allowed operation names from `pve-native-team-award.js`. Extend validation in the new composer to the victim lifetime/index, ledger/slot storage, inactive lookup rows, runtime bound and region packed IDs. Do not relax existing player/partner/team validation.
- [x] Implement `nativeCalcAwardSteps`, cloned scoped-ACK `nativeCalcAwardFlow`, fixed-handler `evaluateNativeCalcAward` in `backend/src/pve-native-calc-award.js`. Read each slot live, select via B26 geometry, record strict positive damage owner before executing each complete child AddExp tree. Initial maxHP gate applies once; each share reads current maxHP/EXP/level. Keep global RNG/canonical actor graph and call order.
- [x] GREEN: new tests, relevant native regressions, full-composition reference cases and exact source verification. Independent JS/Python review as applicable. Record scope and open E09, generate a phase report image, commit.

## Interface

Scene extends B24 with explicit `maxNpc`, `inactivePlayers` (bounded owned rows `{id,npcIndex:0,teamFlag,teamId}`) and `victim` (`index,generation,level,experience,maximumYin,maximumYan,subworld,regionIndex,mapX,mapY,offX,offY,contribution`). Each world region adds unsigned32 `regionId`. Contribution uses the existing three-slot ledger. Actor generation, runtime bound and object identities cannot change during execution; native mutable fields are reread. Returns `{state,owner,calls}` where each ordered call records slot/recipient/raw share/source arguments and child dispatches. No receipt, public endpoint, money/items, death authorization or production deployment is introduced.
