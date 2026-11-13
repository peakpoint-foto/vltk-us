// Mảng 4 — Quái: chỉ số theo cấp + thuộc tính mẫu + bộ sinh quái theo bãi.
// Nguồn chuẩn: settings\npcs.txt (dòng = mã mẫu quái, dùng chung client/server) + LevelScript (script\npclevelscript\*.lua, chạy bằng lua.mjs),
// settings\maplist.ini. Web: assets/data/mobstats.json (pool theo cấp), monsters.json, zone-mobs.json, assets/web/map/map.json (z.m), main.js.
// node tools/chuan-hoa/quai.mjs [--kiem] [--buoc=N]  (N = bước cấp khi so, mặc định 1 = so đủ 200 cấp)
// node tools/chuan-hoa/quai.mjs --sinh [--pham-vi=bai|tat-ca]  ghi lại mobstats.json từ npcs.txt của máy chủ PC cho các mẫu quái
//   bai (mặc định) = mẫu quái xuất hiện ở bãi luyện chính/phụ của web (map.json z.m + zone-mobs.json); tat-ca = cả trùm/sự kiện (cần người dùng đồng ý)
import { bangPc, docJson, ghiBaoCao, bangMd, pct, tomTat, NGAY, npcKey, npcData, tcvn, iniPc, CO, WEB } from "./lib.mjs";
import fs from "node:fs"; import path from "node:path";

