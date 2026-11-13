export function hurtFrames(base, yin, yan, bonus) {
  const resist = Math.max(yin || 0, yan || 0) - (bonus || 0);
  if (!(base > 0) || resist >= 100) return 0;
  return Math.max(1, Math.trunc(base * (100 - resist) / 100));
}

export function stunFrames(base, hitPct, resist, bonus) {
  const effective = (resist || 0) - (bonus || 0);
  if (effective > 74) return Math.trunc(base * hitPct / 400);
  return Math.trunc(Math.trunc(base * hitPct / 100) * (100 - effective) / 100);
}
