// MÁY CHỦ tự tính chỉ số nhân vật (bước 1 của việc giành quyền tính sát thương về server).
// Công thức lấy đúng `src/game/rules.js heroStats` + `src/game/itemdb.js equipStats` (phần gốc:
// chỉ số + đồ đang mặc; dòng xanh `d` chưa cộng — bước 2).
//
//   import { tinhChiso } from "./chiso.js";  tinhChiso(hero) -> { str, dex, vit, eng, hpMax, mpMax, stMax, ar, def, dmg, res }
//
// Dữ liệu: char-chiso.json (hằng số engine theo hệ) + do-goc-base.json (trang bị) — sinh bởi
// tools/chuan-hoa/chiso-data.mjs --sinh từ assets/data/char.json + do-goc.json.
import CH from "./char-chiso.json";
import TB from "./do-goc-base.json";
import VANG from "../../assets/data/do-vang.json";
import VD from "./vat-dung.json";

const STR_PER_DMG = 5, DEX_PER_DMG = 5, BARE_HAND = [1, 2];
const O_VANG = ["Weapon", "Weapon", "Cloth", "Ring1", "Necklace", "Shoes", "Sash", "Cap", "Bangle", "Pendant", "Horse"];

export function vangDungO(k, slot) {
  const g = VANG.items[k];
  return g && (O_VANG[g.t] === slot || (g.t === 3 && slot === "Ring2")) ? g : null;
}

// Dòng xanh (`it.d = [[khoá, số], …]`) -> trường chỉ số. Bản sao của `itemdb.js` (STAT_LINE/RES_LINE)
// nhưng chỉ giữ các trường `chiso` dùng; đồng bộ bằng test chiso.mjs (so với itemdb.js).
const LINE_STAT = {
  lifemax_v: "life", manamax_v: "mana", staminamax_v: "stamina", strength_v: "str", dexterity_v: "dex",
  vitality_v: "vit", allres_p: "resAll", attackratingenhance_v: "ar", addphysicsdamage_v: "dmgAdd",
  lifemax_yan_v: "life", manamax_yan_v: "mana",
  addphysicsdamage_p: "dmgPct", energy_v: "eng",
  // Hoàng Kim: 218 giảm sát thương cố định, 237 triệt tiêu %, 219 thời gian chịu đòn, 220 thời gian choáng,
  // 255 sát thương Boss Hoàng Kim, 263 bỏ qua phòng thủ vật lý
  sorbdamage_v: "sorb", sorbdamage_yan_p: "sorbPct", do_hurt_time_v: "hurtTime", stun_time_v: "stunTime",
  add_boss_damage: "bossDmg", anti_physicsres_p: "antiPhysRes",
};
const LINE_RES = {
  poisonres_p: "poison", fireres_p: "fire", coldres_p: "cold", lightingres_p: "light", physicsres_p: "phys",
  poisonres_yan_p: "poison", fireres_yan_p: "fire", coldres_yan_p: "cold", lightingres_yan_p: "light",
};

