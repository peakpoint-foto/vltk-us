// Đối chiếu ELF server1: gGenRandomItem 0x08094c85–0x08094d18.
// Một vé [0,RandRange) chọn tối đa một dòng, phần dư không rơi.
import SOURCE from "./drops-source.json";
const ITEM_KEYS = new Set(SOURCE.itemKeys);

// Giữ nguyên trọng số của dòng chưa có định nghĩa client: không bốc lại,
// không chuẩn hóa xác suất và không tạo vật phẩm vô hình trên đất.
export function dropItemKey(genre, detail, particular) {
  const key = genre === 6 && detail === 1 ? `ms:${particular}` : genre === 4 ? `qk:${detail}` : null;
  return ITEM_KEYS.has(key) ? key : null;
}

export function selectDropRow(table, ticket) {
  if (!Number.isInteger(ticket) || ticket < 0 || ticket >= Number(table.main.RandRange)) return null;
  let sum = 0;
  for (const row of table.rows) {
    const weight = row ? row[3] : 0;
    if (ticket >= sum && ticket < sum + weight) return row;
    sum += weight;
  }
  return null;
}

// null: chưa có nguồn cho quái/bãi; []: có nguồn nhưng không trúng món.
export function normalDropRows(zone, mob, random = Math.random) {
  const link = SOURCE.maps[String(zone)]?.[String(mob)];
  const table = link && SOURCE.tables[link.file];
  if (!table) return null;
  const rows = [];
  for (let i = 0; i < link.rolls; i++) {
    const row = selectDropRow(table, Math.floor(random() * Number(table.main.RandRange)));
    if (row) rows.push(row);
  }
  return rows;
}

// DeathPunish 0x8098223: MoneyRate > Random(100) chọn tiền thay cho đồ.
// LoseMoney 0x809779d: trunc(trunc(EXP*MoneyScale/100)*globalMoneyRate/100).
function dropRewards(zone, mob, level, series, random, elite) {
  if (!SOURCE.maps[String(zone)]?.[String(mob)]) return null;
  const link = elite ? SOURCE.elites[String(zone)] : SOURCE.maps[String(zone)][String(mob)];
  const table = link && SOURCE.tables[link.file];
  if (!table) return null;
  const indices = SOURCE.experience.mobs[String(mob)];
  const se = Math.min(Math.max(0, Math.trunc(Number(series) || 0)), indices.length - 1);
  const values = SOURCE.experience.pool[indices[se]];
  const lv = Math.min(Math.max(1, Math.trunc(Number(level) || 1)), SOURCE.experience.maxLevel);
  // KNpc::Load: m_CurrentExperience đã nhân global ExpRate trước khi rơi tiền.
  const exp = Math.trunc(values[lv - 1] * SOURCE.expRate / 100);
  const amount = Math.max(0, Math.trunc(Math.trunc(exp * Number(table.main.MoneyScale) / 100) * SOURCE.moneyRate / 100));
  const result = { rows: [], money: 0 };
  for (let i = 0; i < link.rolls; i++) {
    if (Math.floor(random() * 100) < Number(table.main.MoneyRate)) result.money += amount;
    else {
      const row = selectDropRow(table, Math.floor(random() * Number(table.main.RandRange)));
      if (row) result.rows.push(row);
    }
  }
  return result;
}

export function normalDropRewards(zone, mob, level, series, random = Math.random) {
  return dropRewards(zone, mob, level, series, random, false);
}

export function eliteDropRewards(zone, mob, level, series, random = Math.random) {
  return dropRewards(zone, mob, level, series, random, true);
}

// Preserve the native money gate and unused probability mass. The extra
// opportunity emits equipment candidates only; it never awards extra money.
export function equipmentOnlyRows(zone, mob, random = Math.random, elite = false) {
  if (!SOURCE.maps[String(zone)]?.[String(mob)]) return null;
  const link = elite ? SOURCE.elites[String(zone)] : SOURCE.maps[String(zone)][String(mob)];
  const table = link && SOURCE.tables[link.file];
  if (!table) return null;
  const rows = [];
  for (let i = 0; i < link.rolls; i++) {
    if (Math.floor(random() * 100) < Number(table.main.MoneyRate)) continue;
    const row = selectDropRow(table, Math.floor(random() * Number(table.main.RandRange)));
    if (row?.[0] === 0) rows.push(row);
  }
  return rows;
}
