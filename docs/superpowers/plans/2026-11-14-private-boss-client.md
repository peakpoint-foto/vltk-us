# Private boss client implementation plan

Goal: the opt-in main lifecycle must request the earned boss when the authoritative snapshot reaches bossEvery, then preserve the living boss across map changes/retries. This continues the authorized map/native level-series/drop work; no quest expansion or rollout activation.

Design: extend the bounded density placement planner to reserve one valid boss position before normal vacant slots. Return only boss x/y; server chooses role/template/level/series/HP/drop and enforces credit. No boss intent before safe positive every/credit, while a boss lives, or without a walkable/clear/non-overlapping spot. Lifecycle must submit a boss-only plan, retain exact pending packet on lost ACK and adopt source boss slotcapacity in the existing view. Existing density/elite/viewport guards remain unchanged.

The250 threshold, roster and native baseHP×6 are existing web encounter policy, not a claim about native boss scheduling. Source level-series/drop provenance remains native; no catalog/schema change.

- [x] RED: new private-farm-boss-client test checks unearned/earned/alive/blocked/malformed counter cases and boss-first placement. Real Store/View/Lifecycle fixture crosses249→250 through an accepted normal death, then tests lost committed birth ACK, exact retry, wounded boss travel, no credit banking while alive and no immediate respawn after boss death. Separate blocked-placement fixture retains credit until a valid spot exists.
- [x] GREEN: modify private-farm-density.js and lifecycle boss-only submission, add runner entry; same test passes with prior density/lifecycle tests.
- [x] Review: existing JavaScript reviewer checks production/test changes; fix actionable findings.
- [x] Verify: isolated browser seeds249prior credit, actual final normal animation kill triggers main boss birth; wound/travel/return/full boss kill/source drop+pickup+replay; explicitly label seeded setup. Full available tests, targeted coverage and Worker dry-run.
- [ ] Commit code, fresh LOCAL screenshots and detailed handoff/manifest. No PRIVATE_FARM_V2 activation, candidate merge or branch deploy; final session owns staging rollout.

Remaining full release gates stay explicit: paid/effect/resource producers, authoritative geometry/travel/cadence, capability/error UI, reconnect/multitab/dead/revive and candidate/edge whole-game regression. Goal remains active.
