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
- Phase A's16-private-mob preview was transitional. B2 replaces it with source-derived shared native placements, world ownership and separate CID membership; no activation of unfinished combat. Full native lifecycle/geometry/map ecology remain gates.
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
  Evidence progress: B1 reads the actual ELF world/NPC call/member relationships. B2 native maplist resolves342, yielding37source catalogs/24504records, map19:828/68viewport. Dedicated shared DO survives two CID admissions and real workerd restart; character JSON stores membership only. Native level/series policies are source-bound. See E09-B2-SHARED-NATIVE-WORLD.md; lifecycle/clock/region activation, full geometry, dynamic spawn/gold and missing HP remain gates.
- [ ] Server-issued action streams and durable sequence ACKs; request intent survives CAS retries and reconnect; retired streams fail closed.
  B5 supplies an internal qcEvent-backed sequencer with14strict/21runtime checks, including actor mutation+ACK durability and exact replay after restart/HP0. It has no public route or authenticated D1-context integration yet; this gate stays open. See E09-B5-ACTION-SEQUENCER.md.
  B6 adds authenticated default-off stream issuance with joined D1 owner/visit checks in Worker and DO, queued precheck and postcommit recheck, 11owner/25runtime checks. Execution remains internal; per-action authority and cross-store resource atomicity keep this gate open. See E09-B6-AUTHENTICATED-STREAM.md.
- [ ] Validate actor/generation/context, learned skill, resource costs, cast interval, range/line of sight, actor/player states. Compute damage, hit/crit/RNG and effects on server from owned stats/native tables.
  B7 pins actual server1 CheckHitTarget bytes/DWARF and implements signed32 hit math with4JS/4Python tests,3,728independent integer oracle cases and reviewer100,000BigIntcases. Not yet integrated into an executor; other combat rules and full action authority remain open. See E09-B7-NATIVE-HIT-MATH.md.
  B8 pins CalcCurRes plus full CalcDamage bytes/dispatch/DWARF, implements resistance selection for all7 damage types with5JS/5Python checks,10,256independent integer oracle cases and reviewer200,256BigIntcases. Resistance is an internal component only; damage RNG/shields/absorption/reflection/HP effects, action authority and full integration remain open. See E09-B8-NATIVE-RESISTANCE.md.
  B9 pins bounded RNG bytes plus shield/total-damage DWARF layouts; implements pure native RNG step/raw range/static shield/dynamic allocation/resistance multiply with8JS/4Python checks and25,060independent oracle cases. Stateful RNG/actor integration, native entry eligibility and later absorption/reflection/mana/HP/death effects remain open. See E09-B9-NATIVE-DAMAGE-STAGES.md.
  B10 pins18 resource/reflection fields and KNpcSet PK rate layout; implements pure reflection/PvP/resource/low-life/final-life stages with7JS/3Python checks,25,000independent oracle cases and reviewer500,000BigIntcases. Full callbacks/contribution/KilledByNpc/death rewards and executor integration remain open; final-life helper is not an authority certificate. See E09-B10-NATIVE-RESOURCE-EFFECTS.md.
  B11 pins KNpcDeathCalcExp Init/Clear/Active/AddDamage and player/team layouts; implements immutable3slot contribution bookkeeping,1200native-activation TTL, captain resolution and contributed-damage clamp with8JS/3Python checks,20,000independent state-oracle cases and reviewer400,020cases. CalcExp/distribution and KilledByNpc callbacks, current CID/team bindings, actor/action persistence and atomic rewards remain open. See E09-B11-NATIVE-CONTRIBUTION.md.
  B12 pins GetDistributeInfo/CalcExp bytes and224byte distribution layout; implements immutable native loot-weight planning with8JS/3Python checks,5,000independent integer plans and reviewer30,000BigInt plans. CalcExp is source evidence only; final EXP/item grant/drop winner and death authority remain open. See E09-B12-NATIVE-DISTRIBUTION.md.
  B13 implements static-snapshot CalcExp call planning with explicit masked x87 PC/RC profiles, exact BigInt quantization,8JS/4Python checks,12,060Fraction math cases and3,000recipient plans. Pins downstream AddExp but does not execute its callbacks; runtime CW verification, per-call context refresh and final AddExp/AddSelfExp grants remain open. See E09-B13-NATIVE-EXP-PLAN.md.
  B14 pins AddSelfExp numeric dependencies and FightMode/anti-bot fields; implements player/partner level scaling, exact binary64 x87 linear products,120skill/enhance thresholds and bot/time treatment with11JS/5Python checks and36,000independent oracle cases. Team AddExp, skill/partner/DirectAddExp state mutations and callback sequencing remain open; no handler activation or E09 closure. See E09-B14-NATIVE-SELF-EXP.md.
  B15 pins DirectAddExp/LevelUp and signed64 EXP storage/argument layouts; implements exact BigInt field transition with asymmetric debt caps, zero-delta and max-level behavior, plus callback/sync requests only. JS8/Python3,22,000independent word-oracle cases and reviewer201,024cases pass. LevelUp/persistence/serialization/writer migration and reward authority remain open. See E09-B15-NATIVE-DIRECT-EXP.md.
  B16 pins16level/resource functions and200level/5element source tables; implements native BigInt level thresholds and clone-based LevelUp generator with resource/point/resistance changes and ordered live-state callback operations. JS13/Python3 with6,000full-draft word-oracle cases pass. Callback bodies/settings ownership, complete transaction runner and authority integration remain gates. See E09-B16-NATIVE-LEVEL-UP.md.
  B17 pins native team AddExp/Map2Mps/GetLeadExpShare/Release and layouts; implements source grid conversion, native range and ordered cloned team-flow callbacks with frozen eligibility vs live level/team reads. JS12/Python3 with4,500dynamic-flow+10,000coordinate cases pass. Inner AddLeadExp/AddSelfExp bodies, geometry/CID/revision bindings and atomic rewards remain gates. See E09-B17-NATIVE-TEAM-EXP.md.
  B18 pins unsigned leadership fields/source parser and120skill task wrapper; adds saturated source lead catalog, cumulative uint32 leader progression, native daily reset/cap and ordered skill callback operations. JS11/Python4,169,133oraclecases pass. Skill/partner inner bodies, owned runtime settings/clock and atomic reward integration stay open. See E09-B18-NATIVE-SECONDARY-EXP.md.
  B19 pins inner skill EXP/IncreaseLevel/percent and inheritance/virtual/source metadata; implements exact signed-word/64bit math and clone-based ordered skill flows with typed definition replies, passive/addition/script/sync operations. JS15/Python3 with22,500oraclecases pass. Dynamic definitions/effect/script/packet callback bodies, partner and atomic authority integration remain gates. See E09-B19-NATIVE-SKILL-EXP.md.
  B20 composes120skill budget and inner skill progression on one owned draft via Steps while preserving cloned APIs. Async dispatcher requires own fixed handlers and scoped explicit ACKs, rejects replaced operation state/args, and detaches final result. JS20 incl540combinations/8failureboundaries plusB18/B19 Python7/191,633cases pass. Callback bodies, durable receipts/CID-context and atomic persistence remain gates. See E09-B20-SKILL-AWARD-COMPOSITION.md.
  B21 pins partner AddCurExp/LevelUp/GetLevelExp/resist/load/parser/packet functions and100level/five-series source tables; adds exact float32 FST versus live x87 FISTP helpers and isolated ordered partner EXP/level draft flows. Partner20JS/4Python with18000numeric+600complete-flow oraclecases pass; total208relatedJS/runtime and16Python/246233cases pass. Identity/accessor/final-copy guards reviewed independently. Callback bodies/full AddSelfExp orchestration, runtime profiles, owned contexts and durable atomic rewards remain gates. See E09-B21-NATIVE-PARTNER-EXP.md. E09 probe still OPEN; no activation/deploy.
