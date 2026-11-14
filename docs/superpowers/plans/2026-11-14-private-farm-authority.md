# Authoritative private training encounters

Standing goal authorizes inline implementation, review, branch commits and staging deployment. This feature is not complete until the client/transport/death/loot flow is integrated; do not enable a half-built replacement or claim this foundation fixes private drops in gameplay.

## Evidence and requirements

Current nhip private hit ledger keys damage by template ID. Kill arrays contain zone/template/level/kind/series but no server-owned victim ID. Native domain validation does not establish which victim died, so k[4] cannot become item-series authority. Client World assigns uid locally and chooses its own spawn. Preserve finite death/revival fixes and all city/NPC behavior. Keep closed quest chains closed.

Private farms have40actors under current Worker GH.quai.soQuai, not shared cap8. Honor any future backend per-map density override explicitly. Only38direct native training maps qualify; no cities/mission/dungeon/boat aliases. Server chooses template with source placement-count weights within the currently validated normal roster; then source record level/series jointly and map overrides. Boss/encounter producers stay separate; do not silently put static level90bosses into low-level ordinary rosters. This is weighted compact-map adaptation, not reproduction of every native placement.

## Build order

1. Checked source catalog + server spawn factory: normal roster weights from native records, golden rate/type/Life from source, HP from known source tables only, owner-bound opaque actor UUID and monotonic slot generation. No client tpl/level/series/HP/kind input. RED/GREEN tests across38maps, boundaries, source parity and finite immutable snapshots.
2. Durable private state: per-character ownership (uid/slot/characterID), bounded per-zone40slots; freeze actor variant/HP through removal/reposition, never reroll by reconnect or new stream. Source-version migration preserves HP/damage/pending rewards or fails closed; never silently redraw live actors. Track combat budget across streams and map movement.
3. Private transport: room identity derived from authenticated D1 uid/slot/current characterID, explicitly verified at entry/commands/claim; never accept client namespace. Server-issued streamUUID and strictly ordered seq; same seq+different canonical payload rejects, older seq is no-op, ack persists with mutation. Reconnect only changes stream/seq, never actors/cooldowns/loot. Retries reuse committed result.
4. Server damage/death: bind every hit to actor UUID and authenticated character, compute damage/rate budget from current source character stats; atomic accepted death, slot generation, EXP and immutable source loot receipt. Backpressure commits neither death nor reroll. No legacy k[] duplication on enabled maps. Boss/quest/party rules must have explicit producers and remain outside ordinary actor acceptance.
5. Client adapter: await/receive server spawn pool while preserving compact geometry/density, predict combat and reconcile server HP, render normal/elite/boss flags from server. Bind every request/response to character+World+stream. Existing shared QC state/transport remains isolated. Integrate nhip/ground/pickup with existing protected receipts and test full game, movement, reconnect, multi-tab, stale responses, queue full, death/revival, levels/series and source droprates.
6. Independent code/security review; all available regressions and fullgame journeys; staging deployment only after complete end-to-end activation gate, remote parity/auth checks, detailed handoff. Keep original goal active until all requirements actually verified.

The initial catalog/model phase does not activate gameplay and does not justify trusting client-declared series. Tests/metadata alone are not proof of final private authority.

## Current checkpoint

Source/factory and inactive persistent spawn/stream model implemented and reviewed. REDa20ecf5 and61638db captured missing modules.152source snapshots across38maps, strict replay/owner/storagefail tests pass. Missing usedactorrows nowfailclosed; accepteddeath must introduce explicit tombstone/receipt proof before slot reuse.70available scripts pass,46historical runnerfiles missing; focused private tests rerun after reviewfix. No privateV2 route/combat/death/reward/client activation or deployment yet. Follow HANDOFF-PRIVATE-FARM-WIP.md; steps3–6 and combat parts ofstep2 remain mandatory.

Transport checkpoint after REDbea7d72: Worker/DO adapter implemented behind absent PRIVATE_FARM_V2 flag; authenticated D1 tuple/zone/freshness/alive/entryLevel gate before/after, exact DurableObjectID binding, streamedbodylimit.71available scripts pass,46historical files missing; all38entrygates andcrossaccount/stalecid/mode/replay tests pass. No deployment or damage/death/reward activation yet. Post-D1 checks do not undo committedDO changes; complete globalcharacterbudget/modeexclusivity/movement/deathreceipts before activation. See updated WIP handoff.


Character-room checkpoint after RED efe2e5a: private namespace v2 now uid/slot/cid only; zone rows explicitly scoped under pve:v2:zone:<z>:. All store instances sharing DO storage serialize and reload on each operation; no retained stale zone caches. Real Worker/DO map-switch/cold-restore and cross-instance/cross-zone retry tests pass. No private cloud state exists, so no silent v1 migration. This is infrastructure for the required map-persistent budget, not an implemented budget. Cross-mode QC/private burst splitting remains an activation blocker: provide shared authority or budget-preserving transition protocol. No deployment or gameplay activation. Follow latest WIP section for detailed invariants.
