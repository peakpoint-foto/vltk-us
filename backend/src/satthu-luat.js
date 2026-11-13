// Luật SÁT THỦ (G4) dùng chung: tra bậc theo cấp, boss theo số hiệu, máu nền để máy chủ kiểm kill.
// Dữ liệu: backend/src/sat-thu.json (bản sao chỉ-đọc của assets/data/sat-thu.json, sinh bằng script).
import SAT from "./sat-thu.json";
import { mauQuai } from "./mobhp.js";

export const BOSS = SAT.boss || {};
export const BAC = SAT.bac || [];
export const ROI = SAT.roi || {};

export const bossCua = (id) => {
  const b = BOSS[String(Number(id) | 0)];
  return b ? { id: Number(id) | 0, ...b } : null;
};
export const bacCua = (lvl) => BAC.find((b) => lvl >= b.lo && lvl <= b.hi) || null;

// máu nền máy chủ dùng để kiểm sát thương (cùng nguồn mob-hp.json với quái thường)
export const mauNen = (boss) => (boss ? mauQuai(boss.tpl, 0, boss.lv) : 0);

// boss của nhiệm vụ đang nhận (null nếu không có). nhip dùng để nhận diện kill hợp lệ.
export const bossDangLam = (hero) => {
  const st = hero && hero.satThu;
  if (!st || !Number(st.nv)) return null;
  const b = bossCua(st.nv);
  return b ? { id: Number(st.nv) | 0, ...b, mau: mauNen(b) } : null;
};
