// Mảng 2 — Kỹ năng và môn phái. Nguồn chuẩn: settings\skills.txt (cột tĩnh), LvlSetScript (script\skill\<phái>.lua — GetSkillLevelData,
// chạy bằng lua.mjs), script\global\nobitaxd\item\faction_def.lua (tbSkillID: mốc cấp → chiêu của 10 phái).
// Web: assets/web/skill/skills.json (skills + factions[].tiers/books), assets/data/char.json (factions[].skills).
// node tools/chuan-hoa/ky-nang.mjs [--kiem] [--hoist]
// node tools/chuan-hoa/ky-nang.mjs --sinh   ghi lại skills.json: dữ liệu theo cấp (lv) theo LvlSetScript máy chủ + ReqLevel/WaitTime/AttackRadius/
//   IsMelee của skills.txt. KHÔNG đổi MaxLevel (hạ cấp tối đa sẽ hạ chiêu của nhân vật đang chơi — cần người dùng quyết) và tên chiêu.
import { bangPc, docJson, ghiBaoCao, bangMd, pct, tomTat, NGAY, tcvn, chuan, luaMoi, CO, WEB } from "./lib.mjs";
import fs from "node:fs"; import path from "node:path";
import { LTable } from "./lua.mjs";

const S = bangPc("settings/skills.txt"), byId = new Map(S.rows.map((r) => [String(+r.SkillId), r]));
const W = docJson("assets/web/skill/skills.json"), CH = docJson("assets/data/char.json");
const n = (x) => (x === "" || x == null ? 0 : Number(x));
const TINH = [["req", "ReqLevel"], ["max", "MaxLevel"], ["series", "Series"], ["style", "SkillStyle"], ["attrib", "Attrib"], ["eqt", "EqtLimit"], ["horse", "HorseLimit"], ["melee", "IsMelee"], ["phys", "IsPhysical"], ["aura", "IsAura"], ["radius", "AttackRadius"], ["wait", "WaitTime"], ["missileN", "ChildSkillNum"], ["base", "BaseSkill"], ["exp", "IsExpSkill"]];
const T = {}; const cong = (k, ok) => { const t = (T[k] = T[k] || [0, 0]); t[1]++; if (ok) t[0]++; };
const lech = []; const ghi = (id, ten, s) => lech.push([id, ten, s]);
// HOIST=1: hàm (Conic/Line…) có sẵn trước khi dựng bảng SKILLS (trạng thái Lua dùng chung); HOIST=0: đúng thứ tự tệp — bảng SKILLS ở đầu tệp
// dựng khi Conic chưa định nghĩa nên {20,45,Conic} = đường thẳng. Báo cáo chạy cả hai.
const HOIST = process.argv.includes("--hoist");
const lua = new Map(); const luaCua = (p) => { const k = p.toLowerCase(); if (!lua.has(k)) { try { const L = luaMoi({ hoist: HOIST }); L.include(k); lua.set(k, L); } catch (e) { lua.set(k, { loi: e.message }); } } return lua.get(k); };
const loiLua = new Set();
const ids = Object.keys(W.skills);
// ---- chiêu "tiến giai" 1220–1229 (faction_def.lua: mỗi phái một nJinjieSkillID, id phái 0…9 như factions[].id)
// Client cũ chưa có 10 chiêu này trong skills.json nên nhánh 150 thiếu mốc tiến giai. Thêm vào skills + books["150"]
// của đúng phái; các trường còn lại (lv, req, wait…) do vòng lặp bên dưới điền từ skills.txt/LvlSetScript như mọi chiêu.
const TIEN_GIAI = { 0: 1220, 1: 1221, 2: 1223, 3: 1222, 4: 1224, 5: 1225, 6: 1227, 7: 1226, 8: 1228, 9: 1229 };
const themTienGiai = [];
for (const [f, id] of Object.entries(TIEN_GIAI)) {
  const r = byId.get(String(id));
  if (!r) continue;
  if (!W.skills[id]) { W.skills[id] = { n: tcvn(r.SkillName), t: 150 }; themTienGiai.push(+id); ids.push(String(id)); }
  const s = W.skills[id];
  for (const [a, b] of TINH) if (s[a] == null) s[a] = n(r[b]);
  if (!s.cost) s.cost = { type: n(r.SkillCostType), v: n(r.CostValue) };
  if (CO.sinh) {
    const fac = (W.factions || []).find((x) => +x.id === +f);
    if (fac) { fac.books = fac.books || {}; const b = fac.books["150"] || (fac.books["150"] = []); if (!b.includes(+id)) b.push(+id); }
  }
}
if (themTienGiai.length) console.log(`[ky-nang] thêm ${themTienGiai.length} chiêu tiến giai vào skills.json: ${themTienGiai.join(", ")}`);
for (const id of ids) {
  const w = W.skills[id], r = byId.get(String(+id));
  cong("có trong skills.txt", !!r); if (!r) { ghi(id, w.n, "không có trong skills.txt"); continue; }
  const ten = tcvn(r.SkillName); const okTen = chuan(ten) === chuan(w.n); cong("tên", okTen); if (!okTen) ghi(id, ten, `tên web "${w.n}"`);
  for (const [a, b] of TINH) { const ok = n(w[a]) === n(r[b]); cong(b, ok); if (!ok) ghi(id, ten, `${b} PC ${r[b]} / web ${w[a]}`); }
  const okCost = n((w.cost || {}).type) === n(r.SkillCostType) && n((w.cost || {}).v) === n(r.CostValue); cong("SkillCostType/CostValue", okCost);
  // ChildSkillId của chiêu bắn đạn là mã đạn (missles.txt), web chỉ ghi chiêu con thật vào sub.child -> chỉ so khi web có chiêu con
  if (n((w.sub || {}).child)) { const okChild = n(w.sub.child) === n(r.ChildSkillId); cong("ChildSkillId (chiêu con)", okChild); if (!okChild) ghi(id, ten, `ChildSkillId PC ${r.ChildSkillId} / web ${w.sub.child}`); }
  // dữ liệu theo cấp
  if (r.LvlSetScript) {
    const L = luaCua(r.LvlSetScript);
    if (L.loi) { loiLua.add(`${r.LvlSetScript}: ${L.loi.slice(0, 120)}`); cong("dữ liệu theo cấp (chạy script)", false); continue; }
    const maxL = Math.max(1, n(r.MaxLevel));
    for (let i = 1; i <= 20; i++) {
      const nm = r["LvlSetting" + i], dt = r["LvlData" + i]; if (!nm) continue;
      const wv = (w.lv || {})[nm];
      if (!wv) { cong("dữ liệu theo cấp", false); ghi(id, ten, `thiếu thuộc tính ${nm} (${dt})`); continue; }
      let ok = true, mau = "";
      for (let lv = 1; lv <= Math.min(wv.length, maxL + 1); lv++) {
        let v; try { v = String(L.call("GetSkillLevelData", [nm, dt, lv]) ?? ""); } catch (e) { loiLua.add(`${r.LvlSetScript} ${dt}: ${e.message.slice(0, 100)}`); ok = false; break; }
        const pc = v === "" ? [0, 0, 0] : v.split(",").map(Number);
        if (JSON.stringify(pc) !== JSON.stringify(wv[lv - 1])) { ok = false; mau = `cấp ${lv}: PC ${pc} / web ${wv[lv - 1]}`; break; }
      }
      cong("dữ liệu theo cấp", ok); if (!ok && mau) ghi(id, ten, `${nm}: ${mau}`);
    }
  }
}
// môn phái: tbSkillID của faction_def.lua
const FL = luaMoi(); let facLoi = null; try { FL.include("\\script\\global\\nobitaxd\\item\\faction_def.lua"); } catch (e) { facLoi = e.message; }
const facDong = []; let facTong = 0, facKhop = 0;
const def = FL.get("tbFacDef");
for (const f of W.factions.filter((x) => x.id >= 0 && x.id <= 9)) {
  const info = def && def.get("tbWholeInfoList") && def.get("tbWholeInfoList").get(f.id);
  const tb = info && info.get("tbSkillID");
  const pc = {}; if (tb instanceof LTable) for (const [k, v] of tb.h) if (v instanceof LTable) pc[k] = [...v.h.entries()].sort((a, b) => a[0] - b[0]).map(([, x]) => (x instanceof LTable ? x.get(1) : x));
  const web = { ...(f.tiers || {}), ...(f.books || {}) };
  const moc = new Set([...Object.keys(pc), ...Object.keys(web)].map(String));
  let k = 0, t = 0; const ghiF = [];
  for (const m of moc) { const a = (pc[m] || []).map(Number).sort((x, y) => x - y), b = (web[m] || []).map(Number).sort((x, y) => x - y); for (const x of new Set([...a, ...b])) { t++; if (a.includes(x) && b.includes(x)) k++; else ghiF.push(`${m}: ${a.includes(x) ? "web thiếu" : "web thừa"} ${x}`); } }
  facTong += t; facKhop += k;
  const chr = CH.factions.find((x) => x.id === f.id); const tatCa = new Set(Object.values(pc).flat().map(Number)); const thieuChr = [...tatCa].filter((x) => !(chr && chr.skills.includes(x)));
  facDong.push([f.id, f.key, t, k, pct(k, t), ghiF.slice(0, 8).join("; "), thieuChr.join(",")]);
}
// ---- sinh lại skills.json (chỉ khi --sinh)
if (CO.sinh) {
  let doiLv = 0, doiTinh = 0;
  const MAX_PC = process.argv.includes("--max-pc");   // hạ MaxLevel về đúng PC (chỉ hạ, không nâng)
  const doiMax = [];
  for (const id of ids) {
    const w = W.skills[id], r = byId.get(String(+id)); if (!r) continue;
    if (MAX_PC) {
      const pcMax = n(r.MaxLevel);
      if (pcMax && n(w.max) > pcMax) { doiMax.push(`${id}: ${n(w.max)} -> ${pcMax}`); w.max = pcMax; }
    }
    for (const [a, b] of [["req", "ReqLevel"], ["wait", "WaitTime"], ["radius", "AttackRadius"], ["melee", "IsMelee"], ["style", "SkillStyle"], ["attrib", "Attrib"], ["eqt", "EqtLimit"]]) if (n(w[a]) !== n(r[b])) { w[a] = n(r[b]); doiTinh++; }
    if (!r.LvlSetScript) continue;
    const L = luaCua(r.LvlSetScript); if (L.loi) continue;
    w.lv = w.lv || {};
    const dai = Math.max(...Object.values(w.lv).map((x) => x.length), n(r.MaxLevel) + 1, 1);
    for (let i = 1; i <= 20; i++) {
      const nm = r["LvlSetting" + i], dt = r["LvlData" + i]; if (!nm) continue;
      const moi = []; for (let lv = 1; lv <= dai; lv++) { const v = String(L.call("GetSkillLevelData", [nm, dt, lv]) ?? ""); moi.push(v === "" ? [0, 0, 0] : v.split(",").map(Number)); }
      if (JSON.stringify(moi) !== JSON.stringify(w.lv[nm])) { w.lv[nm] = moi; doiLv++; }
    }
  }
  const f = path.join(WEB, "assets/web/skill/skills.json");
  if (!fs.existsSync(f + ".bak_chuanhoa")) fs.copyFileSync(f, f + ".bak_chuanhoa");
  W._nguon = "server clone/server1/settings/skills.txt + LvlSetScript (script/skill/*.lua) — tools/chuan-hoa/ky-nang.mjs --sinh (lv, req, wait, radius, melee" + (MAX_PC ? "; MaxLevel theo PC" : "; giữ MaxLevel") + ")"; W._ngay = NGAY;
  fs.writeFileSync(f, JSON.stringify(W));
  console.log(`[ky-nang] --sinh: ${doiLv} bảng theo cấp, ${doiTinh} trường tĩnh đã theo máy chủ` + (MAX_PC ? `, ${doiMax.length} MaxLevel hạ theo PC (${doiMax.join("; ")})` : "") + `; bản cũ: skills.json.bak_chuanhoa`);
}
const sum = Object.values(T).reduce((a, [k, t]) => [a[0] + k, a[1] + t], [0, 0]);
const kq = tomTat("ky-nang", { kyNang: ids.length, phepSo: sum[1], khop: pct(sum[0], sum[1]), capKhop: T["dữ liệu theo cấp"] ? pct(...T["dữ liệu theo cấp"]) : "—", phaiKhop: pct(facKhop, facTong), loiLua: loiLua.size });
const md = `# Chi tiết mảng 2 — Kỹ năng và môn phái

Sinh bởi \`tools/chuan-hoa/ky-nang.mjs\` ngày ${NGAY}. So **100%** ${ids.length} chiêu của \`assets/web/skill/skills.json\` với \`settings\\skills.txt\` (cột tĩnh) và dữ liệu theo cấp chạy thẳng \`LvlSetScript\` của máy chủ (\`GetSkillLevelData\`, trình Lua \`lua.mjs\`), cấp 1 → MaxLevel+1.

## 1. Chiêu

${bangMd(["Thuộc tính", "Khớp", "Tổng", "Tỉ lệ"], Object.entries(T).map(([k, [a, t]]) => [k, a, t, pct(a, t)]))}

${loiLua.size ? "Script không chạy được (chưa kết luận):\n\n" + [...loiLua].map((x) => "- " + x).join("\n") : "Mọi LvlSetScript chạy được."}

${lech.length ? bangMd(["Mã", "Tên PC", "Lệch"], lech) : "Không có lệch."}

## 2. Mốc chiêu của 10 phái (\`faction_def.lua\` tbSkillID so \`skills.json factions[].tiers + books\`)

${facLoi ? "**Không chạy được faction_def.lua:** " + facLoi : ""}

${bangMd(["Phái", "Khoá", "Số mục", "Khớp", "Tỉ lệ", "Lệch", "Chiêu PC không có trong char.json skills"], facDong)}
`;
ghiBaoCao("chi-tiet-ky-nang.md", md);
export default kq;
