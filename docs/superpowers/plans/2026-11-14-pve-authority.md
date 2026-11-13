# E09 server-owned PvE implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans task by task. Delegate independent code review after implementation. Do not activate unfinished combat for normal players.

**Goal:** Eliminate economic rewards from fabricated/replayed client kills while preserving playable online combat, inventory, quests and server1 rules.

**Architecture:** Server owns actor identity/generation, template/level/series, position, HP and death. Client submits sequenced action intentions. Persist admitted actions, death consumption, EXP/money/item outputs and quest advancement in one character CAS/batch, or a durable server receipt consumed atomically. `body.k`, client damage/crit and template-level credits cannot establish a death. Reconnection resumes committed state; losing an ACK cannot repeat a mutation.

**Tech Stack:** Worker JavaScript, D1, current server1-derived map/HP catalogs, browser World/Net controller, local workerd/Chromium fixtures.

**Spec:** Requirements and staged gates in this document. Completion means all stages pass; admission alone does not fix E09.

## Global constraints

- Dedicated worktree/branch `audit/online-economy-replay`, baseline `9165468`. Never modify server1, other worktrees, production data, or deploy.
- Preserve validated native reward tables. Separate source-proven native rules from proposed web behavior; no arbitrary balancing to satisfy tests.
- Preview normal-actor admission is disabled by default (`PVE_ACTOR_PREVIEW=1` enables only the new authenticated endpoint). Existing gameplay continues until both client and complete server combat are ready.
- Admission has no reward, attack, death or spawn input supplied by client. It accepts only slot, expected CID and expected current zone. No network operation can grant authority by providing a template or quantity.
- First catalog includes normal field zones (`chính`/`phụ`) with complete obstacle and known HP data. Missing geometry/HP fails closed and is reported; no free-walking or guessed-HP fallback. Special rooms, cities, ships, elites and bosses require their own verified context.
- Reuse the web's existing 16-normal-mob population limit initially. Random walkable-cell placement and uniform series are explicitly a web proposal/current behavior, not native placed-NPC parity. Native coordinates and map ecology remain an activation gate.
- Current evidence: map19/template11/level30 kill-only mints195EXP+118gold with no actor/attack; map319 probe did not reproduce. E09 remains a release blocker throughout unfinished stages.

## A. Durable actor admission (current phase)

- [x] RED tests for navigation parity/bounds, server-derived roster/HP/positions, unique IDs, CID/generation/zone binding, reconnect/CAS retry/concurrency, forged state, failed writes and no economic mutations. Checkpoint6bdf3f7; added review regressions before their fixes.
- [x] Deterministic checked-in catalog builder from `assets/web/map/map.json`, `backend/src/quai-chung-config.json`, `backend/src/bai-cap.json` and verified `mob-hp.json`. Record source hashes and skipped zones. Never read client request catalogs.37 admitted/13 skipped; --check passes.
- [x] Bounded pure navigation compiler matching current client connected regions/corner restrictions; exclude safe cells from spawn candidates. Three pre-change grid hashes match; malformed/truncated bitsets rejected.
- [x] Persist a bounded normal preview roster in protected `hero.srv.pve`, UUID epoch + monotonic actor IDs, native-table HP, no client overrides. Reconnect does not heal/reissue actors. Durable pve_visits counter binds numeric canonical map changes, including changes by old writers. Accepted PUT coordinates are normalized to their validated numeric values.
- [x] Authenticated preview endpoint validates expected CID/current zone, pins CID through retries, commits CID/version guarded actor and visit counter in one batch and returns canonical snapshot. Unknown preview fields rejected. Default remains disabled.
- [x] Strict19/19 and real HTTP/workerd/D1 restart12/12, independent review, evidence report and phase commit. E09 remains OPEN; see E09-A-ACTOR-ADMISSION.md.

## B. Server action admission

- [ ] Verify native world/instance ownership, shared normal-world lifecycle and placed-NPC coordinates. The per-character private preview is transitional test machinery, not an approved native world model; adapt ownership before activation.
  Evidence progress: B1 reads the actual ELF world/NPC call/member relationships and37 static-region catalogs (23.756 records, map19:828/68viewport). Sources are bound by hash; source342, overrides/dynamic spawns, runtime world ownership, clock and activation remain gates. See E09-B1-NATIVE-SOURCES.md.
- [ ] Server-issued action streams and durable sequence ACKs; request intent survives CAS retries and reconnect; retired streams fail closed.
- [ ] Validate actor/generation/context, learned skill, resource costs, cast interval, range/line of sight, actor/player states. Compute damage, hit/crit/RNG and effects on server from owned stats/native tables.
- [ ] Model normal hits, multi-target attacks, projectiles, DoT, pets/companions and interruption explicitly. Do not treat one fabricated `hit` field as proof.
- [ ] Server AI/movement/attacks, player HP/death/revive and map transition rules. Reconcile canonical positions without breaking legitimate gameplay.

## C. Atomic deaths and economics

- [ ] Derive death exclusively from committed HP crossing to zero. Consume each actor death once; replay, stale epoch, respawn, multi-tab and process restart cannot create another reward.
- [ ] Feed trusted actor facts to native weighted loot/EXP, money, ground items and special progress. Preserve full item metadata and capacity/claim invariants.
- [ ] Migrate Sat Thu, Phong Lang Do, Vuot Ai, elites/bosses and room contexts. Audit remaining `themMon` writers including Sat Thu reward and Kim Hoang dismantling.

## D. Client migration and release verification

- [ ] World renders server roster and predicted attacks; authoritative HP/death and rollbacks reconcile late/out-of-order responses. Durable pending intentions persist until committed ACK.
- [ ] Reconnect/reload, lost ACK, socket/HTTP retry, multi-tab, sorting/trading during combat and character replacement work end to end.
- [ ] Disable legacy kill reward path after complete migrated positive gameplay tests. Forged actor, template, level, kind, crit and replay all fail to mint assets.
- [ ] Real browser full-game positive combat/loot/pickup/quests, failure injection and native parity matrix. Balance audit, source traceability, remaining economy paths and online stability must pass before declaring the overall goal complete.
