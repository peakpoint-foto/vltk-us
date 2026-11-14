# Private farm density implementation plan

Goal: keep a compact pool around a moving player while retaining server actor identity, wounded HP and native level/series/drop provenance. Continue the authorized map work; no quest expansion or feature activation.

Architecture: extract the existing bounded placement planner into private-farm-density.js. Plan atomic retire+spawn only for ordinary actors farther than1240 isometric units (twice the620 spawn radius), outside the exact padded render viewport. Never relocate elite/boss, selected target, attacking or aggro actors. Request a move only after finding its valid replacement spot; no retire-only emptying. Reuse existing server command semantics, not a new spawn identity or damage model. Lifecycle entry/refill/tick all use the same planner; absent opt-in controller remains unchanged.

Files: create src/game/private-farm-density.js and backend/test/private-farm-density.mjs; modify private-farm-lifecycle.js to consume the planner and tools/chay-tat-ca-test.mjs to list its test. Server schema and reward logic remain unchanged. New browser tool exercises real main/Worker/D1/DO via isolated local fixtures and writes fresh density images.

- [x] RED: pure placement boundaries/protected actors/blocked map, then real store+view+lifecycle movement with wounded normal, elite and earned boss; assert no RNG/generation/budget/death/source changes. Lost committed response must replay the same density packet.
- [x] GREEN: implement bounded planner and lifecycle integration; same tests pass.
- [x] Review: request existing JavaScript reviewer; resolve applicable findings.
- [x] Verify: full available runner, local browser movement/reward/pickup, Worker dry-run. Missing historical scripts remain distinct from pass.
- [x] Commit code and detailed handoff with manifest and fresh local screenshots. No branch deploy, candidate merge or PRIVATE_FARM_V2 activation; session final owns staging rollout.

Remaining release gates are unchanged: full paid/effect/resource producers, authoritative geometry/travel/cadence, UI/capability bootstrap, reconnect/multitab/death/revive and candidate/edge regression. This phase alone cannot prove the whole goal complete.

Browser evidence changed the cutoff: the walkable component of compact map145 has no reachable point2820–3000 from the fixture actor. The legacy2700 policy therefore cannot maintain this compact pool. Use1240 (twice the620 spawn radius), plus the exact padded viewport rectangle captured by World.draw; visible actors remain fixed. Protect both authoritative and current rendered positions during interpolation. Update tests for1400-distance relocation,1240 boundary and a far actor inside the viewport. This supersedes the2700 choice above. No map/source/drop schema changes.

Verified code d2e18a626863b0f7da331512c037c7a18e2e8361:97available/46missing/0failed; helper coverage100%line/97.67%branch/100%function; browser actual clickGround walk and17moves, woundedHP/source retained, reward/pickup/replay; builddryrun5065.09KiB/gzip642.57KiB exit0. Reviewer approved revised1240/viewport policy. Fresh local images and handoff/manifest committed separately after code checkpoint; no candidate/deployment/activation.
