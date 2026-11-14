# Authoritative shared-monster loot implementation plan

> For agentic workers: execute inline with test-first checkpoints and independent code/security review; the current goal already authorizes implementation and staging deployment.

**Goal:** Shared training deaths produce one durable source-table loot result, using the server-held victim level/series, and deliver items through existing ground/pickup authority.

**Architecture:** Materialize loot once before death commits; retain a server seed on a blocked lethal attempt so queue backpressure cannot bias rerolls. Store the bounded materialized snapshot in a character-bound room receipt. Atomically claim EXP/money and ground records; ground-capacity pressure leaves the receipt pending.

**Tech stack:** Existing Worker, Durable Object QC storage, D1 CAS, native v4 item generator, Node tests and Chromium.

**Spec:** Active server1 city/training-map goal; native-spawn-series-engine.txt, drop-generator-engine.txt, drops-source.json, existing room-rewards/qc-storage protocols.

## Global constraints

- Work only in phase/server1-map-npc-drop isolated worktree; server1 is read-only; staging only.
- Correct native row weights, MoneyRate substitution, Treasure rolls, row/main fixed series, and current victim series inheritance. Never trust private kill k[4] as an item-variant authority.
- Each death has at most one loot recipient, while existing contribution EXP remains unchanged. Use highest damage, stable first contributor for ties, within current web contribution ownership; exact native party/distance routing remains separate until server actor positions/teams support it.
- Require captured positive user/character IDs, slot0..2 and server-derived luck; unknown legacy owners receive no new loot metadata.
- No reroll, truncation, silent dropping of pending receipts, or allocation over another character's identity. Keep unsupported mission tables separate.
- Preserve closed quest chains, Da Tau, native city revival, and finite Ba Lang combat.

## Files/interfaces

- Modify backend/src/trangbi.js: roiTrangBiNguon(..., luck=0, authority={series,random}) accepts server-only optional authority; pass RNG into grade/slot/item seed generation. Existing private caller does not pass client series.
- Create backend/src/qc-loot.js: buildQcLoot(victim,zone,luck,seed), validQcLootMetadata(metadata), parseQcLoot(metadata), QC_LOOT_LIMITS. Metadata is eight primitive fields {qcDrop:1,tpl,lv,se,x,y,seed,loot}; loot is bounded JSON {items,money}. Source limit is24Treasure rolls, metadata<=65536bytes, total unpublished QC metadata<=4MiB.
- Modify backend/src/phong/index.js: derive socket lootLuck from current D1 character during join/identity refresh.
- Modify backend/src/phong/quai-chung.js: capture luck with locked contributor identity; add materialized metadata only to the highest contributor's EXP receipt; retain dropSeed on blocked death.
- Modify room-reward-budget.js: validate strict loot metadata and owner; prohibit coalescing loot events; account for the global byte budget before mutating queues.
- Modify room-rewards.js: compare exact immutable receipt payload on ambiguous publication; atomically create ground_items and hero.dat, credit money/EXP, then claim receipt. Full ground storage defers that receipt. Do not send internal loot JSON as display events.
- Modify api/nhip.js: include newly claimed current-zone ground items in j.dat; other-zone drops stay saved for next entry.
- Tests backend/test/qc-native-loot.mjs and qc-loot-receipts.mjs cover generator, ownership, budget/frozen draws, persistence/claim/pickup, replay, capacity and failure rollback. Extend runner and source evidence/handoff.

## Task1 — generator and series authority

- [ ] Add RED assertions: authoritative victim series overrides negative source series; fixed source series wins; same seed returns identical items/money; unsupported map returns null; no Treasure probability multiplier.
- [ ] Run node --import ./backend/test/register.mjs backend/test/qc-native-loot.mjs and commit RED.
- [ ] Implement authority-aware generator and bounded metadata codec; retain default private fallback without accepting client kill series.
- [ ] Run native item/drop tests plus the new generator test; verify deterministic24-roll materialization is under the byte limit.

## Task2 — durable death and claim

- [ ] Add RED integration: two contributors yield one loot receipt, owner replacement cannot claim, queue-full retains the same draw seed, old EXP-only receipts still work.
- [ ] Implement socket luck capture, QC sealed loot, bounded queue accounting and exact D1 payload matching.
- [ ] Add atomic claim/ground registration; if hero.dat would exceed GH.pve.datToiDa=200, leave loot receipt unclaimed and process other eligible receipts.
- [ ] Run receipt concurrency, ambiguous publication, injected D1 failure, cold DO restart, bag/ground full, native keys and pickup authorization checks. Never credit room display data directly.

## Task3 — verification and release

- [ ] Independent code/security review, resolve concrete findings; available backend suite plus existing QC combat and source checks.
- [ ] Full-game local fixture receives ground items and picks them up through API; controlled RNG is test-only and no staging account is modified.
- [ ] Commit GREEN, deploy staging, verify exact remote assets/API authentication, and write detailed handoff with policy differences and rollback limits.

## Remaining full-goal obligations

Private baits still need server-owned victim identities before native item inheritance can use their actual series; do not convert client-domain validation into authority. Native party ownership/distance routing, unsupported encounter drop producers, remaining city services, and full map/drop coverage stay in the completion audit. This shared-loot phase does not redefine or complete the overall goal.
