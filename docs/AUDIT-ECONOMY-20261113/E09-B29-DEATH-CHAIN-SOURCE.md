# E09 / B29 — Death-chain source audit

2026-11-14; branch `audit/online-economy-replay`. Source evidence only: no gameplay change, no callback implementation, no financial writer, no deployment. The full goal remains active.

![Source-audit report, not gameplay](B29-REPORT.png)

## Result that changes the integration design

For the eligible normal-victim/player-attacker path, DoDeath runs death AutoCast **before** live CalcExp, then DeathPunish **before** clearing the contribution ledger. An HP-crossing observation alone is therefore too early to freeze the complete financial plan. Preserve the live callback-dependent context through those stages. B25 is still an observation, not financial authorization.

Source is conditional: normal-victim and valid player-attacker branches gate CalcExp; victim kinds1/2 bypass that calculation. KilledByNpc first offers player auto-revive, which can return before setting HP0 or entering DoDeath. Translate resolves victim/attacker identity before PK calculations. DoDeath separately resolves a partner attacker to its player's NPC slot, then applies region/doing gates. Do not copy the damage-contribution partner type check as an assumed identical rule here.

DeathPunish depends on script callbacks, team checks, money/item loss and player-death branches. OnDeathProcess includes revive, partner, event and script calls. Recording these callees does not implement or prove their bodies. Source-linear callsite assertions establish named landmarks and tested branch gates, not an exhaustive control-flow proof for all paths.

## Reproducible evidence

Server1 ELF SHA256 `0d819ed0b8f96a7e471ce1ef6d05a4513d7b2a31145abced76443105d230d900`; never executed or modified.

| Function | Address | Bytes | SHA256 |
| --- | --- | --- | --- |
| KilledByNpc(int) | 0x809e460 | 805 | 03d35745e00407147c2cb9c893ed7d88b08fd220147ac66c24c84fec4c57841d |
| DoDeath(int,int) | 0x809def0 | 1392 | 858d505d8cacec57a17c5ec095de7f4b55fae1266a0263be5b6a13ea634ea141 |
| DeathPunish(int,int,int) | 0x8098140 | 2282 | 9e63a657935635dce5c40c8c9f8db8ad25e2f0b291c290b3c7b0e93be0bff96a |
| OnDeathProcess() | 0x809dad0 | 968 | a0b49af5fd1de396c36ff0aea81c12eec6f2ec2f1b21b1bb4d9e8473e5da1974 |
| Translate(int*,int*) | 0x8090720 | 120 | a4bae2973052fb3347ae284e447edb71534a1dda48137b6320642235a960df3a |

`tools/audit/native_pve_death_chain.py` verifies full code-byte coverage, symbol/address/size/hash, DWARF argument order, engine before/after, and the audited B28 dependency hash. In particular DeathPunish arguments are `(this,nMode,nBelongPlayer,nAttacker)`; DoDeath has two explicit arguments, not one.

Artifact `native-death-chain-evidence.json` SHA256 `86fefdaa89845b3bb6881dc04f1f38d9bb8f78ab49d904a75b13e3de2aac9b7d`. Runtime context and callback-body implementation flags are explicitly false.

## Validation

RED checkpoint `3b926b9`: source test cannot load the missing extractor. GREEN:4 Python tests pass for exact artifact reproduction/parameters, named normal-death ordering and gates, revive/translation/partner landmarks, changed engine/stale-output preservation/output scope. Generate then `--check` match. Independent Python/source review approved; no findings. No JS/runtime/browser coverage claim: no game code changed.

```powershell
python backend/test/native-pve-death-chain.py
python tools/audit/native_pve_death_chain.py --engine 'E:\ALL JX\NEWEST\server clone\server1\jx_linux_y' --check
node --import ./backend/test/register.mjs backend/test/e09-economy-probe.mjs
```

Fresh E09 probe remains OPEN: zone19/tpl11/hero30 gets195EXP+118gold with zero actors/no hit evidence. Zone319/tpl588/hero200 is NOT_REPRODUCED. Exit0 is diagnostic execution, not remediation.

## Next implementation requirements

Implement KilledByNpc/DoDeath/Translate/PK/DeathPunish/OnDeathProcess and their actual dependencies with typed reply contracts and staged effects, preserving current source reads at each callback. Join B27 at CalcExp and retain the contribution ledger through DeathPunish, then clear it in source order. Separate static spawn/catalog identity from live derived stats and callback effects; do not force live effects to match unchanged catalog HP/position just to pass preview validation.

After actual combat admission and trusted context hydration are ready, commit actor HP/contribution/global RNG/action ACK and consume each life exactly once with all-recipient economic outputs/receipts. Include revive cancellation, scripts that alter contributors/stats, partner ownership changes, lost ACK/restart, CAS retries and write failure tests. Full client online combat/loot and remaining economy audits remain required. No authority-plan B/C/D gate is closed by this evidence.
