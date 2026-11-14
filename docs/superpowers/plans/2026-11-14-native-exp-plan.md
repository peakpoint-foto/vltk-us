# E09 B13 — CalcExp recipient and explicit x87 profile

Baseline340d503. B12 is progress, not E09 closure. Port CalcExp call planning separately from loot weights; no deployment, activation or native executable run.

Source CalcExp chooses nearest in-range team captain/member (captain first on ties, then ordered7members, strict distance improvement). Solo also requires distance0..1048575. Each of3 contribution slots produces a separate KPlayer::AddExp call; do not aggregate repeated recipient calls. Return owner follows highest positive contribution among eligible calls, strict greater ties preserve earlier slot. MaxLife=max(Yin,Yan)<=0 returns0/no calls.

Source arithmetic: FILD int32 experience/damage/maxHP, FDIVP under current x87 control word, FSTP binary32 ratio, reload, FMULP under original control word, temporary CW high byte0x0c for truncating FISTP int32 then restore. Implement exact rational/BigInt quantization for x87 precision24/53/64 and all4round modes. Required explicit16bit controlWord, all exception masks set, reserved PC rejected; no implicit default runtime profile. FISTP masked overflow returns integer indefinite INT_MIN. Do not replace with a JS double multiply or assume original CW was observed as037f. Runtime profile verification remains a release gate.

Use official Intel SDM Vol1 sections8.1.5/8.2.1 for PC/RC and integer indefinite, and pinned engine bytes/DWARF for actual instruction order. Native runtime CW itself is not proven by file extraction. Expose nativeExpShare and immutable nativeExpPlan only; output is raw call arguments, not granted player EXP. KPlayer::AddExp/AddSelfExp and full actor/death/resource/reward/client authority remain required afterward.

TDD RED commit, source extractor pins new NPC experience/level fields and AddExp function metadata, independent Fraction oracle across12PC/RCprofiles plus receiver cases, JS/Python review and native/action/owner/runtime/E09 regressions. Reuse bounded party snapshot validation from B12 without reusing loot proximity/share semantics. Handoff/GREEN commit; leave goal active.
