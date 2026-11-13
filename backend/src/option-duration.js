export function applyRoomControl(target, profile, attacker, attack, now = Date.now(), random = Math.random) {
  if (!profile) return;
  const {hurtFrame, hurtChance, hurtResistYin, hurtResistYan, stunResist} = profile;
  const hurtResist = Math.max(hurtResistYin || 0, hurtResistYan || 0) - (attacker?.hurtTime || 0);
  if (hurtFrame > 0 && hurtResist < 100 && !(target.hurtUntil > now) &&
      random() * 100 < hurtChance && random() >= .5) {
    const frames = Math.max(1, Math.trunc(hurtFrame * (100 - hurtResist) / 100));
    target.hurtUntil = now + frames * 1000 / 18;
    target.hurtFrames = frames;
  }
  if (attack?.stunFrames > 0 && !(target.stunUntil > now) && random() * 100 < attack.stunChance) {
    const effective = (stunResist || 0) - (attacker?.stunTime || 0);
    const frames = effective > 74 ? Math.trunc(attack.stunFrames / 4)
      : Math.trunc(attack.stunFrames * (100 - effective) / 100);
    if (frames > 0) {
      target.stunUntil = now + frames * 1000 / 18;
      target.stunFrames = frames;
    }
  }
}
