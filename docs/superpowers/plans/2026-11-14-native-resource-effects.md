# E09 B10 — Reflection, PvP rate, mana and life stages

Baseline5f64a43. Prior B9 was concrete progress, not closure of E09. Preserve the full actor/skill/AI/death/reward/client migration gates; no deployment or activation.

Use full pinned CalcDamage B9 evidence. Read KNpc/KNpcSet DWARF to bind reflection/current HP/mana/max/sorption fields and NpcSet.m_nPKDamageRate. No guessed magic attribute formulas. Write strict JS/Python RED tests, commit, then implement pure helpers and source-layout extractor.

Order: reflection is selected before PvP scaling/resources; bStateHurt=0 selects melee/range even for poison, nonzero stateHurt selects poison only for damage_type4, otherwise zero. Return damage type6 never reflects. Amount=wrap(trunc(imul(damage,percent)/100)+flat). Caller must still validate attacker/context and execute the returned type6 damage through native entry gates, not directly subtract HP.

PvP scale applies only if both actor kinds are1/2. Resource stage: poison2mana (poison type and nonzero attr) subtracts mana and clamps to native max; it does not reduce HP damage. Positive damage sorption uses max(Yin,Yan) and divisor1000. Mana shield positive attr subtracts its percentage from mana; only if remaining mana>=0 does it reduce HP damage. Insufficient mana becomes0 without a partial HP reduction. Then subtract wrapped damage from life. Positive remaining damage adds Damage2Mana and clamps mana with native branch order. Preserve overflow and negative values; stage API uses int32.

Low-life autocast crossing is computed before later callbacks/final death test. Provide separate pure trigger and final-life check; do not combine across callbacks that can alter HP/stats. Native final-life branch calls KilledByNpc only for life<=0 before final upper cap. Contribution AddDamage/PK owner attribution, AutoCast, DoHurt, KilledByNpc effects and their RNG order remain future required work, not approximated here.

Validate against independent integer Python oracle and source pins/layouts. Delegate independent JS/Python review, regress native modules/action/owner/runtime and E09 financial probe, document and commit GREEN. All helpers remain internal/unintegrated, E09 still OPEN.
