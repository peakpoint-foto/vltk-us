// Giữ lựa chọn chiến đấu khi Võ sư thay quyền pháp cũ bằng chiêu chính tông.
export function doiOQuyenPhap(hero, oldId, newId) {
  const swap = (obj, key) => { if (obj && Number(obj[key]) === oldId) obj[key] = newId; };
  swap(hero.oChieu, "trai"); swap(hero.oChieu, "phai");
  for (const slot of Array.isArray(hero.nhanh) ? hero.nhanh : []) swap(slot, "s");
  const attack = hero.auto?.danh, pk = hero.auto?.pk;
  swap(attack, "chieu"); swap(attack?.noi, "id"); swap(pk, "chieu");
}
