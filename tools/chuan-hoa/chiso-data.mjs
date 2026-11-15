// Chép dữ liệu chỉ số sang backend để MÁY CHỦ tự tính chỉ số nhân vật (bước 1 của #2).
//   node tools/chuan-hoa/chiso-data.mjs --sinh
// Ghi: backend/src/attr-chiso.json  (hằng số engine: LifePerVitality, StaminaMaleBase…)
//      backend/src/char-chiso.json  (levelAdd theo hệ: str/dex/vit/eng mỗi cấp)
//      backend/src/do-goc-base.json (trang bị: base + dmg + arPct + cl/lv, đủ để cộng chỉ số)
//      backend/src/mob-hp.json      (máu quái theo cấp: pool mobstats + chỉ số pool của từng quái/hệ)
//                                    -> /api/nhip dùng để biết "con quái này bao nhiêu máu" (server quyết).
import fs from "node:fs";
import path from "node:path";
import { docJson, CO, WEB, NGAY } from "./lib.mjs";

const A = docJson("assets/data/attr.json");
const CH = docJson("assets/data/char.json");
const G = docJson("assets/data/do-goc.json");
const MS = docJson("assets/data/mobstats.json");

// hằng số engine cần cho công thức (rules.js heroStats)
const KHOA = ["LifePerVitality", "LifePerLevel", "ManaPerEnergy", "ManaPerLevel", "StaminaMaleBase", "StaminaMalePerLevel",
  "StaminaFemaleBase", "StaminaFemalePerLevel", "StaminaPerVitality", "fireres", "coldres", "lightingres", "poisonres", "physicres"];
const ATTR = {};
for (const k of KHOA) if (A[k] != null) ATTR[k] = A[k];

const CHAR = { levelAdd: CH.levelAdd || {}, series: (CH.series || []).map((s) => (typeof s === "object" ? s.n || s.name || "" : s)) };

const TB = {};
for (const [k, x] of Object.entries(G.items || {})) {
  const base = {};
  for (const [a, v] of (x.base || [])) if (v) base[a] = (base[a] || 0) + Number(v);
  const ra = { cl: Number(x.cl) || 1, lv: Number(x.lv) || 1, base };
  for (const f of ["def", "life", "mana", "stamina", "resAll", "move", "lifeRegen", "arPct", "dmg"]) if (x[f] != null) ra[f] = x[f];
  TB[k] = ra;
}

console.log(`[chiso-data] attr ${Object.keys(ATTR).length} hằng số, char ${Object.keys(CHAR.levelAdd).length} hệ, trang bị ${Object.keys(TB).length} món`);

// Máu quái: mobstats.mobs[id].s[hệ].life = chỉ số pool; pool[chỉ số][cấp-1] = máu.
// Chỉ giữ 5 hệ mà quái có (s), và chỉ các pool thật sự được dùng (giảm kích thước tệp).
const dung = new Set(), MOBS = {};
for (const [id, m] of Object.entries(MS.mobs || {})) {
  const ds = [];
  for (const s of (m.s || [])) { const ix = Number(s && s.life); ds.push(Number.isFinite(ix) ? ix : 0); if (ix >= 0) dung.add(String(ix)); }
  MOBS[id] = { se: Number(m.series) || 0, life: ds };
}
const POOL = {};
for (const i of dung) POOL[i] = MS.pool[i];
const MOB = { maxLevel: MS.maxLevel || 200, pool: POOL, mobs: MOBS };
console.log(`[chiso-data] quái ${Object.keys(MOBS).length} con, ${Object.keys(POOL).length} pool máu`);

if (CO.sinh) {
  const ghi = (ten, o) => {
    const f = path.join(WEB, "backend/src", ten);
    fs.writeFileSync(f, JSON.stringify({ _nguon: `assets/data/*.json (tools/chuan-hoa/chiso-data.mjs --sinh)`, _ngay: NGAY, ...o }));
    console.log(`  ghi ${ten} (${(fs.statSync(f).size / 1024).toFixed(0)} KB)`);
  };
  ghi("char-chiso.json", CHAR);
  ghi("do-goc-base.json", { items: TB });
  ghi("mob-hp.json", MOB);
}
