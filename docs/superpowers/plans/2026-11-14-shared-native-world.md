# E09/B2 shared native actor world implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans task by task; request independent Python/JavaScript review before the phase commit.

**Goal:** Make admitted players in one ordinary field share source-derived actors/HP, while keeping character admission identity separate and preserving all economic state.

**Architecture:** A dedicated PveWorld Durable Object per deployment/field reuses qcEvent/qc-storage for actor and future receipt durability. Server assets are bounded/hash-verified against the compiled catalog. D1 retains only CID/visit/admission membership, never a private herd. The existing preview endpoint moves to v2; default-off remains. This phase does not implement attacks, deaths, rewards, client migration or close E09.

**Tech Stack:** Worker/Durable Object JavaScript, existing D1 membership CAS/visit schema, server1 ELF/INI/region compiler, strict fixtures and local workerd.

**Spec:** Full E09 gates remain in 2026-11-14-pve-authority.md; this document specifies the next coherent ownership transition.

## Constraints and evidence

- Work only on audit/online-economy-replay, baseline88d456a. Native server and other worktrees read-only; no native execution, production migration or deploy.
- Native LoadServerNpc uses record+48 level, +54 NPCKIND, +57 series. Auto level/series override only for record kind0 and enabled world flags.
- Audited LoadMap defaults: series/level flags0, series weights20, auto-level bounds1. GetNpcRandLevel includes min/max; GetNpcRandSeries chooses from cumulative weights and returns0 when total<=1. Record native evidence, not rules from another build.
- Preserve all native coordinates. Missing sources, unknown kind/HP/policy and changed/corrupt stored worlds fail closed; do not substitute16 random actors or guessed HP.
- Shared actor epoch is independent of CID, player position and visit counter. Reconnecting or another player arriving cannot heal, duplicate or reset actors. Character membership epoch can rotate on reentry without changing world identity.
- A live world source mismatch requires reconciliation rather than automatic respawn. Legacy private v1 membership is rejected without deleting it.
- Actor/receipt storage must commit before output. A failed or ambiguously failed storage operation reloads durable authority before retry.
- Native path mismatches must be resolved from server1 rather than interpreted as empty worlds. Review corrected342 to748records. Script/dynamic spawns, region unload, golden NPC policy, full geometry, AI/combat and native clock remain activation gates.

## Files and tasks

- [x] RED tests for native policy extraction, verified source loading, shared identity, source/corruption failures, two CID memberships, visit reentry and storage rollback/reload.
- [x] Extend tools/audit/native_pve_catalog.py with source-hashed settings/maplist.ini policy and audited LoadMap/GetNpcRand* evidence; regenerate/check source assets. Review corrected zone342 directory selection: now37zones/24504records.
- [x] Add backend/src/pve-native-source.js for bounded fixed-path asset loading and source validation, deadlines/cancellation and a bounded pending cache.
- [x] Add backend/src/phong/pve-world.js, dedicated PVE_WORLDS binding/class, using existing qcEvent storage. Native actor creation is wholly server-owned and idempotent; no client HP/spawn inputs.
- [x] Replace backend/src/pve-world.js private herd allocator with v2 membership binding. Update API to get the shared canonical world, then persist membership+visit with CID/version CAS. No asset/economy mutation on failed admission.
- [x] Replace obsolete private-preview expectations with current shared-world contracts. Preserve old logs/commits as historical evidence.
- [x] Run strict and real Worker/D1/DO disk-restart tests, native compiler --check, economy/QC regressions and independent review. Shared16/API19/runtime14/Python20 pass. E09 remains OPEN; commit phase on the existing isolated audit branch.
