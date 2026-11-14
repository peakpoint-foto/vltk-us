# Full CalcDamage draft composition plan

**Goal:** Compose source-exact damage/shields/reflection/resources/contribution/RNG and ordered native callback requests on one owned combat scene, so future durable actions do not infer a kill from a bare damage number.

**Spec:** Full authority plan B/C; B7–B11 source components and B27 full EXP composition. No public execution, financial writer, production deployment or E09 closure from this draft evaluator.

- [x] Pin full CalcDamage/AddDamage and new entry/attribution/counter/last-attacker/hurt-argument fields, including runtime shield-effect vector provenance, using a read-only extractor and regenerate/check artifact.
- [x] RED: behavioral tests for entry/RNG order, covered/broken shields and live effect callbacks, recursive reflection before parent resources, contribution owner/overkill/partners, PvP counter, mana effects, low-life/hurt/death callbacks, callback failures and context/alias/ACK guards. Commit failing checkpoint.
- [x] Implement `nativeDamageSteps`, `nativeDamageFlow`, `evaluateNativeDamage` in `backend/src/pve-native-damage-flow.js`. Reuse existing math, source contribution resolution and global RNG. Keep native live reads around callbacks; reflection runs the complete child path with type6. Callback bodies remain explicit staged operations, never assumed successful no-ops.
- [x] GREEN: behavioral tests plus independent whole-flow reference/numeric/source regressions, review, detailed limits and phase report image; commit.

Scene contains bounded owned `npcs,players,teams,shieldSkills,maxNpc,rngSeed,pvpRate`. Each NPC has stable native slot/index and web generation, all typed damage/resource/resistance/shield/effect fields and an existing three-slot contribution ledger; partner pointers reference canonical owned player rows. Attack is a typed owned request with `target,attacker,minimum,maximum,type,isMelee,totalDamage,realDamage,doHurt,stateHurt` (the two optional pointer projections are null or `{value:int32}`). Clone scene/request together. Freeze parameter identity/header semantics across callbacks, while source pointer contents/live stats remain typed and reread. Return detached scene/request and native boolean return value; that value is not a death certificate.

Required integration remains: actual trusted callbacks, owned server stats/runtime/skills and combat admission, B25 atomic actor/contribution/RNG/ACK persistence, KilledByNpc orchestration including B27 awards, all-recipient economic receipts, client migration and full positive gameplay.
