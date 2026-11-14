# Death identity adapter plan

**Goal:** Implement source Translate and DoDeath attacker resolution with canonical NPC/player pointer identity, before joining KilledByNpc/PK/EXP/drop.

- [x] RED tests: native index vs slot, normal/player/partner/null/inactive-owner cases, both partner classes, missing/cross-owner/duplicate/reused identities, no mutation and source-order difference between Translate and DoDeath resolution. Commit.
- [x] Implement `nativeTranslateNpc(scene,index)` and `nativeDeathAttackerIndex(scene,index)` in `backend/src/pve-native-death-identity.js`. Require explicit runtime bound, bounded dense canonical rows and reciprocal player NPC ownership. Preserve source partner-owner resolution without imposing AddDamage's type1 filter. DoDeath preserves original nonpartner memory slot, unlike Translate's native m_Index output.
- [x] Verify exhaustive identity combinations and B28 regressions; independent review, handoff/image and commit.

Source: B29 pinned Translate120bytes and DoDeath1392bytes, B28 DWARF member identities. No runtime trust hydration, death authorization, economic writer, public route or deployment. Full goal remains open.