- [ ] Model normal hits, multi-target attacks, projectiles, DoT, pets/companions and interruption explicitly. Do not treat one fabricated `hit` field as proof.
- [ ] Server AI/movement/attacks, player HP/death/revive and map transition rules. Reconcile canonical positions without breaking legitimate gameplay.

## C. Atomic deaths and economics

- [ ] Derive death exclusively from committed HP crossing to zero. Consume each actor death once; replay, stale epoch, respawn, multi-tab and process restart cannot create another reward.
- [ ] Feed trusted actor facts to native weighted loot/EXP, money, ground items and special progress. Preserve full item metadata and capacity/claim invariants.
- [ ] Migrate Sat Thu, Phong Lang Do, Vuot Ai, elites/bosses and room contexts. Audit remaining `themMon` writers including Sat Thu reward and Kim Hoang dismantling.
  E45 completed capacity/metadata/CID/CAS conservation and selected input/task pinning for Sat Thu and Kim Hoang (35strict/21runtime). Kill authority, cross-request expected generation/receipt and overloaded Sat Thu nhan remain OPEN; see PHASE-E45-NPC-REMAINING.md.

  E56 revalidatesE46committed SatThu replay guards and fixes separate request-local CASrerolls of full loot/attributes and acceptedboss/timestamp. Cache retainsdata notUID/hero; freshreceiver preservesconcurrentassets. Strict8,related215,runtime47,Chromium10 pass. Native killauthority/sourcefallbackparity remainopen. See PHASE-E56-SATTHU-RETRY-OUTCOMES.md.

  E57 fixes KimHoang CASattribute rerolls and loss fromselectednonunit goldnodes. Operation-scoped drawcache keepsrolls; currentreceiver allocatesUID; n1selection guardpreservesmalformedlegacy assets. Strict12,related223,runtime48,Chromium10 pass. Legacyrepair/nativeitemparity/E09remainopen. See PHASE-E57-KIMHOANG-RETRY-COUNT.md.

## D. Client migration and release verification

- [ ] World renders server roster and predicted attacks; authoritative HP/death and rollbacks reconcile late/out-of-order responses. Durable pending intentions persist until committed ACK.
- [ ] Reconnect/reload, lost ACK, socket/HTTP retry, multi-tab, sorting/trading during combat and character replacement work end to end.
- [ ] Disable legacy kill reward path after complete migrated positive gameplay tests. Forged actor, template, level, kind, crit and replay all fail to mint assets.
- [ ] Real browser full-game positive combat/loot/pickup/quests, failure injection and native parity matrix. Balance audit, source traceability, remaining economy paths and online stability must pass before declaring the overall goal complete.
