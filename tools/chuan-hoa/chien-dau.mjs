// Mảng 1 — Công thức chiến đấu và chỉ số nhân vật. Nguồn chuẩn: settings\npc\player\level_add.txt (theo hệ), newplayerini00..09.ini
// (chỉ số khởi đầu theo hệ × giới), BaseValue.ini (khung/tốc độ), settings\item\meleeweapon.txt|rangeweapon.txt (sát thương vũ khí).
// Web: assets/data/char.json (levelAdd, start), src/game/rules.js (heroStats, hằng số), src/game/world.js (RUN), assets/data/do-goc.json.
// node tools/chuan-hoa/chien-dau.mjs [--kiem]
import { bangPc, iniPc, docJson, docWeb, ghiBaoCao, bangMd, pct, tomTat, NGAY, WEB } from "./lib.mjs";
import path from "node:path"; import { pathToFileURL } from "node:url";

const R = await import(pathToFileURL(path.join(WEB, "src/game/rules.js")).href);
const CH = docJson("assets/data/char.json"), GOC = docJson("assets/data/do-goc.json").items;
const T = {}; const cong = (k, ok) => { const t = (T[k] = T[k] || [0, 0]); t[1]++; if (ok) t[0]++; };
const lech = [];
// 1. level_add.txt
const la = bangPc("settings/npc/player/level_add.txt");
la.rows.forEach((r, se) => { for (const k of la.h.slice(1)) { const ok = Number(r[k]) === (CH.levelAdd[se] || {})[k]; cong("level_add.txt", ok); if (!ok) lech.push(["level_add", `hệ ${se} ${k}`, r[k], (CH.levelAdd[se] || {})[k]]); } });
// 2. newplayerini
const MAP = { str: "ipower", dex: "iagility", vit: "iouter", eng: "iinside", life: "imaxlife", mana: "imaxinner", stamina: "imaxstamina" };
for (let i = 0; i < 10; i++) {
  const o = iniPc(`settings/npc/player/newplayerini0${i}.ini`).ROLE; const se = +o.ifiveprop, sex = +o.bsex;
  const w = CH.start.find((s) => s.series === se && s.sex === sex);
  for (const [a, b] of Object.entries(MAP)) { const ok = !!w && w[a] === +o[b]; cong("newplayerini", ok); if (!ok) lech.push(["newplayerini0" + i, a, o[b], w && w[a]]); }
}
// 3. BaseValue.ini
const bv = iniPc("settings/npc/player/BaseValue.ini"); const world = docWeb("src/game/world.js"), rules = docWeb("src/game/rules.js");
const kb = [["RunSpeed", bv.Common.RunSpeed, (/RUN_SPEED = (\d+)/.exec(world) || [])[1]], ["RunFrame", bv.Male.RunFrame, (/RUN_FRAME = (\d+)/.exec(world) || [])[1]], ["AttackFrame (đòn thường, khung)", bv.Common.AttackFrame, 18]];
for (const [k, a, b] of kb) { const ok = +a === +b; cong("BaseValue.ini", ok); if (!ok) lech.push(["BaseValue", k, a, b]); }
// 4. ca thử: hệ × cấp × vũ khí — PC tính tay từ bảng máy chủ, web gọi rules.heroStats
const mw = bangPc("settings/item/meleeweapon.txt").rows, rw = bangPc("settings/item/rangeweapon.txt").rows;
const vuKhiPc = (f, n) => { const c = (f === "meleeweapon" ? mw : rw)[n - 1]._c.map((x) => String(x).trim()); return [Number(c[14]), Number(c[17])]; };
const ca = []; let caDat = 0;
const VK = [[null, 0], ["meleeweapon:1", 1], ["meleeweapon:5", 36], ["meleeweapon:10", 81], ["rangeweapon:1", 1]];
for (let se = 0; se < 5; se++) for (const lvl of [1, 30, 60, 90, 120]) {
  const [vk] = VK[(se + lvl) % VK.length];
  const st = CH.start.find((s) => s.series === se && s.sex === 0), A = CH.levelAdd[se];
  const diem = 5 * (lvl - 1), attr = { str: Math.floor(diem / 2), dex: 0, vit: diem - Math.floor(diem / 2), eng: 0 };
  const ranged = !!vk && vk.startsWith("rangeweapon");
  const g = vk && GOC[vk];
  const B = { ...R.mobStats ? {} : {}, str: 0, dex: 0, vit: 0, eng: 0, life: 0, mana: 0, stamina: 0, res: {}, resAll: 0, wdmg: g ? g.dmg : null, dmgAdd: 0, dmgPct: 0, elem: {}, atkSpeed: 0, moveSpeed: 0, ar: 0, arPct: 0, def: 0, lifeRegen: 0, lifeSteal: 0, thorns: 0, luck: 0, ignoreDef: 0 };
  const w = R.heroStats({ start: st, series: se, sex: "m", lvl, attr, ranged }, CH, B);
  // PC (engine: sinh lực = sinh khí × LifePerVitality + cấp × LifePerLevel; nội lực tương tự; sát thương = vũ khí + Sức mạnh/5 (tầm xa: Thân pháp/5))
  const str = st.str + attr.str, dex = st.dex, vit = st.vit + attr.vit, eng = st.eng;
  const wd = vk ? vuKhiPc(...vk.split(":").map((x, i) => (i ? +x : x))) : [1, 2];
  const plus = ranged ? Math.floor(dex / 5) : Math.floor(str / 5);
  const pc = { hp: vit * A.LifePerVitality + lvl * A.LifePerLevel, mp: eng * A.ManaPerEnergy + lvl * A.ManaPerLevel, dmg: [wd[0] + plus, wd[1] + plus], res: A.fireres };
  const lechPct = Math.max(Math.abs(w.hpMax - pc.hp) / pc.hp, Math.abs(w.mpMax - pc.mp) / Math.max(1, pc.mp), Math.abs(w.dmg[1] - pc.dmg[1]) / pc.dmg[1]);
  const ok = w.hpMax === pc.hp && w.mpMax === pc.mp && JSON.stringify(w.dmg) === JSON.stringify(pc.dmg) && w.res.fire === pc.res;
  cong("ca thử hệ × cấp × vũ khí", ok); if (ok) caDat++;
  ca.push([`hệ ${se} cấp ${lvl}`, vk || "tay không", `${pc.hp}/${w.hpMax}`, `${pc.mp}/${w.mpMax}`, `${pc.dmg.join("–")}/${w.dmg.join("–")}`, `${pc.res}/${w.res.fire}`, ok ? "khớp" : `lệch ${(lechPct * 100).toFixed(1)}%`]);
}
const sum = Object.values(T).reduce((a, [k, n]) => [a[0] + k, a[1] + n], [0, 0]);
const kq = tomTat("chien-dau", { phepSo: sum[1], khop: pct(sum[0], sum[1]), caThu: `${caDat}/${ca.length}` });
const tam = (rules.match(/TẠM[^\n]{0,140}/g) || []).map((x) => "- `rules.js`: " + x.replace(/\|/g, "/"));
const md = `# Chi tiết mảng 1 — Công thức chiến đấu và chỉ số

Sinh bởi \`tools/chuan-hoa/chien-dau.mjs\` ngày ${NGAY}.

## 1. Bảng dữ liệu nhân vật (so 100%)

${bangMd(["Nguồn", "Khớp", "Tổng", "Tỉ lệ"], Object.entries(T).map(([k, [a, n]]) => [k, a, n, pct(a, n)]))}

${lech.length ? bangMd(["Tệp", "Mục", "PC", "Web"], lech) : "Không có lệch."}

## 2. ${ca.length} ca thử (hệ × cấp × vũ khí; nam; điểm tiềm năng chia đôi Sức mạnh / Sinh khí)

PC tính tay theo \`level_add.txt\` + \`newplayerini\` + \`meleeweapon.txt\`/\`rangeweapon.txt\` của máy chủ; web gọi thẳng \`rules.heroStats\` với \`char.json\` + \`do-goc.json\`. Cột dạng PC/web.

${bangMd(["Ca", "Vũ khí", "Sinh lực", "Nội lực", "Sát thương", "Kháng hỏa", "Kết quả"], ca)}

## 3. Hằng số engine — chưa kiểm chứng được từ dữ liệu

Các công thức sau nằm trong mã \`jx_linux_y\` (không có trong settings/script) nên chỉ đối chiếu được với mô tả trong \`rules.js\`, không đối chiếu được với máy chủ: chính xác = Thân pháp×4−28; né = Thân pháp/4; tỉ lệ trúng = AR/(AR+né) trong 5–95%; +5 tiềm năng/+1 kỹ năng mỗi cấp; kháng tối đa 75%. Web tự ghi các điểm "TẠM":

${tam.join("\n") || "- (không có)"}
`;
ghiBaoCao("chi-tiet-chien-dau.md", md);
export default kq;
