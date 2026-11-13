// Máu quái theo bảng PC (assets/data/mobstats.json → backend/src/mob-hp.json).
// Dùng cho /api/nhip (kill PvE) và quái chung (qcSinh) — một chỗ duy nhất để máy chủ biết "con này bao nhiêu máu".
import MOB from "./mob-hp.json";
export const quaiDaBiet = mobId => Object.hasOwn(MOB.mobs || {},String(mobId));

export const mauQuai = (mobId, series, lvl) => {
  const m = (MOB.mobs || {})[String(mobId)];
  const L = Math.min(Math.max(1, Number(lvl) || 1), MOB.maxLevel || 200);
  if (!m || !m.life || !m.life.length) return Math.max(1, L * 50);   // quái lạ: mức ước lượng
  const se = Math.min(Math.max(0, Number(series) || 0), m.life.length - 1);
  const ix = m.life[se] ?? m.life[0];
  const pool = (MOB.pool || {})[String(ix)];
  if (!pool) return Math.max(1, L * 50);
  return Math.max(1, Number(pool[L - 1]) || Number(pool[pool.length - 1]) || 1);
};