const buoc = Number((process.argv.find((a) => a.startsWith("--buoc=")) || "=1").split("=")[1]) || 1;
const npcs = bangPc("settings/npcs.txt").rows;
const MS = docJson("assets/data/mobstats.json"), MO = docJson("assets/data/monsters.json").mons;
const RES = ["FireResist", "ColdResist", "LightResist", "PoisonResist", "PhysicsResist"];
const DMG = { phys: "Physical", poison: "Poison", cold: "Cold", fire: "Fire", light: "Lighting" };
const truc = (v) => (typeof v === "number" ? Math.trunc(v) : Number(v) | 0);
const T = {}, TB = {}; // thống kê theo chỉ số: [khớp, tổng]; TB = chỉ mẫu quái ở bãi luyện chính/phụ
let laBai = false;
const cong = (k, ok) => { for (const X of laBai ? [T, TB] : [T]) { const t = (X[k] = X[k] || [0, 0]); t[1]++; if (ok) t[0]++; } };
const _mj = docJson("assets/web/map/map.json"), _zm = docJson("assets/data/zone-mobs.json");
const MAU_BAI = new Set(); for (const z of (_mj.zones || []).filter((z) => ["chính", "phụ"].includes(z.kind))) for (const x of (z.m && z.m.length ? z.m : _zm[z.id] || [])) MAU_BAI.add(String(x));
const lechMau = new Map(); // mã -> {chỉ số: [cấp, pc, web]} (mẫu đầu tiên)
const ghiLech = (id, k, L, a, b) => { const m = lechMau.get(id) || {}; if (!m[k]) m[k] = [L, a, b]; lechMau.set(id, m); };
const loiScript = new Map();
const ids = Object.keys(MS.mobs);
for (const id of ids) {
  const M = MS.mobs[id], r = npcs[+id]; laBai = MAU_BAI.has(id);
  if (!r) { cong("dòng npcs.txt", false); continue; }
  const sc = (r.LevelScript.split("\\").pop() || "npclevelscript.lua").toLowerCase();
  cong("script", sc === M.script.toLowerCase()); if (sc !== M.script.toLowerCase()) ghiLech(id, "script", "-", sc, M.script);
  cong("hệ", +r.Series === M.series);
  RES.forEach((k, i) => { const ok = +r[k + "Max"] === M.resMax[i]; cong("kháng tối đa", ok); if (!ok) ghiLech(id, "resMax", "-", r[k + "Max"], M.resMax[i]); });
  cong("tốc đánh", +r.AttackSpeed === M.atkSpeed); cong("hồi đòn", +r.HitRecover === M.hitRecover);
  const D = MO[id];
  if (D) {
    const sk = [r.Skill1, r.Skill2, r.Skill3, r.Skill4].map(Number); const okSk = JSON.stringify(sk) === JSON.stringify(D.sk); cong("võ công 1–4 (cột)", okSk); if (!okSk) ghiLech(id, "skill", "-", sk.join(","), D.sk.join(","));
    cong("RunSpeed", +r.RunSpeed === D.run); cong("VisionRadius", +r.VisionRadius === D.vis);
  }
  for (let se = 0; se < 5; se++) {
    const S = M.s[se]; if (!S) continue;
    for (let L = 1; L <= 200; L += buoc) {
      const at = (i) => MS.pool[i][L - 1];
      const so = (k, pcv, webv) => { const ok = truc(pcv) === webv; cong(k, ok); if (!ok) ghiLech(id, k, `${L}/h${se}`, truc(pcv), webv); };
      try {
        so("Exp", npcKey(r, se, L, "Exp"), at(S.exp)); so("Life", npcKey(r, se, L, "Life"), at(S.life));
        so("AttackRating", npcKey(r, se, L, "AttackRating"), at(S.ar)); so("Defense", npcKey(r, se, L, "Defense"), at(S.def));
        so("MinDamage", npcKey(r, se, L, "MinDamage"), at(S.min)); so("MaxDamage", npcKey(r, se, L, "MaxDamage"), at(S.max));
        so("LifeReplenish", npcData(r, se, L, "LifeReplenish"), at(S.lifeRep));
        RES.forEach((k, i) => so("Kháng (" + k + ")", npcData(r, se, L, k), at(S.res[i])));
        for (const [e, idx] of Object.entries(S.dmg || {})) { const b = truc(npcData(r, se, L, DMG[e] + "DamageBase")), m2 = truc(npcData(r, se, L, DMG[e] + "MagicBase")); const w = at(idx); const ok = w === b || w === m2; cong("Sát thương nền (" + e + ")", ok); if (!ok) ghiLech(id, "dmg." + e, `${L}/h${se}`, `${b}/${m2}`, w); }
      } catch (e) { loiScript.set(sc, String(e.message).slice(0, 160)); cong("chạy script", false); }
    }
  }
}
// ---- bộ sinh quái theo bãi (web) — so với loại bản đồ trong maplist.ini của PC
const mapIni = iniPc("settings/maplist.ini"); const ML = docJson("assets/data/maplist.json").maps;
const mapj = docJson("assets/web/map/map.json"); const zones = mapj.zones || [];
const ZM = docJson("assets/data/zone-mobs.json");
const ds = [];
let baiQuai = 0, thanhCoQuai = 0, quaiKhongCo = 0, quaiNgoaiCap = 0, baiNong = 0, baiThieu = 0;
const capQuai = (id) => { const r = npcs[+id]; return r ? r.Level ?? "" : ""; };
for (const z of zones) {
  const m = (z.m && z.m.length ? z.m : ZM[z.id] || []).map(Number);
  const loaiPc = (ML[z.id] || {}).type || (mapIni[String(z.id)] || {}).type || "?";
  const thanh = z.kind === "thành" || z.kind === "thôn";
  const nong = ["chính", "phụ"].includes(z.kind);
  const thieu = m.filter((x) => !MO[x]);
  if (nong) { baiNong++; if (!m.length) baiThieu++; }
  if (m.length) baiQuai++;
  if (thanh && m.length) thanhCoQuai++;
  quaiKhongCo += thieu.length;
  ds.push([z.id, z.n, z.kind, `${z.lo ?? ""}–${z.hi ?? ""}`, loaiPc, m.length, m.slice(0, 6).map((x) => `${x} ${MO[x] ? MO[x].n : "(không có)"}`).join(", "), thanh && m.length ? "**thành có quái (chặn ở main.js)**" : nong && !m.length ? "**bãi không quái**" : ""]);
}
// ---- sinh lại mobstats.json (chỉ khi --sinh)
let daSinh = 0;
if (CO.sinh) {
  const phamVi = (process.argv.find((a) => a.startsWith("--pham-vi=")) || "=bai").split("=")[1];
  // hoat-dong: trùm/quái sự kiện — Thuyền rồng 1007–1018, Tiểu boss Vượt ải 1026–1037 (quyết định C vòng 6)
  const trongHoatDong = (id) => { const x = Number(id); return (x >= 1007 && x <= 1018) || (x >= 1026 && x <= 1037); };
  const trongBai = new Set(); for (const z of zones.filter((z) => ["chính", "phụ"].includes(z.kind))) for (const x of (z.m && z.m.length ? z.m : ZM[z.id] || [])) trongBai.add(String(x));
  const chon = ids.filter((id) => phamVi === "tat-ca" || (phamVi === "hoat-dong" ? trongHoatDong(id) : trongBai.has(id)));
  const moiMobs = {}; const pool = []; const khoa = new Map();
  const them = (arr) => { const k = arr.join(","); if (!khoa.has(k)) { khoa.set(k, pool.length); pool.push(arr); } return khoa.get(k); };
  const cu = (id) => { const M = MS.mobs[id]; const doi = (i) => them(MS.pool[i]); return { ...M, s: M.s.map((S) => ({ ...S, exp: doi(S.exp), life: doi(S.life), ar: doi(S.ar), def: doi(S.def), min: doi(S.min), max: doi(S.max), res: S.res.map(doi), lifeRep: doi(S.lifeRep), ...(S.dmg ? { dmg: Object.fromEntries(Object.entries(S.dmg).map(([k, v]) => [k, doi(v)])) } : {}) })) }; };
  const lv = [...Array(MS.maxLevel)].map((_, i) => i + 1);
  for (const id of ids) {
    if (!chon.includes(id)) { moiMobs[id] = cu(id); continue; }
    const r = npcs[+id], M = MS.mobs[id];
    const s = [0, 1, 2, 3, 4].map((se) => {
      const k = (st) => them(lv.map((L) => truc(npcKey(r, se, L, st)))), d = (st) => them(lv.map((L) => truc(npcData(r, se, L, st))));
      const dmg = {}; for (const [e, nm] of Object.entries(DMG)) { const a = lv.map((L) => truc(npcData(r, se, L, nm + "DamageBase"))); if (a.some((x) => x)) dmg[e] = them(a); }
      return { exp: k("Exp"), life: k("Life"), ar: k("AttackRating"), def: k("Defense"), min: k("MinDamage"), max: k("MaxDamage"), res: RES.map(d), lifeRep: d("LifeReplenish"), ...(Object.keys(dmg).length ? { dmg } : {}) };
    });
    moiMobs[id] = { script: (r.LevelScript.split("\\").pop() || "npclevelscript.lua"), series: +r.Series, resMax: RES.map((x) => +r[x + "Max"]), atkSpeed: +r.AttackSpeed, hitRecover: +r.HitRecover, s };
    if (JSON.stringify(moiMobs[id]) !== JSON.stringify(cu(id))) daSinh++;
  }
  const f = path.join(WEB, "assets/data/mobstats.json");
  if (!fs.existsSync(f + ".bak_chuanhoa")) fs.copyFileSync(f, f + ".bak_chuanhoa");
  const out = { format: MS.format, version: MS.version, built: new Date().toISOString(), _nguon: `server clone/server1/settings/npcs.txt + script/npclevelscript (tools/chuan-hoa/quai.mjs --sinh --pham-vi=${phamVi}: ${chon.length} mẫu theo PC, còn lại giữ bản client)`, _ngay: NGAY, maxLevel: MS.maxLevel, pool, mobs: moiMobs };
  fs.writeFileSync(f, JSON.stringify(out));
  console.log(`[quai] --sinh: ${chon.length} mẫu trong phạm vi "${phamVi}", ${daSinh} mẫu đổi giá trị; pool ${MS.pool.length} -> ${pool.length}; bản cũ: mobstats.json.bak_chuanhoa`);

  // ---- võ công quái + tầm nhìn: assets/data/monsters.json (Skill1..4, VisionRadius của npcs.txt)
  // Client đọc sk (4 ô chiêu) và nhin (main.js: m.vision = V.nhin; 0 = dùng mặc định rules.js).
  // Chỉ đổi khi MỌI mã chiêu PC đều có trong skills.json — nếu thiếu thì giữ nguyên bản client,
  // tránh quái cầm mã chiêu không tồn tại (bấm chiêu không ra gì).
  {
    const f = path.join(WEB, "assets/data/monsters.json");
    const MON = JSON.parse(fs.readFileSync(f, "utf8").replace(/^\uFEFF/, ""));
    const SK = JSON.parse(fs.readFileSync(path.join(WEB, "assets/web/skill/skills.json"), "utf8").replace(/^\uFEFF/, "")).skills;
    // "client biết chiêu này" = có trong bảng chiêu của người chơi hoặc có icon trong skill-icons.json
    // (bảng icon client phủ cả chiêu quái: 53, 1, 2… — skills.json chỉ có 301 chiêu người chơi)
    const IC = JSON.parse(fs.readFileSync(path.join(WEB, "assets/web/icon/skill-icons.json"), "utf8").replace(/^\uFEFF/, ""));
    const ICON = IC.skills || IC;
    const coChieu = (x) => !!(SK[String(x)] || ICON[String(x)]);
    let doiSk = 0, doiNhin = 0, boQua = 0;
    for (const [id, m] of Object.entries(MON.mons || {})) {
      const r = npcs[+id]; if (!r) continue;
      const pc = [r.Skill1, r.Skill2, r.Skill3, r.Skill4].map((x) => Number(x) || 0);
      const thieu = pc.filter((x) => x > 0 && !coChieu(x));
      if (thieu.length) { boQua++; }
      else {
        const sk = pc.map((x, i) => (x > 0 ? x : Number((m.sk || [])[i]) || 0));
        if (JSON.stringify(sk) !== JSON.stringify((m.sk || []).map(Number))) { m.sk = sk; doiSk++; }
      }
      const nhin = Number(r.VisionRadius) || 0;
      if (nhin > 0 && Number(m.nhin) !== nhin) { m.nhin = nhin; doiNhin++; }
    }
    if (doiSk || doiNhin) {
      if (!fs.existsSync(f + ".bak_chuanhoa")) fs.copyFileSync(f, f + ".bak_chuanhoa");
      fs.writeFileSync(f, JSON.stringify(MON));
    }
    console.log(`[quai] --sinh võ công quái: ${doiSk} mẫu đổi sk, ${doiNhin} mẫu đổi nhin, ${boQua} mẫu bỏ qua (thiếu mã chiêu trong skills.json); bản cũ: monsters.json.bak_chuanhoa`);
  }
}
const tong = Object.values(T).reduce((a, [k, n]) => [a[0] + k, a[1] + n], [0, 0]);
const tongB = Object.values(TB).reduce((a, [k, n]) => [a[0] + k, a[1] + n], [0, 0]);
const kq = tomTat("quai", { mau: ids.length, kiemTra: tong[1], khop: pct(tong[0], tong[1]), mauBai: MAU_BAI.size, khopBai: pct(tongB[0], tongB[1]), mauLech: [...lechMau.keys()].length, loiScript: loiScript.size, bai: zones.length, thanhCoQuai, baiThieu });
const bangCs = Object.entries(T).map(([k, [a, n]]) => [k, a, n, pct(a, n), TB[k] ? `${TB[k][0]}/${TB[k][1]} (${pct(TB[k][0], TB[k][1])})` : "—"]);
const bangLech = [...lechMau.entries()].slice(0, 400).map(([id, o]) => [id, MO[id] ? MO[id].n : "", tcvn(npcs[+id] && npcs[+id].Name), Object.entries(o).map(([k, [L, a, b]]) => `${k}@${L}: PC ${a} / web ${b}`).join("; ")]);
const md = `# Chi tiết mảng 4 — Quái và bộ sinh quái

Sinh bởi \`tools/chuan-hoa/quai.mjs\` ngày ${NGAY}. So **100%** ${ids.length} mẫu quái web (\`mobstats.json\`) × 5 hệ × cấp 1–200 (bước ${buoc}) với \`npcs.txt\` + LevelScript của **máy chủ PC** chạy bằng trình Lua \`lua.mjs\`. Mã mẫu = chỉ số dòng \`npcs.txt\` (đã đối chiếu: script + hệ khớp ${T.script ? T.script[0] : 0}/${ids.length}). Tên quái web lấy từ client nên khác tên trong \`npcs.txt\` của máy chủ ở nhiều mẫu — không tính là lệch.

## 1. Chỉ số theo cấp và thuộc tính mẫu

Tổng ${tong[1].toLocaleString("vi")} phép so, khớp ${pct(tong[0], tong[1])}. Riêng ${MAU_BAI.size} mẫu quái ở bãi luyện chính/phụ: ${tongB[1].toLocaleString("vi")} phép so, khớp **${pct(tongB[0], tongB[1])}**.

${bangMd(["Chỉ số", "Khớp (mọi mẫu)", "Tổng", "Tỉ lệ", "Mẫu ở bãi luyện"], bangCs)}

${loiScript.size ? "Script chạy lỗi (không kết luận được):\n\n" + [...loiScript].map(([k, v]) => `- \`${k}\`: ${v}`).join("\n") : "Mọi LevelScript chạy được."}

