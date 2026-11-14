# Death-chain source audit plan

**Goal:** Establish the exact source point for joining B28 damage and B27 EXP before designing durable death consumption. Do not infer award eligibility from HP crossing or CalcDamage's return.

- [ ] RED: test reproducible source artifact, eligible normal-death call order, revive/translation branches and stale/unowned output guards; commit checkpoint.
- [ ] Add read-only extractor pinning KilledByNpc, DoDeath, DeathPunish, OnDeathProcess and Translate, including DWARF argument order. Bind the already-audited B28 source dependency by hash. Never execute native code.
- [ ] Generate/check evidence, run source tests, independently review and write handoff plus phase image. Commit.

This audit establishes source requirements, not implemented callback bodies. Next implementation must preserve revive/PK/partner translation, death autocast before live CalcExp, DeathPunish while the contribution ledger still exists, and Clear only afterward. Include script/item loss/drop behavior, staged packet/event side effects and actual lifecycle/ownership when joining durable economics. Full authority plan and E09 remain open; no deployment.
