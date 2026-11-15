import {realmPolicy} from './realm-policy.js';

const EXP_SOURCES = new Set(['pve-kill', 'activity-wave', 'daily-quest', 'intro-quest', 'room-receipt', 'pve-va']);
const EQUIPMENT = /^(?:meleeweapon|rangeweapon|armor|helm|boot|belt|cuff|amulet|ring|pendant):\d+$/;

export function applyExpAward(base, multiplier) {
  if (!Number.isSafeInteger(base) || base < 0) throw Error('reward-amount');
  if (multiplier !== 1 && multiplier !== 2) throw Error('reward-multiplier');
  const awarded = base * multiplier;
  if (!Number.isSafeInteger(awarded)) throw Error('reward-overflow');
  return awarded;
}

export function realmExpAward(env, base, source) {
  if (!EXP_SOURCES.has(source)) throw Error('reward-source');
  return applyExpAward(base, realmPolicy(env).expMultiplier);
}

// An independent opportunity, never a clone of the base item or its attributes.
export function additionalGreenDrops(env, draw) {
  const policy = realmPolicy(env);
  if (policy.greenOpportunities === 1) return [];
  return draw().filter(item => EQUIPMENT.test(item?.k) && Array.isArray(item.d) && item.d.length > 0);
}
