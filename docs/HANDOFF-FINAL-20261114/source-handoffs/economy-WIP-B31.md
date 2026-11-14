# SAVED WIP / RED — E09 B31 DoDeath

Saved at the user-approved handoff stop. **NOT GREEN. Not an integration/deploy candidate. Overall goal incomplete.** No additional test suite should run just to close this snapshot.

Worktree: `E:\ALL JX\NEWEST\.codex-worktrees\online-economy-replay`.
Dedicated saved-WIP branch: `codex/wip-e09-b31-do-death`.
Base before new WIP: **5fc16b356d942e7be7c000e9ad0f33b7724d1c64** on `audit/online-economy-replay`.
Reviewed production/game source remains **fc7d92dcc0a8df0201855737e745f831da343293**. The original audit branch is not advanced by this WIP snapshot.

## Exactly what exists

1. `docs/superpowers/plans/2026-11-14-pve-do-death.md`: unchecked implementation plan for source-exact DoDeath caller composition with the existing B27 CalcExp subtree.
2. `backend/test/pve-do-death-fixture.mjs`: proposed combined canonical player/NPC/victim draft fixture and handler names. **Not independently reviewed or proved correct.**
3. `backend/test/pve-native-do-death.mjs`:22 proposed test groups covering caller ordering, actual CalcExp composition, callbacks/live data, player/partner entry gates, frames/AI, team/revive/script branches, ownership/alias guards, explicit ACK/budget/error handling and input immutability.
4. This manifest.

**No `backend/src/pve-native-do-death.js` implementation exists. No API/Worker/client/financial writer was changed.** No activation or staging/production deploy. No new native extractor/source artifact was written for B31.

## Observed RED evidence

Command already executed once on this WIP:

```powershell
node --import ./backend/test/register.mjs backend/test/pve-native-do-death.mjs
```

Result: exit1, **0PASS /22FAIL**. Expected missing-module errors for `backend/src/pve-native-do-death.js`; a few assertion wrappers also report that missing import instead of their intended behavior failure. This establishes missing implementation only. It does not prove the proposed test expectations, fixture schema or eventual code correctness. Do not describe these22 as passing, source-verified or reviewed.

No live test/session handle remains from this command; it completed with exit1. All other local test sessions created by this chat have completed/disposed. The prior E72 browser fixture8804 was shut down; do not stop the unrelated preexisting8797 service.

## Source observations to preserve, not yet new B31 evidence

Existing B29 report/artifact pins DoDeath at0x809def0,1392bytes, SHA256858d505d8cacec57a17c5ec095de7f4b55fae1266a0263be5b6a13ea634ea141, engine SHA2560d819ed0b8f96a7e471ce1ef6d05a4513d7b2a31145abced76443105d230d900. Source was only read, never executed or modified.

Offline DWARF inspection observed: KNpc m_dwID0, m_Index4, m_Kind0x24, m_Height0x2c, m_eDoing0x214, m_Frames0x21c, m_RegionIndex0x1174, life0x117c, mana0x118c, stamina0x1194, staminaMax0x1198, currentRunSpeed0x1270, tempRunSpeed0x1400, fightMode0x15a0, playerIndex0x17e0, deathFrame0x17e4, processState0x1828, hideMode0x1878, life maxima0x18ec/0x18f0 and mana maxima0x18f4/0x18f8. KPlayer deathType0xe4, PK10-punish flag0x20384, team0x25ca8; KPlayerTeam flag0/id4/figure8. Package and independently verify these before relying on them in new code.

DoDeath constants observed in the ELF: `\\script\\tong\\tong.lua`, `ClaimWar_Death_Process`, argument format `d`; `\\script\\global\\pk10_deathpunish.lua`, function `main`, empty argument format. Existing B29 disassembly must remain the authoritative ordering/branch source, including frame setup, partner attacker resolution, source-live callbacks and ledger clear after DeathPunish.

## Resume only after a new human instruction

1. Inspect original audit source and this branch/base; retain E72 reviewed checkpoint and all existing handoffs. Do not deploy or merge this RED snapshot as GREEN.
2. Revalidate the proposed tests/fixture against actual B29/B30 source contracts. In particular, canonical player rows also used as NPC rows, B27's separate victim representation, callback-mutated values and alias rules need careful review. Test counts alone do not prove native semantics.
3. Add reproducible field/constant source evidence and tests; implement the complete caller without default no-op bodies that silently authorize rewards. Run meaningful RED/GREEN and independent JS/source review before any GREEN commit.
4. Full KilledByNpc/PK/callback bodies, trusted runtime/CID/actor hydration, durable all-recipient financial receipts, action/death lifecycle and client positive gameplay remain necessary. This component alone cannot close E09 or the overall goal.

E09 remains OPEN (last recorded zone19/template11/level30, zero actor/no hit grants195EXP+118gold). The approved stop preserves work; it does not mark the full goal complete.