export function tinhChiso(hero) {
  const s = hero.start || {}, a = hero.attr || {};
  const lvl = Math.max(1, Number(hero.lvl) || 1);
  const ser = Math.max(0, Math.min(4, Number(hero.series) || 0));
  const A = (CH.levelAdd || {})[ser] || (CH.levelAdd || {})[0] || {};
  const f = hero.sex === "f" ? "Female" : "Male";

  // ---- cộng đồ đang mặc (như equipStats: chỉ các trường gốc, không có dòng xanh)
  const B = { str: 0, dex: 0, vit: 0, eng: 0, life: 0, mana: 0, stamina: 0, def: 0, arPct: 0, resAll: 0, wdmg: null, ar: 0, dmgAdd: 0, dmgPct: 0, res: { fire: 0, cold: 0, light: 0, poison: 0, phys: 0 },
    sorb: 0, sorbPct: 0, hurtTime: 0, stunTime: 0, bossDmg: 0, antiPhysRes: 0 };
  for (const [slot, it] of Object.entries(hero.equip || {})) {
    if (!it || !it.k || it.ben === 0) continue;
    const g = TB.items[it.k] || vangDungO(it.k, slot);
    if (!g) continue;
    if (slot === "Weapon" && g.dmg) B.wdmg = g.dmg;
    B.arPct += Number(g.arPct) || 0;
    B.def += Number(g.def) || 0;
    B.stamina += Number(g.stamina) || 0;
    B.life += Number(g.life) || 0;
    B.resAll += Number(g.resAll) || 0;
    // dòng xanh (bỏ qua luật "dòng ẩn theo kích" của client — chênh tối đa vài dòng 2/4/6)
    for (const [k, v] of (it.d || [])) {
      const so = Number(v) || 0;
      if (LINE_STAT[k]) B[LINE_STAT[k]] += so;
      else if (LINE_RES[k]) B.res[LINE_RES[k]] += so;
    }
  }

  // ---- trạng thái vật phẩm đang có hiệu lực (hoàn Đại Lực/Phi Tốc/Trường Mệnh…, Chiến cổ…): K1 — trước đây
  // chỉ client cộng, máy chủ không biết nên trần sát thương không tăng theo. Hạn ở hero.srv.buffHet (ms tuyệt đối).
  const nowMs = Number.isFinite(Number(hero._now)) ? Number(hero._now) : Date.now();
  let lifePct = 0, atkSpd = 0;
  const het = hero.srv && typeof hero.srv.buffHet === "object" && hero.srv.buffHet ? hero.srv.buffHet : {};
  for (const [id, t] of Object.entries(het)) {
    const T = VD.buff[id];
    if (!T || !T.attrs || !(Number(t) > nowMs)) continue;
    for (const [k, v] of Object.entries(T.attrs)) {
      const so = Number(Array.isArray(v) ? v[0] : v) || 0;
      if (k === "lifemax_p") lifePct += so;
      else if (k === "attackspeed_v") atkSpd += so;
      else if (k === "adddefense_v") B.def += so;
      else if (LINE_STAT[k]) B[LINE_STAT[k]] += so;
      else if (LINE_RES[k]) B.res[LINE_RES[k]] += so;
    }
  }

  const str = (Number(s.str) || 0) + (Number(a.str) || 0) + B.str;
  const dex = (Number(s.dex) || 0) + (Number(a.dex) || 0) + B.dex;
  const vit = (Number(s.vit) || 0) + (Number(a.vit) || 0) + B.vit;
  const eng = (Number(s.eng) || 0) + (Number(a.eng) || 0) + B.eng;
  const vitGoc = (Number(s.vit) || 0) + (Number(a.vit) || 0);
  const engGoc = (Number(s.eng) || 0) + (Number(a.eng) || 0);

  const plus = Math.floor((hero.ranged ? dex : str) / (hero.ranged ? DEX_PER_DMG : STR_PER_DMG)) + B.dmgAdd;
  const W = B.wdmg || BARE_HAND;
  const k = 1 + B.dmgPct / 100;
  const n = (x) => Number(x) || 0;

  return {
    lvl, str, dex, vit, eng,
    hpMax: Math.max(1, (hpGoc => lifePct ? Math.floor(hpGoc * (1 + lifePct / 100)) : hpGoc)(Math.floor(vitGoc * n(A.LifePerVitality) + lvl * n(A.LifePerLevel)) + B.vit * n(A.LifePerVitality) + B.life)),
    atkSpd,
    mpMax: Math.max(1, Math.floor(engGoc * n(A.ManaPerEnergy) + lvl * n(A.ManaPerLevel)) + B.eng * n(A.ManaPerEnergy) + B.mana),
    stMax: n(A["Stamina" + f + "Base"]) + (lvl - 1) * n(A["Stamina" + f + "PerLevel"]) + vit * n(A.StaminaPerVitality) + B.stamina,
    ar: Math.max(1, Math.round((dex * 4 - 28) * (1 + B.arPct / 100)) + B.ar),
    def: Math.max(0, Math.floor(dex / 4) + B.def),
    dmg: [Math.floor((W[0] + plus) * k), Math.floor((W[1] + plus) * k)],
    sorb: B.sorb, sorbPct: B.sorbPct, hurtTime: B.hurtTime, stunTime: B.stunTime, bossDmg: B.bossDmg, antiPhysRes: B.antiPhysRes,
    res: {
      fire: n(A.fireres) + B.res.fire + B.resAll, cold: n(A.coldres) + B.res.cold + B.resAll,
      light: n(A.lightingres) + B.res.light + B.resAll, poison: n(A.poisonres) + B.res.poison + B.resAll,
      phys: n(A.physicres) + B.res.phys + B.resAll,
    },
  };
}
