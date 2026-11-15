// Cấp hiển thị, nhóm Xa phu và cổng cấp dùng cùng autoLevel với bộ sinh quái.
export function alignZoneLevels(zones, maplist) {
  for (const zone of zones) {
    if (zone.kind !== "chính" && zone.kind !== "phụ") continue;
    const entry = maplist?.maps?.[zone.id];
    const level = entry?.autoLevel || entry?.sourceLevelRange;
    if (!Array.isArray(level) || level.length !== 2 || !level.every(Number.isInteger) || level[0] < 1 || level[1] < level[0]) continue;
    zone.lo = level[0]; zone.hi = level[1];
  }
  return zones;
}