### Mẫu lệch (mẫu đầu tiên của mỗi chỉ số; ${lechMau.size} mẫu có lệch)

${bangLech.length ? bangMd(["Mã", "Tên web", "Tên npcs.txt", "Lệch"], bangLech) : "Không có."}

## 2. Bộ sinh quái theo bãi (web)

- Vùng thành/thôn có quái trong dữ liệu: **${thanhCoQuai}** (\`main.js\` vẫn chặn ở lúc nạp). Bãi luyện (chính/phụ) không có quái: **${baiThieu}/${baiNong}**. Mã quái không có trong \`monsters.json\`: ${quaiKhongCo}.
- **Chưa kiểm chứng — vị trí/số lượng/thời gian hồi sinh quái của PC**: dữ liệu đặt quái nằm trong \`server1\\pak\\maps.pak\` (\`*_region_s.dat\`, 87.245 tệp, nén kiểu cờ \`0x20\` không phải UCL/BZIP2 thường) — không giải nén được nếu không có thư viện engine. Vì vậy chưa so được "bãi thiếu quái / quái sai toạ độ" với PC; web tự đặt trần 16 con/bãi (\`MOB_CAP\`) và cấp quái theo khoảng \`lo–hi\` của bãi.

${bangMd(["Bãi", "Tên", "Loại web", "Cấp", "Loại PC (maplist)", "Số mẫu", "Quái", "Ghi chú"], ds)}
`;
ghiBaoCao("chi-tiet-quai.md", md);
export default kq;
