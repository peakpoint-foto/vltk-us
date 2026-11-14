# E09 B12 — Native contribution distribution weights

Baseline97dfb10. B11 is progress; full goal and E09 remain open, no deploy/activation. Reading CalcExp and GetDistributeInfo shows separate EXP and loot-weight paths. This phase implements complete GetDistributeInfo integer planning first; CalcExp float32/x87 and KPlayer::AddExp are still required afterward.

Pin actual GetDistributeInfo0x80b2b80/1072bytes/SHA4c5b57cae120b8894ad742f745c34d361f31b6050402c3786a06ea35508372e5 and224byte output layout: three72byte groups of8(player,weight) pairs/count/teamID, plus totalWeight/totalRecipients. Reuse B11 ledger/team proof; pin CalcExp source for the next gate without claiming it ported.

Server-only snapshots provide current players/team and native squared distance to actor. Eligible distance0..1048575 inclusive. Teamed owner with nonnegative teamID collects eligible captain then7members; absent positive-ID snapshot must fail rather than silently lose rights. Snapshots bounded by27players/3teams, unique IDs and at most8unique members/team. No client distances, team or indices authorize rewards.

Plan keeps native slot-anchored group teamID writes and lookup order, signed32 products/sums and truncation. Team common=trunc(imul(wrap(100-bonus),damage)/100); extra=trunc(imul(bonus,damage)/100). Each recipient gets trunc(common/count), plus extra for original owner when bonus!=0. Original owner with bonus0 gets trunc(damage/count) directly (important overflow difference). Ignore nonpositive shares; do not redistribute integer remainders or absent owner's bonus. Solo weight uses trunc(imul(damage,100)/100), preserving native overflow. Merge team members in first matching team group; solo groups retain one distinct player. Preserve native total counters.

TDD RED/commit then immutable planner/source extractor with DWARF/functions/guard checks, independent integer oracle and JS/Python review. Regres B11/resources/damage/action/owner/runtime/E09 probe. Document/commit GREEN. This is a weight plan, not an item grant, drop winner, death certificate or final EXP allocation; all authority/atomic reward/client gates remain required.
