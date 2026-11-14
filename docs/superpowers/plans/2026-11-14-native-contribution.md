# E09 B11 — Native contribution bookkeeping

Baseline3340356. Previous B10 is verified progress, not an E09 fix. Goal remains full server-owned attacks/deaths/rewards and playable client migration; no deploy or activation.

Read server1 KNpcDeathCalcExp AddDamage/Active/Clear/Init and CalcDamage call site. Source has three12byte contribution slots, each player/totalDamage/time, following NPC index in40byte object. New contribution occupies first empty slot; a fourth distinct owner is ignored, matching owner accumulates signed32 damage and refreshes1200native activations. Active decrements only kind0 actors; expiry clears all three fields. Do not assume1200seconds or advance by browser time.

AddDamage accepts active player indices1..1199, redirects teamed players to active team captain, then stores owner. Team ownership snapshots must come from server mappings, never client player IDs. Native index namespace is an internal source adapter, not CID authority. Clamp contributed amount using native CalcDamage call-site wrapped life-damage comparison, not an unchecked client damage amount. Keep negative/overflow arithmetic exact in pure helper; no public API invokes it.

TDD tests and RED checkpoint, then implement immutable helpers for init/clear/active/add/owner/damage. Validate persisted schema as exactly3 canonical slots with unique bounded IDs, int32 totalDamage and live TTL1..1200 (empty allzero). Pin actual ELF function bytes/DWARF params/layouts, KPlayer/Team resolution fields and g_Team stride/captain offset. Reuse CalcDamage proof. Review JS/Python independently, run integer oracle/regressions/evidence checks and E09 probe, document and GREEN commit.

This phase does not implement CalcExp/GetDistributeInfo, full KilledByNpc/DoDeath or grant rewards. Native player/team snapshots need current ownership/context validation before future integration; bookkeeping must persist with actor/action ACK, not be reconstructed from client reports. Keep all remaining authority gates open.
