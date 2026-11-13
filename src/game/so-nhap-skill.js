// Chiêu phổ thông do Võ sư trao, độc lập danh sách chiêu môn phái.
export const SO_NHAP_SKILLS = [445, 446, 447, 448, 449, 534, 535, 536, 537, 538];
export function soNhapSkills(hero, db) {
  return SO_NHAP_SKILLS.filter((id) => db[id] && Number(hero.skills?.[id]) > 0);
}
