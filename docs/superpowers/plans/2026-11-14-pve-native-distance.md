# Native recipient distance implementation plan

**Goal:** Supply the source-exact GetDistanceSquare input required by live CalcExp recipient selection, without granting rewards from caller-supplied distances.

**Architecture:** Keep this pure native-reference calculation separate from Map2Mps/team AddExp. Require explicit owned runtime MAX_NPC and subworld geometry. Pin the ELF function, field offsets and region-size constants with a reproducible read-only extractor.

**Spec:** `docs/superpowers/plans/2026-11-14-pve-authority.md`, sections B/C. This is a prerequisite, not closure of those sections or E09.

## Constraints

- Work only in the isolated audit worktree; never execute server1 or deploy.
- Preserve native signed32 instruction order, fixed1024 offset subtraction before shift, packed region IDs and branch-specific overflow behavior.
- Do not infer runtime MAX_NPC from zero-filled BSS. Missing owned region rows fail explicitly instead of simulating native out-of-bounds reads.
- Raw native arithmetic is not an economic authorization. Overflow requires review at the future authority boundary; do not silently change legacy reference arithmetic or balance.

## Steps

- [ ] Add `backend/test/pve-native-distance.mjs`: same/cross region, asymmetric offsets, strict radius, signed overflow, runtime index/subworld/region guards, invalid DTO and input immutability. Run before implementation and commit RED.
- [ ] Add `tools/audit/native_pve_distance.py`: pin GetDistanceSquare and CalcExp bytes; assert DWARF KNpc/KRegion/KSubWorld offsets, constant region dimensions and explicit unobserved runtime MAX_NPC. Generate and then check `docs/AUDIT-ECONOMY-20261113/native-distance-evidence.json` from server1 without executing it.
- [ ] Add pure `nativeNpcDistanceSquare(origin,target,world,maxNpc)` in `backend/src/pve-native-distance.js`. Origin/target carry `index,subworld,regionIndex,mapX,mapY,offX,offY`; world carries `id,cellWidth,cellHeight,regionCount,regions[{regionId}]`. Return native signed32 distance or native invalid sentinel -1; throw for missing owned context or noninteger words.
- [ ] Add deterministic independent BigInt arithmetic comparisons and run relevant existing contribution/distribution/EXP/team tests. Review code independently; fix findings, record exact limits in handoff, commit GREEN.

## Required next integration

Live CalcExp must read each contribution slot and party/position context after the preceding complete AddExp callback tree. Preserve strict positive-damage owner selection, first-on-distance-tie, duplicate recipient calls and per-call live NPC EXP/maxHP/level. Bind these inputs to the B25 life observation and actual authoritative combat before any financial writer is enabled. No precomputed static plan is a replacement for that work.
