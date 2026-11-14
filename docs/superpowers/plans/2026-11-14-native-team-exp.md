# E09 B17 — native team AddExp flow and map coordinates

Baseline5688f37. Preserve full online/economy goal and no-production-deploy scope. Source AddExp1538bytes, KTeam Release64bytes, GetLeadExpShare25bytes, Map2Mps137bytes. Bind B16 level_add leadership share by NPC series. Do not substitute loot or CalcExp radius/context for this function.

Implement Map2Mps signed32 grid/region/fixed1024 offset conversion and distance signed32; eligibility same subworld and squared distance<=1048576, including native negative-overflow branch. Snapshot coordinates/regions are owned source inputs, not request fields. Keep original geometry/ID/CID/generation validation as activation gate; pure native arithmetic does not certify fair range.

Implement cloned team-flow generator: negative EXP returns; nonteam and count1 call receiver AddSelfExp including0. Team captain+7member eligibility flags and signed32 level sum are captured before callbacks; memberCount causes source early termination. Native member empty is-1. More than1: floor100sqrt(count), capped60percent nonkiller vs(100+count)percent attacker (player index), signed32 multiply/divide and minimum1. Captain receives first if flagged, then AddLeadExp with current receiver series/level and current captain, then flagged member slots read current team/member/level after each callback. Frozen sum/count/flags remain frozen; do not precompute all grants.

LeadEXP numerator=(sum-currentReceiverLevel)*raw*(100+15count)*seriesLeadShare, every product wraps32; divide by wrap32(sum*10000). Fail closed on x86 division trap rather than silently reset/skip. Leadership callback may receive0/negative source amount. Full AddLeadExp/inner AddSelfExp/skill/partner bodies and transactional persistence remain future executor gates.

TDD RED/GREEN checkpoints, standalone pinned source supplement with layout/constant evidence, independent Python full-flow/map/oracle tests including mutable callback cases, independent JS/Python review. Native/action/owner/runtime regressions plus E09 still-open probe; document source limits, no activation/deploy, commit phase.
