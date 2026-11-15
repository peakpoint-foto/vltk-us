// Chỉ bổ sung chiêu Võ sư, không tái sinh hoặc đổi chiêu môn phái.
// node tools/chuan-hoa/so-nhap-ky-nang.mjs [--sinh]
import fs from "node:fs";
import path from "node:path";
import { bangPc, docJson, luaMoi, tcvn, WEB, CO } from "./lib.mjs";

export const IDS = [445, 446, 447, 448, 449, 534, 535, 536, 537, 538];
const fields = { series: "Series", req: "ReqLevel", max: "MaxLevel", style: "SkillStyle", attrib: "Attrib", eqt: "EqtLimit", horse: "HorseLimit", melee: "IsMelee", phys: "IsPhysical", aura: "IsAura", radius: "AttackRadius", anim: "CharAnimId", wait: "WaitTime", missileN: "ChildSkillNum", missileLevel: "ChildSkillLevel", base: "BaseSkill", exp: "IsExpSkill", state: "StateSpecialId" };
export function sourceSkills() {
  return bangPc("settings/skills.txt").rows.filter((r) => IDS.includes(+r.SkillId)).map((r) => {
    const s = { id: +r.SkillId, n: tcvn(r.SkillName), prop: tcvn(r.Property), desc: tcvn(r.SkillDesc).replace(/^"|"$/g, "") };
    for (const [k, col] of Object.entries(fields)) s[k] = Number(r[col]) || 0;
    s.target = { enemy: +r.TargetEnemy, ally: +r.TargetAlly, self: +r.TargetSelf, only: +r.TargetOnly };
    s.cost = { type: +r.SkillCostType, v: +r.CostValue };
    // BaseSkill=1: ChildSkillId là mã đạn, không phải chiêu con.
    if (+r.BaseSkill !== 1 || +r.ChildSkillId !== 203) throw new Error(`Cấu trúc chiêu ${s.id} đã đổi`);
    s.sub = { child: 0, start: 0, fly: 0, collide: 0, vanish: 0 };
    s.script = r.LvlSetScript; s.lv = {};
    const L = luaMoi({ hoist: false }); L.include(s.script);
    for (let i = 1; i <= 20; i++) {
      const nm = r[`LvlSetting${i}`]; if (!nm) continue;
      s.lv[nm] = Array.from({ length: s.max + 1 }, (_, j) => {
        const v = String(L.call("GetSkillLevelData", [nm, r[`LvlData${i}`], j + 1]) ?? "");
        const a = v ? v.split(",").map(Number) : [0, 0, 0];
        if (a.some((n) => !Number.isFinite(n))) throw new Error(`Dữ liệu chiêu ${s.id}/${nm}`);
        return a;
      });
    }
    const k = { n: s.n, style: s.style, form: +r.MisslesForm, gen: +r.MslsGenerate, genData: +r.MslsGenerateData,
      mis: +r.ChildSkillId, num: s.missileN, kidLv: s.missileLevel, base: s.base, anim: s.anim, melee: s.melee,
      wait: s.wait, tpc: +r.TimePerCast, radius: s.radius, useAR: +r.IsUseAR, byMis: +r.ByMissle, lr: +r.LRSkill,
      aura: s.aura, shadow: +r.NeedShadow, ev: {}, evLv: +r.EventSkillLevel, doHurt: +r.DoHurt,
      p: [+r.Param1, +r.Param2], tgt: { ...s.target }, phys: s.phys, series: s.series, pre: null, snd: [null, null], state: s.state };
    return { s, k };
  });
}

export function sourceMissile() {
  const r = bangPc("settings/missles.txt").rows.find((r) => +r.MissleId === 203);
  if (!r) throw new Error("Thiếu đạn 203");
  // Đạn gốc không có hình/âm thanh; không thay bằng hiệu ứng của chiêu khác.
  for (let i = 1; i <= 4; i++) if (r[`AnimFile${i}`] || r[`AnimFileB${i}`] || r[`SndFile${i}`]) throw new Error("Đạn 203 đã có tài nguyên mới, cần đóng gói");
  const m = { n: tcvn(r.MissleName) };
  const cols = { move: "MoveKind", follow: "FollowKind", colFollow: "ColFollowTarget", h: "MissleHeight", colR: "CollidRange", range: "IsRangeDmg", dmgR: "DmgRange", dmgInt: "DmgInterval", life: "LifeTime", speed: "Speed", zs: "Zspeed", za: "Zacc", loop: "LoopPlay", subLoop: "SubLoop", subStart: "SubStart", subStop: "SubStop", destroy: "CanDestroy", colVanish: "ColVanish", slow: "CanSlow", friend: "CanColFriend", explode: "AutoExplode", multi: "MultiShow" };
  for (const [k, col] of Object.entries(cols)) m[k] = +r[col] || 0;
  m.miss = 0; m.p = [+r.Param1, +r.Param2, +r.Param3];
  m.a = [null, null, null, null]; m.b = [...m.a]; m.snd = [...m.a];
  return m;
}

if (CO.sinh) {
  const W = docJson("assets/web/skill/skills.json"), V = docJson("assets/web/vocong/vocong.json");
  const entries = sourceSkills();
  if (entries.length !== IDS.length) throw new Error("Thiếu chiêu Võ sư trong server1");
  for (const { s, k } of entries) { W.skills[s.id] = s; V.sk[s.id] = k; }
  V.mi[203] = sourceMissile();
  // Bản client được cung cấp thiếu icon_sk_ty_*.spr. Dùng nhãn hệ rõ ràng,
  // không gán ảnh chiêu khác hoặc để ô kỹ năng trống. Thay được bằng icon gốc sau.
  const icons = docJson("assets/web/icon/skill-icons.json");
  const names = ["Kim", "Mộc", "Thủy", "Hỏa", "Thổ"], colors = ["#edcf77", "#9dd488", "#92c9ec", "#ee9e77", "#c1a5dc"];
  for (let he = 0; he < 5; he++) {
    const rel = `skill/so-nhap-${he}.svg`;
    fs.writeFileSync(path.join(WEB, "assets/web/icon", rel), `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40"><rect x="1" y="1" width="38" height="38" rx="3" fill="#241b13" stroke="${colors[he]}"/><text x="20" y="25" text-anchor="middle" font-family="Arial,sans-serif" font-size="13" font-weight="bold" fill="${colors[he]}">${names[he]}</text></svg>`);
    for (const id of [445 + he, 534 + he]) if (!icons.skills[id]) icons.skills[id] = rel;
  }
  fs.writeFileSync(path.join(WEB, "assets/web/icon/skill-icons.json"), JSON.stringify(icons));
  fs.writeFileSync(path.join(WEB, "assets/web/skill/skills.json"), JSON.stringify(W));
  fs.writeFileSync(path.join(WEB, "assets/web/vocong/vocong.json"), JSON.stringify(V));
  console.log(`[so-nhap-ky-nang] ${entries.length} chiêu và đạn 203 theo server1`);
}
