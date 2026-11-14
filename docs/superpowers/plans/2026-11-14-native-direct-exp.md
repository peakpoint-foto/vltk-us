# E09 B15 — DirectAddExp signed64 transition

Baseline20cd8b0. Prior B14 is verified progress, full actor/death/reward/client goal remains open; no deploy/activation/native execution. Read DirectAddExp607bytes and LevelUp1540bytes. This stage implements the exact EXP field transition plus callback/sync request, not the downstream LevelUp callback or persistence.

Use strict BigInt signed64 for incoming delta/current EXP/next-level EXP; int32 level. Source positive delta at level>199 with nonnegative current EXP returns without sync; debt can still be repaid, and a positive result at max level becomes0. Zero delta still takes the normal path. Current EXP may be negative; preserve native debt and word arithmetic instead of Math.max(0).

For old>=0, compare delta to wrap64(next-old), cap upper candidate to next if greater, else add64. For old<0, compare delta to wrap64(-next-old), cap lower to -next if smaller, else add64; this path intentionally does not apply the same upper cap. Then clamp against wrap64(-next), apply max-level positive-to-zero rule, request LevelUp(bUp=1) if candidate>=next, otherwise sync0xc6/current64. Do not execute callback from a pure arithmetic result or interpret bUp as number of levels.

TDD RED commit; standalone source extractor pins DirectAddExp/LevelUp bytes, DWARF signed64 fields/argument and NPC level mapping. Independent Python low/high32 carry/borrow oracle, boundary and ordinary cases, JS/Python review, native/action/owner/runtime/E09 regression, evidence check/handoff/GREEN commit. No new D1 grant route.

JSON Number cannot represent all signed64 values. Expose strict BigInt internal API and explicit signed32-to64 conversion for B14 raw amounts. Existing hero.exp/quest writers/client debt/level synchronization need coordinated migration before activation; do not silently coerce or reset negative EXP. Native LevelUp, DirectAddExp persistence, partner/120skill/team callbacks, current context and atomic death rewards stay open.
