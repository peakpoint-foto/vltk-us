# E09/B1 native world evidence and spawn catalog plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans task by task. Independent Python and JavaScript reviews are required before the phase commit.

**Goal:** Replace assumptions about normal-world ownership, NPC population/placement and revival with reproducible evidence from the user's server1, preparing the shared actor world needed to close E09.

**Architecture:** Read-only offline ELF/PAK/NPC-table compiler. Parse complete server NPC region sections rather than scanning for scripts, emit source-hashed per-zone assets and a small manifest, and bind those assets in the backend's checked catalog. Existing durable QC storage is the candidate for shared ownership; the per-character admission preview is transitional and remains disabled by default.

**Tech Stack:** Python3, pyelftools/Capstone for offline ELF evidence, strict NRV2B/PAK reader, deterministic JSON, existing Worker catalog compiler and regression fixtures.

**Spec:** Full authority requirements remain in 2026-11-14-pve-authority.md. This phase supplies source evidence/data; it does not authorize client kills, implement combat or close E09.

## Global constraints

- Work only in this worktree on audit/online-economy-replay, baseline ccb5d52. Server1 and other worktrees are read-only. Never execute the native server, connect to live services, run production migrations or deploy.
- Source server1 ELF hash observed:0d819ed0b8f96a7e471ce1ef6d05a4513d7b2a31145abced76443105d230d900. Verify actual input on each compile; record file hashes in output.
- Native KRegion::LoadServerNpc reads a12-byte header, count records of60 bytes, then the script length stored at offset58. Complete empty-script records count; a script-search heuristic misses ordinary monsters.
- Record offsets and lifecycle functions must be supported by actual disassembly. Preserve unknown header/record fields as raw evidence instead of assigning guessed semantics.
- Read bounded archive indices, chunks and decompressed sizes; reject truncation, conflicting IDs, overlaps and unsupported compression. No best-effort partial catalog or guessed positions/HP.
- Emit all source NPC placements in each selected field, plus template kind and ReviveFrame from npcs.txt. Keep full native coordinates separate from the web viewport crop. The crop cannot stand in for the whole native world.
- Do not assert native FPS from a different Windows codebase or infer the exact revive deadline from a table alone. Preserve native frame units and prove the update/counter path before runtime conversion.
- Case19 observed:828 source NPCs (284 template11/544 template12);68 in current web crop (17/51). Use this real corpus alongside synthetic malformed-input tests.

## Tasks

- [x] RED tests at23f751e; subsequent real compressed oracle, malformed inputs, audited engine identity and unknown header regressions verified before fixes.
- [x] Deterministic read-only compiler captures ELF calls/members; audited engine hash enforced; no native execution.
- [x] Compile/check37 field source catalogs,23.756 NPCs; map19 matches independent828/68 probe.342 marked missing native regions, not an empty-world assertion.
- [x] Bind native asset hashes/counts/status to37 backend profiles. No gameplay/reward activation or table changes.
- [x] Python17/17, binding37, admission19/19, workerd12/12 and QC/SN/MCV regressions pass. Independent Python/JS review approved; report E09-B1-NATIVE-SOURCES.md records remaining gates for the phase commit.

## Following authority work (still required)

- Shared global actor state keyed by native world/instance, not a freshly spawned herd per CID. Admission membership/session is separate from actor lifetime.
- Reuse/extend proven durable QC actor+receipt transactions; validate that restart, player departure and reentry cannot reset live/dead actors or mint another death reward.
- Native level/series/gold/AI/respawn policy, authoritative actions/HP/deaths, atomic economic settlement and migrated client gameplay remain open. E09 legacy kill minting remains a release blocker until the full path is verified and removed.
