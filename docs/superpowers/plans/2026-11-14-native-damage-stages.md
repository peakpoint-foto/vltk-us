# E09 B9 — Raw damage and shield stages

Continue the full authority objective, baseline dc12343. Prior B8 is verified progress, not E09 closure. No deploy/activation/native execution.

Use already pinned CalcDamage evidence plus directly pinned g_Random(unsigned) at0x8220470,44bytes,SHA2562ca23b104a6a32ba89a2c184d4f3ab2772c211375876626580b16a902151e50f. Its bound0 returns0 without advancing RNG. Otherwise native raw damage uses an exclusive upper bound based on signed32 max-min (negative branch negates and uses max as base); gate on wrapped min+max>0 and rolled damage>0.

Implement four internal pure stages, not a complete executor: nativeRollDamage, nativeStaticShield, nativeDynamicShield, nativeResistedDamage. Preserve signed32 wraps, quotient truncation, exclusive draws and invalid-input rejection. Static shield positive/raw<shield covers entirely; equality breaks shield with0damage. On break consumer must remove native state effects before obtaining dynamic shield stats. Therefore do not combine static/dynamic using a stale stats snapshot. Native resistance was selected before static break.

Dynamic allocation only if shield>0, parameter totalDamage>0: trunc(imul(shield,(wrapped min+max)>>1)/totalDamage); subtract wrapped allocation, clamp to1 only on this branch. Shield value itself is not decremented here. No allocation or floor for inactive branch. After shields, resistance multiplies wrapped100-resistance; damage>20million divides damage by100 first then multiplies, otherwise multiplies32 first then divides100. Negative/overflow results remain native values for later effects.

TDD RED JS/Python tests and commit; implement source-proof/extractor/stages; oracle against independent Python integers; review JS/Python; regress B7/B8/action/owner/runtime and E09 probe. Record exact open gates: native entry eligibility, reflection, damage reduction/absorption/mana/HP/death side effects, valid skill/resource/range/clock executor, cross-store rewards and client reconciliation. Do not claim four pure helpers close E09.
