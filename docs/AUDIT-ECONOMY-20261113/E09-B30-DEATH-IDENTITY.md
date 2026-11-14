# E09 / B30 — Canonical death identity adapters

2026-11-14, branch `audit/online-economy-replay`. Internal adapters only; no public caller, reward writer or production deployment.

![Verification report, not gameplay](B30-REPORT.png)

## Implemented behavior

`backend/src/pve-native-death-identity.js` implements full `KNpc::Translate` result projection and DoDeath's initial attacker-owner resolution from B29's pinned source. Native engine SHA256 remains `0d819ed0b8f96a7e471ce1ef6d05a4513d7b2a31145abced76443105d230d900`. No native code executed.

| Case | Translate result | DoDeath attacker adapter |
| --- | --- | --- |
| Player | native m_Index, player ID | original argument slot |
| Other kind | native m_Index, player sentinel-1 | original argument slot |
| Partner with no pointer/owner | native m_Index, sentinel-1 | original argument slot |
| Partner with canonical owner | owner's NPC slot and player ID | owner's NPC slot |
| Inactive owner with NPC slot0 | slot0, real owner ID | slot0 |

Both death adapters resolve a kind2 partner owner regardless of partner type, as source does. This intentionally differs from CalcDamage contribution attribution's type1 filter. The integration test runs a lethal B28 draft attack by a type0 partner: its contribution ledger remains empty, while the death callback resolves the actual owner. It does not backfill damage credit or award EXP.

Translate's nonpartner output uses the native m_Index field. DoDeath preserves the original memory-slot argument instead. They differ when nativeIndex0 is represented explicitly. DoDeath's resolution-only adapter preserves nonpositive arguments as source does; this is **not** permission to dereference negative slots later. Actual subsequent lookups must require owned context.

The scene contract requires explicit MAX_NPC, bounded dense rows, valid native words/lifetime tokens, unique IDs, reciprocal player/NPC ownership and canonical partner player pointers. Foreign copies, duplicate IDs and simultaneous slot claims reject. Accessors are rejected before reading them, and inputs remain unchanged. This checks in-memory context consistency; it does not authenticate CID, establish historical generation ownership, detect reuse across snapshots or hydrate trusted runtime data. Lifetime generation is a positive token here; B28's enclosing action binder and future durable identity checks must enforce continuity.

## Verification

- RED `57fcb3b`:0PASS/8FAIL because implementation was absent.
- GREEN:9 new JS groups, including160 exhaustive identity combinations and the B28 lethal-callback integration. Existing B28 suite17groups passes:26 JS groups total.
- New module coverage:100% lines/functions,96.49% branches.
- B29 source suite:4 Python tests pass against exact native artifact and guarded output paths.
- Independent JS review approved source semantics/guards; final integration test reviewed separately. No typecheck/lint or actual online gameplay claim.

```powershell
node --import ./backend/test/register.mjs --test --experimental-test-coverage --test-coverage-include=backend/src/pve-native-death-identity.js backend/test/pve-native-death-identity.mjs
node --import ./backend/test/register.mjs backend/test/pve-native-damage-flow.mjs
python backend/test/native-pve-death-chain.py
node --import ./backend/test/register.mjs backend/test/e09-economy-probe.mjs
```

## Remaining work

Fresh E09 probe remains OPEN: zone19/tpl11/hero30, zero actors/no hit evidence grants195EXP+118gold; zone319/tpl588/hero200 NOT_REPRODUCED. Exit0 means probe execution, not closure. No game code imports these adapters yet.

Join them inside actual KilledByNpc/PK/DoDeath orchestration, preserving early revive, translation output slots, live death autocast, B27 CalcExp, DeathPunish and ledger clear order from B29. Actual callback/script/effect bodies, trusted stats/skills/runtime/ownership hydration, durable HP/contribution/RNG/ACK, exactly-once all-recipient economics and positive client migration remain open. Do not use owner projection alone to authorize a payout or narrow the full goal to this adapter.
