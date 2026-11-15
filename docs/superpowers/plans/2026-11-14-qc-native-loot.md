# Shared training loot — revised implementation plan, 14 November 2026

Execute inline under the active goal, with test-first checkpoints and independent review. RED commit:41d4d9b. No source server1 changes; staging only.

## Requirements and boundaries

Use the actual server-held shared victim level/series and native source table weights, MoneyRate substitution and Treasure count. Fixed source item series takes precedence over inherited victim series. Existing private kills remain unchanged because client k[4] is not an authoritative victim identity. One highest-damage individual receives the loot draw; ties retain contribution insertion order. Existing contribution EXP remains. Exact native party/distance allocation and global random-stream parity are not claimed.

Only captured authenticated user/slot/character identity with server-derived luck may receive loot. Refresh luck only for matching pinned identity. No unsupported mission drop-table substitutions. Do not reopen closed quest chains or expand quest NPC scope.

## Revised durable design

The packed-account approach was rejected during review: a packed row can exceed QC storage's96KiB row guard. Instead maintain qcDrops:Map<UUID,grant>, one qc:drop:UUID durable row per death. Bound56pending deaths,64KiB metadata,72KiB record,24items; worst-case reservation stays below4MiB. Reserve capacity before EXP admission and any random draw. A blocked lethal attempt draws nothing. After admission materialize the full immutable result once; persist death, EXP and loot together. Seed is evidence, not a replay-time reroll instruction. Empty results need no outbox row.

Publish qcLoot receipts separately from packed EXP. Three bounded D1 batches perform owner checks, conditional insertion/quarantine and exact post-insert verification. Acknowledge only exact receipt ID/user/slot/character/map/exp0/payload matches. Ambiguous responses retry idempotently. Character replacement is quarantined; do not reassign earnings.

Claims atomically update character CAS, receipt claimed flag and personal ground registry. Money follows existing web PvE automatic credit; items stay on ground.200ground-item cap defers the complete loot receipt. A persisted cursor passes blocked rows across1000-row scan budgets; it wraps on subsequent pulses. Prune expired ground across all maps. Preserve legacy quest-only hero shape when no cursor/ground changes are required.

Ground IDs derive from receipt/index. Both pickup paths require owner marker plus exact registry record, and delete the registry in the same transaction. Strip ground ownership markers from inventory items. Return ground through nhip.dat, never credit transient room display output.

## Files

- trangbi.js: optional server-only series/RNG injection, preserving private defaults.
- qc-loot.js: source materialization, strict metadata/grant validation, bounds.
- phong/index.js, quai-chung.js: D1 luck/version capture, pinned contributor identity, one owner draw.
- phong/qc-storage.js: separate rows, atomic snapshot/restore, cold retry including loot-only pending state.
- qc-loot-receipts.js: exact publication and quarantine.
- room-rewards.js, quest-room-reward.js, qc-loot-claim.js: zero-EXP loot kind, fair atomic claims, ground ownership.
- api/nhip.js, item-data.js: ground delivery and protected pickup/marker removal.
- d1shim.mjs: batch SELECT results match D1 API, retaining transaction rollback.

## Verification and release checklist

- [x] RED generator/module checkpoint; actual victim vs template series, fixed override, deterministic snapshot, bounds.
- [x] API tests: single winner/multiple EXP recipients, latest matching luck, identity-switch rejection, exact replay/mismatch, committed-response loss, stale-character quarantine.
- [x] Durability/capacity tests: no RNG under backpressure, separate60KB rows, cleanup failure/cold restart, source-table removal after persistence, atomic rollback, full bag/ground, >1000blocked rows, all-map expiry, no theft or repeated pickup.
- [x] Independent code/security review; initial identity concern withdrawn after confirming existing pre-hit guard, regression added.
- [x] All available backend suites; list missing historical runner files separately.
- [x] Local full-game server death -> receipt -> periodic nhip -> World.drop -> clickDrop/pickup, with controlled local arrival/seed and no staging account mutation.
- [x] GREEN commit, staging deployment, remote parity/auth checks, detailed handoff and rollback instructions.

Cloudflare D1 batching constraints reference: https://developers.cloudflare.com/d1/platform/limits/ . Batches count as one query invocation; each statement still has its own limits. This does not assert that all production request overhead has been measured.

Full goal remains active: private authoritative victims, native party/distance allocation, unsupported mission/encounter producers, remaining NPC services and map/drop coverage require further audit.

Release:c28ae99; staging74a84df7-ce50-4594-94cc-de4ea945da5f.62available tests pass,46historical entries missing; fullgame fixture ground/name/lines/pickup passes. See HANDOFF-QC-NATIVE-LOOT.md.
