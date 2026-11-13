# E45 — remaining NPC asset writers

**Goal:** Preserve full items, currency and quest state in Sat Thu reward and Kim Hoang dismantle/upgrade/craft. Keep server1 recipes, costs and existing reward tables unchanged. No production deployment; E09 kill authority remains open.

**Architecture:** Reuse complete-item `nhanMon` and existing CID/version guarded `activityOwner` + `activityWrite` transaction. Pin the Sat Thu task intent across retries so a request cannot cancel or complete a different task after a CAS conflict. Reject invalid slot/UID instead of 32bit aliasing. Failed capacity/storage must preserve all original assets and quest progress.

**Evidence:** Both current handlers select/write by slot; envNT guards version only. Both use legacy item writers, Kim Hoang fragment output can overstack, Sat Thu can append outside grid and consume quest. Native `npctachdo.lua` validates gold item/prefix and pays1/10; keep these rules. This phase does not certify source-derived kill proof or introduce new balance values.

- [ ] Add strict RED cases for stack/metadata/grid, task preservation, CID replacement at matching version/across retries, save failures, invalid numbers, concurrency and task intent rotation.
- [ ] Commit RED checkpoint; change only participating handlers with established shared helpers.
- [ ] Run GREEN strict and authenticated workerd/D1 cases for positive recipes/output and injected save failures; run relevant regression suites and independent JS review.
- [ ] Commit phase on audit/online-economy-replay; continue full goal with E09/source HP/combat gates open.
