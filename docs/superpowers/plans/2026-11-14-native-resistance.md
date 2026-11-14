# E09 B8 — Native resistance stage

Continue full E09 authority plan, not a replacement for its executor/death/client gates. Prior goal turn made progress: E55 committed as e23bdb4 with browser/runtime evidence. Current kill-only probe remains a release blocker; do not deploy or activate incomplete combat.

## Proven input and intended interface

Offline server1 jx_linux_y ELF/DWARF confirms KNpc::CalcCurRes at0x8090320,51bytes, SHA256217d4c78b0b2feb80a04d4de6fcf882accdd49b80f2ffa1770110c0f7683d358. CalcDamage at0x809e790,2693bytes, SHA25642aa32f6e00d4efe09ffc696abdc46f750c06ba7152b1f7e9b61fb4447f06caa selects physics/fire/cold/light/poison with native enum order0..4, magic5 has zero resistance, return6 reads CurrentReturnResist. This stage implements this selection/calculation only; shields, damage random range, absorption/reflection and HP effects remain next stages.

For five ordinary types: current=max(wrap(yin-attackerAntiCurrent),yan); cap=wrap(maximum-attackerAntiMaximum); if current>cap, compressed=wrap(cap+trunc(wrap(wrap(95-cap)*wrap(current-cap))/400)), else current. Caller caps only above95. Negative resistance remains negative. Do not apply a floating ratio, clamp to0, or cap before signed32 arithmetic.

Pure JS interface nativeCurResistance(current,maximum), plus nativeDamageResistance(type,target,anti). target.current/minimum/maximum arrays each contain5 server-derived int32 values in native damage enum order (Yin/Yan/Max). anti.current/maximum arrays contain5 nCurrentData values from native m_cAntiRes/m_cAntiMaxResP. Return type reads target.returned. Require exact arrays/int32 and reject unsupported types; no client or public action integration here.

## Execution

1. Write JS regression tests and Python source/evidence/oracle tests; validate RED and commit separately.
2. Extract pinned function bytes/full CalcDamage disassembly, actual jump table, DWARF parameters/enum/member offsets/anti-array element layout. Reject engine mismatch, midread change, stale output and output paths outside worktree.
3. Implement source-proven pure math and validate against independent signed-integer Python oracle, boundary/randomized cases and every damage type. No native executable is run.
4. Independent JS/Python review, regress hit/action/owner/runtime gates and unchanged E09 financial probe. Check generated evidence; write handoff, commit GREEN. Do not mark E09 or overall goal complete.
